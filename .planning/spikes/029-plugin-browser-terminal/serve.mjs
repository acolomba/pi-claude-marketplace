/** Loopback-only viewer for two fixed, disposable terminal programs. */
import { createServer } from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { randomUUID } from "node:crypto";
import xtermHeadless from "@xterm/headless";
const { Terminal } = xtermHeadless;

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, "../../..");
const bridge = path.join(root, "features/lib/pi-tui-pty.py");
const sessions = new Map();
const artifacts = await mkdtemp(path.join(tmpdir(), "plugin-terminal-study-"));
const environment = {
  PATH: "/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin",
  TERM: "xterm-256color",
  COLORTERM: "truecolor",
  LANG: "en_US.UTF-8",
};
let claudeFixture;

async function setupClaude() {
  if (claudeFixture) return claudeFixture;
  const fixture = path.join(artifacts, "claude");
  const home = path.join(fixture, "home"),
    config = path.join(home, ".claude"),
    project = path.join(fixture, "project"),
    market = path.join(fixture, "market");
  for (const p of [config, project, path.join(market, ".claude-plugin")])
    await mkdir(p, { recursive: true });
  const plugins = [];
  for (let i = 0; i < 45; i++) {
    const name = `study-${String(i + 1).padStart(2, "0")}`;
    const p = path.join(market, "plugins", name);
    await mkdir(path.join(p, ".claude-plugin"), { recursive: true });
    await mkdir(path.join(p, "skills", "demo"), { recursive: true });
    await writeFile(
      path.join(p, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name, version: "1.0.0", description: `Local UI research fixture ${i + 1}` }),
    );
    await writeFile(
      path.join(p, "skills", "demo", "SKILL.md"),
      "---\nname: demo\ndescription: Local research fixture\n---\nSay hello.\n",
    );
    plugins.push({
      name,
      source: `./plugins/${name}`,
      description: `Local UI research fixture ${i + 1}`,
    });
  }
  await writeFile(
    path.join(market, ".claude-plugin", "marketplace.json"),
    JSON.stringify({ name: "tui-study", owner: { name: "Terminal study" }, plugins }),
  );
  await writeFile(
    path.join(config, "settings.json"),
    JSON.stringify({ theme: "dark", autoUpdates: false }),
  );
  await writeFile(
    path.join(config, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      lastOnboardingVersion: "2.1.348",
      theme: "dark",
      projects: { [project]: { hasTrustDialogAccepted: true } },
    }),
  );
  const profile = path.join(fixture, "isolation.sb");
  await writeFile(
    profile,
    `(version 1)\n(allow default)\n(deny network*)\n(deny file-write*)\n(allow file-write* (subpath "${fixture}") (subpath "/dev") (subpath "/private/var/folders"))\n(deny file-read* (subpath "/Users/acolomba/.claude") (literal "/Users/acolomba/.claude.json") (subpath "/Users/acolomba/Library/Keychains"))\n(deny mach-lookup (global-name "com.apple.securityd") (global-name "com.apple.security.agent"))\n`,
  );
  const env = {
    ...environment,
    HOME: home,
    CLAUDE_CONFIG_DIR: config,
    CLAUDE_CODE_PLUGIN_CACHE_DIR: path.join(fixture, "cache"),
    XDG_CACHE_HOME: path.join(fixture, "xdg-cache"),
    TMPDIR: fixture,
    ANTHROPIC_API_KEY: "sk-ant-terminal-study-dummy",
    ANTHROPIC_BASE_URL: "http://127.0.0.1:9",
    DISABLE_AUTOUPDATER: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
  };
  const command = ["/usr/bin/sandbox-exec", "-f", profile, "/opt/homebrew/bin/claude"];
  const version = execFileSync(command[0], [...command.slice(1), "--version"], {
    cwd: project,
    env,
    timeout: 15000,
    encoding: "utf8",
  }).trim();
  const added = execFileSync(
    command[0],
    [...command.slice(1), "plugin", "marketplace", "add", market],
    { cwd: project, env, timeout: 20000, encoding: "utf8" },
  );
  await writeFile(path.join(fixture, "setup-evidence.txt"), version + "\n" + added);
  claudeFixture = { command, env, cwd: project, version };
  return claudeFixture;
}

async function start(kind, scenario) {
  const id = randomUUID();
  const spec =
    kind === "claude"
      ? await setupClaude()
      : {
          command: [
            process.execPath,
            path.join(dir, "terminal.mjs"),
            ["mixed", "messages", "empty", "failure"].includes(scenario) ? scenario : "mixed",
          ],
          cwd: root,
          env: { ...environment, HOME: artifacts },
        };
  const child = spawn(
    "python3",
    [bridge, "--columns", "100", "--rows", "32", "--", ...spec.command],
    { cwd: spec.cwd, env: spec.env, stdio: ["pipe", "pipe", "pipe"], detached: true },
  );
  const term = new Terminal({ cols: 100, rows: 32, allowProposedApi: true, scrollback: 2000 });
  const session = {
    id,
    kind,
    child,
    term,
    events: [],
    clients: new Set(),
    tail: Promise.resolve(),
    exited: false,
    diagnostics: "",
    version: spec.version,
  };
  sessions.set(id, session);
  const emit = (event) => {
    session.events.push(event);
    for (const client of session.clients) client.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  emit({ kind: "resize", columns: 100, rows: 32 });
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (text) => {
    emit({ kind: "output", text });
    session.tail = session.tail.then(() => new Promise((resolve) => term.write(text, resolve)));
  });
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (text) => {
    session.diagnostics += text;
  });
  child.on("error", (error) => {
    session.diagnostics += error.message;
  });
  child.on("close", (code) => {
    session.exited = true;
    emit({ kind: "exit", code });
  });
  child.stdin.on("error", () => {});
  return session;
}
async function body(req) {
  let value = "";
  for await (const chunk of req) {
    value += chunk;
    if (value.length > 64000) throw Error("Request too large");
  }
  return JSON.parse(value || "{}");
}
async function stop(s) {
  if (!s.exited) {
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        try {
          process.kill(-s.child.pid, "SIGKILL");
        } catch {}
      }, 3000);
      s.child.once("close", () => {
        clearTimeout(timer);
        resolve();
      });
      try {
        process.kill(-s.child.pid, "SIGTERM");
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }
  for (const client of s.clients) client.end();
}
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const allowed = `127.0.0.1:${server.address().port}`;
  if (
    req.headers.host !== allowed ||
    (req.headers.origin && req.headers.origin !== `http://${allowed}`)
  ) {
    res.writeHead(403);
    res.end("Local viewer only");
    return;
  }
  try {
    if (req.method === "GET" && url.pathname === "/") {
      res.setHeader("Content-Type", "text/html");
      res.end(await readFile(path.join(dir, "viewer.html")));
      return;
    }
    if (req.method === "GET" && ["/xterm.js", "/xterm.css"].includes(url.pathname)) {
      res.setHeader("Content-Type", url.pathname.endsWith(".js") ? "text/javascript" : "text/css");
      res.end(
        await readFile(
          fileURLToPath(
            import.meta.resolve(
              url.pathname.endsWith(".js") ? "@xterm/xterm" : "@xterm/xterm/css/xterm.css",
            ),
          ),
        ),
      );
      return;
    }
    if (req.method === "POST" && url.pathname === "/start") {
      const b = await body(req);
      if (!["prototype", "claude"].includes(b.kind)) throw Error("Unknown program");
      if (sessions.size >= 8) throw Error("Stop an existing terminal first");
      const s = await start(b.kind, b.scenario);
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ id: s.id, kind: s.kind, version: s.version }));
      return;
    }
    const s = sessions.get(url.searchParams.get("id"));
    if (!s) {
      res.writeHead(404);
      res.end("Session not found");
      return;
    }
    if (req.method === "GET" && url.pathname === "/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      for (const event of s.events) res.write(`data: ${JSON.stringify(event)}\n\n`);
      s.clients.add(res);
      req.on("close", () => s.clients.delete(res));
      return;
    }
    if (req.method === "GET" && url.pathname === "/screen") {
      await s.tail;
      const buffer = s.term.buffer.active;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          columns: s.term.cols,
          rows: s.term.rows,
          lines: Array.from(
            { length: s.term.rows },
            (_, i) =>
              buffer.getLine(buffer.baseY + i)?.translateToString(true, 0, s.term.cols) || "",
          ),
          exited: s.exited,
          diagnostics: s.diagnostics,
          version: s.version,
        }),
      );
      return;
    }
    if (req.method === "GET" && url.pathname === "/recording") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(s.events));
      return;
    }
    if (req.method === "POST" && url.pathname === "/input") {
      const b = await body(req);
      if (typeof b.text !== "string") throw Error("Expected text");
      s.events.push({ kind: "input", text: b.text });
      s.child.stdin.write(JSON.stringify({ type: "input", text: b.text }) + "\n");
      res.end("ok");
      return;
    }
    if (req.method === "POST" && url.pathname === "/resize") {
      const b = await body(req);
      if (![b.columns, b.rows].every((n) => Number.isInteger(n) && n >= 2 && n <= 250))
        throw Error("Invalid dimensions");
      await s.tail;
      s.term.resize(b.columns, b.rows);
      const event = { kind: "resize", columns: b.columns, rows: b.rows };
      s.events.push(event);
      for (const client of s.clients) client.write(`data: ${JSON.stringify(event)}\n\n`);
      s.child.stdin.write(
        JSON.stringify({ type: "resize", columns: b.columns, rows: b.rows }) + "\n",
      );
      res.end("ok");
      return;
    }
    if (req.method === "POST" && url.pathname === "/stop") {
      await stop(s);
      await writeFile(path.join(artifacts, `${s.kind}-${s.id}.json`), JSON.stringify(s.events));
      sessions.delete(s.id);
      res.end("ok");
      return;
    }
    res.writeHead(404);
    res.end();
  } catch (error) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end(error.message);
  }
});
server.listen(Number(process.env.PORT || 0), "127.0.0.1", () =>
  process.stdout.write(
    JSON.stringify({ url: `http://127.0.0.1:${server.address().port}`, artifacts }) + "\n",
  ),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, async () => {
    for (const s of sessions.values()) {
      await stop(s);
      await writeFile(path.join(artifacts, `${s.kind}-${s.id}.json`), JSON.stringify(s.events));
    }
    server.close();
    if (claudeFixture)
      await rm(path.join(artifacts, "claude"), {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200,
      });
    process.exit(0);
  });
