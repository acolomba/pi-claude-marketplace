/** Disposable process adapters for terminal studies. */
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { startTuiFixture } from "../../features/lib/tui-fixture.ts";
import { TuiScreen } from "../../features/lib/tui-screen.ts";

const bridge = fileURLToPath(new URL("../../features/lib/pi-tui-pty.py", import.meta.url));
const cleanEnvironment = (home) => ({
  PATH: process.env.PATH,
  HOME: home,
  TERM: "xterm-256color",
  COLORTERM: "truecolor",
  LANG: "en_US.UTF-8",
  TMPDIR: home,
});
const quote = (value) => JSON.stringify(value);

async function claudeSpec(root, binary) {
  if (process.platform !== "darwin") {
    throw new Error(
      "Claude isolation currently requires macOS sandbox-exec; no unsandboxed fallback.",
    );
  }

  const home = path.join(root, "home"),
    project = path.join(root, "project"),
    market = path.join(root, "market");
  await Promise.all([
    mkdir(home),
    mkdir(project),
    mkdir(path.join(market, ".claude-plugin"), { recursive: true }),
  ]);
  const plugins = [];
  for (let i = 1; i <= 45; i++) {
    const name = `study-${String(i).padStart(2, "0")}`,
      dir = path.join(market, name);
    await mkdir(path.join(dir, "skills", "demo"), { recursive: true });
    await mkdir(path.join(dir, ".claude-plugin"));
    await writeFile(
      path.join(dir, ".claude-plugin/plugin.json"),
      JSON.stringify({ name, version: "1.0.0", description: `Local study plugin ${i}` }),
    );
    await writeFile(
      path.join(dir, "skills/demo/SKILL.md"),
      "---\nname: demo\ndescription: Local study fixture\n---\nSay hello.\n",
    );
    plugins.push({ name, source: `./${name}`, description: `Local study plugin ${i}` });
  }

  await writeFile(
    path.join(market, ".claude-plugin/marketplace.json"),
    JSON.stringify({ name: "tui-study", owner: { name: "Study" }, plugins }),
  );
  const canary = path.join(root, "credential-canary");
  await writeFile(canary, "not a real credential");
  const denied = [
    canary,
    path.join(homedir(), ".claude"),
    path.join(homedir(), ".claude.json"),
    path.join(homedir(), "Library/Keychains"),
    process.env.CLAUDE_CONFIG_DIR,
    "/home/claude/.claude",
    "/root/.claude",
  ].filter(Boolean);
  const readRules = denied
    .map((dir) => "(deny file-read* (subpath " + quote(dir) + "))")
    .join("\n");
  const profile = `(version 1)\n(allow default)\n(deny network*)\n(deny file-write*)\n(allow file-write* (subpath ${quote(root)}) (literal "/dev/null") (literal "/dev/tty") (regex #"^/dev/ttys[0-9]+$"))\n${readRules}\n(deny mach-lookup (global-name "com.apple.securityd") (global-name "com.apple.security.agent"))\n`;
  const profilePath = path.join(root, "isolation.sb");
  await writeFile(profilePath, profile);
  const env = {
    ...cleanEnvironment(home),
    CLAUDE_CONFIG_DIR: path.join(home, ".claude"),
    CLAUDE_CODE_PLUGIN_CACHE_DIR: path.join(root, "cache"),
    XDG_CACHE_HOME: path.join(root, "xdg"),
    ANTHROPIC_API_KEY: "sk-ant-study-dummy",
    ANTHROPIC_BASE_URL: "http://127.0.0.1:9",
    DISABLE_AUTOUPDATER: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  };
  const run = (command, args) =>
    execFileSync("/usr/bin/sandbox-exec", ["-f", profilePath, command, ...args], {
      env,
      cwd: project,
      timeout: 30000,
      encoding: "utf8",
    });
  // Prove write and network restrictions with the same profile before starting Claude.
  run(process.execPath, [
    "-e",
    `const fs=require('node:fs'),net=require('node:net');try{fs.readFileSync(${JSON.stringify(canary)});process.exit(6)}catch(e){if(e.code!=='EPERM'&&e.code!=='EACCES')throw e}try{fs.writeFileSync(${JSON.stringify(path.join(path.dirname(root), "study-denied-" + path.basename(root)))},'x');process.exit(2)}catch(e){if(e.code!=='EPERM'&&e.code!=='EACCES')throw e}const s=net.createServer();s.on('error',e=>process.exit(e.code==='EPERM'||e.code==='EACCES'?0:3));s.listen(0,'127.0.0.1',()=>process.exit(4));setTimeout(()=>process.exit(5),2000);`,
  ]);
  const version = run(binary, ["--version"]).trim();
  // Skip network-dependent onboarding only inside this disposable fixture.
  await mkdir(env.CLAUDE_CONFIG_DIR, { recursive: true });
  await writeFile(
    path.join(env.CLAUDE_CONFIG_DIR, "settings.json"),
    JSON.stringify({ theme: "dark", autoUpdates: false }),
  );
  await writeFile(
    path.join(env.CLAUDE_CONFIG_DIR, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      lastOnboardingVersion: version.split(" ")[0],
      theme: "dark",
      projects: { [project]: { hasTrustDialogAccepted: true } },
    }),
  );

  run(binary, ["plugin", "marketplace", "add", market]);
  return {
    argv: ["/usr/bin/sandbox-exec", "-f", profilePath, binary],
    env,
    cwd: project,
    version,
    marketplace: market,
  };
}

async function processSession(spec, cleanup) {
  const screen = new TuiScreen(100, 32);
  const child = spawn("python3", [bridge, "--columns", "100", "--rows", "32", "--", ...spec.argv], {
    cwd: spec.cwd,
    env: spec.env,
    detached: true,
    stdio: ["pipe", "pipe", "pipe"],
  });
  let exitSignal = null;
  let exitCode = null,
    exited = false,
    bytes = 0,
    diagnostics = "";
  const kill = () => {
    if (child.pid) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch (error) {
        if (error.code !== "ESRCH") {
          throw error;
        }
      }
    }
  };

  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (text) => {
    bytes += Buffer.byteLength(text);
    if (bytes > 16 * 1024 * 1024) {
      diagnostics = "Output limit reached";
      kill();
    } else {
      void screen.write(text);
    }
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (text) => {
    diagnostics = (diagnostics + text).slice(-16000);
  });
  child.on("error", (error) => {
    diagnostics = error.message;
  });
  child.on("close", (code, signal) => {
    exitSignal = signal;
    exited = true;
    exitCode = code;
  });
  child.stdin.on("error", () => {});
  return {
    metadata: { version: spec.version, marketplace: spec.marketplace },
    input(text) {
      if (exited) {
        throw new Error("Terminal exited");
      }

      screen.recordInput(text);
      child.stdin.write(JSON.stringify({ type: "input", text }) + "\n");
    },
    async resize(columns, rows) {
      await screen.resize(columns, rows);
      child.stdin.write(JSON.stringify({ type: "resize", columns, rows }) + "\n");
    },
    async snapshot() {
      return { ...(await screen.snapshot()), exited, exitCode, exitSignal, diagnostics };
    },
    async close() {
      if (!exited) {
        const closed = once(child, "close");
        kill();
        await closed;
      }

      const result = await screen.snapshot();
      await screen.dispose();
      await cleanup();
      return { ...result, exited, exitCode, exitSignal, diagnostics };
    },
  };
}

export async function startSession(kind, options) {
  if (kind === "pi") {
    const packageInfo = JSON.parse(
      await readFile(
        new URL("../../node_modules/@earendil-works/pi-coding-agent/package.json", import.meta.url),
        "utf8",
      ),
    );
    const fixture = await startTuiFixture(options.theme ?? "dark");
    let finalSnapshot;
    const snapshot = async () => {
      if (finalSnapshot) {
        return finalSnapshot;
      }

      const result = await fixture.tui.snapshot();
      if (JSON.stringify(result.events).length > 16 * 1024 * 1024) {
        finalSnapshot = { ...result, exited: true, diagnostics: "Output limit reached" };
        await fixture.close();
      }

      return finalSnapshot ?? result;
    };

    return {
      metadata: {
        marketplace: fixture.marketplace,
        version: packageInfo.version,
      },
      input: (text) => fixture.tui.typeText(text),
      resize: (columns, rows) => fixture.tui.resize(columns, rows),
      snapshot,
      close: async () => {
        const result = await snapshot();
        await fixture.close();
        finalSnapshot = { ...result, exited: true };
        return finalSnapshot;
      },
    };
  }

  if (!["claude", "candidate"].includes(kind)) {
    throw new Error("Unknown terminal kind");
  }

  const root = await realpath(await mkdtemp(path.join(tmpdir(), "tui-study-session-")));
  const cleanup = () => rm(root, { recursive: true, force: true });
  try {
    let spec;
    if (kind === "claude") {
      spec = await claudeSpec(root, options.claudeBin ?? "claude");
    } else {
      if (!options.candidate) {
        throw new Error("Start server with --candidate /absolute/trusted-entry.mjs first");
      }

      spec = {
        argv: [process.execPath, await realpath(options.candidate)],
        env: cleanEnvironment(root),
        cwd: root,
        version: "Caller-supplied trusted candidate",
      };
    }

    return await processSession(spec, cleanup);
  } catch (error) {
    await cleanup();
    throw error;
  }
}
