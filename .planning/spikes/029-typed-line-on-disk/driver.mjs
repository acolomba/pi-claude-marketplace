// Types a dummy secret on a command line in one Pi mode, then lists every
// file under the throwaway home, agent folder, project and TMPDIR that holds it.
//
//   node .planning/spikes/029-typed-line-on-disk/driver.mjs <print|json|rpc|tui|leading-space|not-loaded|during-a-run>
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const { resolvePiRuntime } = await import(path.join(repo, "features/lib/pi-runtime.ts"));
const cli = resolvePiRuntime(repo).cliPath;
const SECRET = "SECRET-DUMMY-TYPED-7731";
const mode = process.argv[2];

const root = mkdtempSync(path.join(os.tmpdir(), "typed-line-"));
const driver = `${root}.driver`;
const [home, agent, project, tmp] = ["home", "agent", "project", "tmp"].map((d) => path.join(root, d));
for (const d of [path.join(home, "harness"), agent, project, tmp, driver]) mkdirSync(d, { recursive: true });
const replies = Array.from({ length: 9 }, (_, i) => ({ reply: `reply ${i}`, ...(mode === "during-a-run" && i === 0 ? { delayMs: 2500 } : {}) }));
writeFileSync(path.join(home, "harness", "model-script.json"), JSON.stringify(replies));

const env = {
  PATH: process.env.PATH, HOME: home, PI_CODING_AGENT_DIR: agent, PI_OFFLINE: "1", TMPDIR: tmp,
  TERM: "xterm-256color", LANG: "C.UTF-8", PROBE_LOG: path.join(driver, "probe.log"),
};
const extensions = [
  path.join(repo, "extensions/pi-claude-marketplace/index.ts"),
  path.join(repo, "features/lib/scripted-model/extension.ts"),
  ...(mode === "not-loaded" ? [] : [path.join(here, "probe-extension.ts")]),
];
const base = [cli, "--offline", ...extensions.flatMap((e) => ["--extension", e]), "--provider", "faux", "--model", "faux-1"];
const probe = `/probe set token=${SECRET}`;
const typed = [probe, `/claude:plugin configure demo@mp --config token=${SECRET}`, `/claude:plugin install demo@mp --config token=${SECRET}`];

// Polls until `check` returns a truthy value, and fails after 40 seconds.
async function until(what, check) {
  for (let i = 0; i < 400; i++) {
    const value = check();
    if (value) return value;
    await delay(100);
  }

  throw new Error(`timed out waiting for ${what}`);
}

// Each step is a request, and says whether to wait for the run it starts.
async function rpc(steps) {
  const child = spawn(process.execPath, [...base, "--mode", "rpc"], { cwd: project, env, stdio: ["pipe", "pipe", "ignore"] });
  let output = "";
  child.stdout.on("data", (d) => (output += d));
  const lines = () => output.split("\n").slice(0, -1).filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
  const settled = () => lines().filter((l) => l.type === "agent_settled").length;
  let id = 0;
  const send = async (request) => {
    const own = `r${++id}`;
    child.stdin.write(`${JSON.stringify({ id: own, ...request })}\n`);
    return until(`the answer to ${request.type}`, () => lines().find((l) => l.type === "response" && l.id === own));
  };
  await send({ type: "get_state" });
  for (const { wait = true, ...request } of steps) {
    const before = settled();
    const { command, success, data, error } = await send(request);
    console.log(`  ${command}: ${success ? data?.disposition : error}`);
    if (wait && data?.disposition === "started") await until("the end of the run", () => settled() > before);
  }

  await delay(300);
  child.stdin.end();
  await new Promise((resolve) => child.once("exit", resolve));
}

const prompt = (message, wait = true) => ({ type: "prompt", message, wait });
if (mode === "print" || mode === "json") {
  const flags = mode === "json" ? ["--mode", "json"] : ["-p"];
  const run = spawnSync(process.execPath, [...base, ...flags, "hello one", ...typed, "hello two"], { cwd: project, env, encoding: "utf8", timeout: 60_000 });
  console.log(`  exit ${run.status}, secret in stdout: ${run.stdout.includes(SECRET)}, in stderr: ${run.stderr.includes(SECRET)}`);
} else if (mode === "rpc") {
  await rpc([prompt("hello one"), ...typed.map((t) => prompt(t)), { type: "steer", message: probe }, { type: "follow_up", message: probe }, prompt("hello two")]);
} else if (mode === "leading-space") {
  await rpc([prompt("hello"), prompt(` ${probe}`)]);
} else if (mode === "not-loaded") {
  await rpc([prompt("hello"), prompt(probe)]);
} else if (mode === "during-a-run") {
  await rpc([prompt("hello", false), prompt(probe), prompt("again", false)]);
} else if (mode === "tui") {
  const socket = path.join(driver, "tmux.sock");
  const tmux = (...a) => execFileSync("tmux", ["-S", socket, ...a], { env, encoding: "utf8" });
  const screen = () => tmux("capture-pane", "-p", "-J");
  // Types `text`, sends it once the editor shows it, and waits for `done`.
  const enter = async (text, done) => {
    tmux("send-keys", "-l", text);
    await until(`${text} in the editor`, () => screen().includes(text));
    tmux("send-keys", "Escape");
    await delay(300);
    tmux("send-keys", "Enter");
    await until(`the effect of ${text}`, done);
  };
  tmux("new-session", "-d", "-x", "200", "-y", "50", "-c", project, [process.execPath, ...base].map((x) => `'${x}'`).join(" "));
  await until("Pi's editor", () => screen().includes("probe-extension.ts"));
  await delay(1000);
  await enter("hello one", () => screen().includes("reply 0"));
  await enter(typed[0], () => readFileSync(env.PROBE_LOG, "utf8").includes("command"));
  await enter(typed[1], () => screen().includes("marketplace <add"));
  await enter(typed[2], () => screen().includes('Unknown flag: "--config"'));
  await enter("hello two", () => screen().includes("reply 1"));
  tmux("send-keys", "Up");
  await delay(400);
  tmux("send-keys", "Up");
  await delay(400);
  console.log(`  editor history still shows the line: ${screen().includes(SECRET)}`);
  tmux("send-keys", "C-c");
  await until("an empty editor", () => !screen().includes(SECRET));
  await enter("/debug", () => screen().includes("Debug log written"));
  tmux("send-keys", "-l", "/quit");
  await delay(500);
  tmux("send-keys", "Escape");
  await delay(300);
  tmux("send-keys", "Enter");
  await delay(1500);
} else {
  throw new Error("usage: driver.mjs <print|json|rpc|tui|leading-space|not-loaded|during-a-run>");
}

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(root).filter((f) => statSync(f).isFile());
const hits = files.filter((f) => readFileSync(f).includes(SECRET)).map((f) => path.relative(root, f));
console.log(`  files searched: ${files.length}; files that hold the secret: ${hits.join(", ") || "none"}`);
console.log(readFileSync(env.PROBE_LOG, { encoding: "utf8", flag: "a+" }).replace(/^/gm, "  probe: ").trimEnd());
