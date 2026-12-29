// Question 2: where does the secret show up after a run?
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import {
  files,
  filesWith,
  lines,
  newBox,
  REDACT,
  setSteps,
  show,
  startRpc,
  startTerminal,
  STUB,
  toolTexts,
  USUAL,
} from "./pi.ts";
import { SECRET } from "./probe-extension.ts";
import { echo, fourServers, node } from "./servers.ts";
import { serveHttp } from "./stub-mcp.mjs";

import type { Box, Rec } from "./pi.ts";

const holds = (value: unknown) => JSON.stringify(value).includes(SECRET);
const notices = (records: Rec[]) =>
  records.filter(({ method }) => method === "notify").map(({ message }) => message);

/** The files that hold the secret, without the logs of this spike. */
function showFiles(box: Box): void {
  show("files searched", files(box).length);
  show("files with the secret", filesWith(box, SECRET));
}

async function control(): Promise<void> {
  console.log("Q2 control: a secret in mcp-adapter.json, so the search must find it");
  const config = { mcpServers: { known: { command: node, args: [STUB, "known", SECRET] } } };
  const box = newBox("q2-control", {
    plan: { when: "command", servers: {} },
    steps: [echo("known"), { text: "end" }],
    config,
  });
  const pi = startRpc(box);
  await pi.prompt("go");
  await pi.stop();
  showFiles(box);
}

async function healthy(): Promise<void> {
  console.log(
    "Q2a: four healthy servers with the secret, one configured server, one plain runtime server",
  );
  const http = await serveHttp();
  const names = ["s-env", "s-args", "h-headers", "h-url"];
  const plain = { command: node, args: [STUB, "plain"] };
  // `excludeTools` is in the adapter's hash, and a name of no tool changes nothing else.
  const salted = { ...fourServers(http.url)["s-env"], excludeTools: [`no-tool-${randomUUID()}`] };
  const dump = "env; echo ---; tr '\\0' '\\n' < /proc/$PPID/environ";
  const box = newBox("q2a", {
    plan: { when: "session_start", servers: { ...fourServers(http.url), salted, plain } },
    steps: [
      ...[...names, "salted", "plain", "configured"].map((name) => echo(name)),
      { tool: "mcp", args: {} },
      ...names.map((server) => ({ tool: "mcp", args: { server } })),
      { tool: "bash", args: { command: dump } },
      { text: "end" },
    ],
    config: {
      mcpServers: { configured: { command: node, args: [STUB, "configured"] } },
      settings: { trace: { enabled: true, file: "trace.jsonl" } },
    },
  });
  http.log(box.evidence);
  const pi = startRpc(box);
  const turn = await pi.prompt("go");
  for (const name of names) await pi.prompt(`/observe ${name}`);
  const status = notices(await pi.prompt("/mcp-adapter status"));
  const tools = notices(await pi.prompt("/mcp-adapter tools"));
  await pi.prompt("/spike env");
  const environ = readFileSync(`/proc/${pi.pid}/environ`, "utf8");
  const starts = lines(box, "stub").filter(({ event }) => event === "start");
  const proc = (tag: string, file: string) => {
    const { pid } = starts.find((line) => line.tag === tag)!;
    return readFileSync(`/proc/${pid}/${file}`, "utf8").replaceAll("\0", " ").trim();
  };
  const commandLine = proc("s-args", "cmdline");
  const serverEnviron = proc("s-env", "environ");
  await pi.stop();
  http.close();

  showFiles(box);
  show(
    "the adapter's own files",
    files(box).filter((file) => /mcp|trace/.test(file) && !file.startsWith("tmp/")),
  );
  show("/proc/<pi>/environ holds the secret", environ.includes(SECRET));
  show(
    "Pi's process.env holds the secret",
    holds(lines(box, "probe").find(({ event }) => event === "env")),
  );
  const bash = toolTexts(turn).find(({ tool }) => tool === "bash")!.text;
  show(
    "the bash tool's environment, and Pi's as bash reads it, hold the secret",
    bash.includes(SECRET),
  );
  show("lines that bash printed", bash.split("\n").length);
  for (const { tag, env } of starts)
    show(`the environment of server ${tag} holds the secret`, holds(env));
  show("the command line of server s-args", commandLine.split("/").at(-1));
  show(
    "another process of the user reads it in /proc/<s-env>/environ",
    serverEnviron.includes(SECRET),
  );
  show("text that the model read holds the secret", holds(toolTexts(turn)));
  show("/mcp-adapter status", status);
  show("/mcp-adapter status and tools hold the secret", holds([status, tools]));
  show("Pi's output holds the secret", holds(pi.records) || pi.stderr().includes(SECRET));
  for (const { name, answer } of lines(box, "observer").filter(
    ({ event }) => event === "snapshot",
  )) {
    show(`another extension reads ${name} through runtime-snapshot:v1`, answer);
  }
  show(
    "texts of the calls",
    toolTexts(turn)
      .slice(0, 7)
      .map(({ text }) => text),
  );
  for (const name of ["s-env", "salted"]) {
    show(`guesses that match the configHash of ${name} in mcp-cache.json`, hashGuesses(box, name));
  }
}

/** Every write of Pi and its children, so a file that lived only for a moment shows too. */
async function traced(): Promise<void> {
  console.log("Q2e: the system calls that write the secret, in a run with a reload");
  const http = await serveHttp();
  const names = ["s-env", "s-args", "h-headers", "h-url"];
  const turn = [...names.map((name) => echo(name)), { text: "end" }];
  const box = newBox("q2e", {
    plan: { when: "session_start", servers: fourServers(http.url), wake: "s-env" },
    steps: [...turn, ...turn],
  });
  const log = path.join(box.evidence, "strace.txt");
  const calls = "trace=write,writev,pwrite64,pwritev,pwritev2,sendto,sendmsg";
  const pi = startRpc(box, {
    wrap: ["strace", "-f", "-y", "-s", "1000000", "-e", calls, "-o", log],
  });
  const texts = toolTexts(await pi.prompt("go"));
  await pi.prompt("/spike reload");
  texts.push(...toolTexts(await pi.prompt("go")));
  await pi.stop();
  http.close();
  show(
    "the calls",
    texts.map(({ text }) => text),
  );

  const writes = readFileSync(log, "utf8")
    .split("\n")
    .filter((line) => /^\d+ +\w+\(\d+</.test(line));
  // strace names a file by its path, and a connection as `socket:[<number>]`.
  const target = (line: string) =>
    line.match(/^\d+ +\w+\(\d+<(.*?)>[,)]/)![1]!.replace(/:\[.*/, "");
  const into = (all: string[]) =>
    [...new Set(all.map(target))].map((name) =>
      name.startsWith(box.evidence) ? "the stub's own log" : name,
    );
  show("writes seen", writes.length);
  show("files written", into(writes).filter((name) => name.startsWith("/")).length);
  show("written with the secret, to", into(writes.filter((line) => line.includes(SECRET))));
}

// The adapter's `computeServerHash` (metadata-cache.ts): a SHA-256, without a
// salt, over the definition with its variables filled in.
function hashGuesses(box: Box, name: string): string[] {
  const cache = JSON.parse(readFileSync(path.join(box.agentDir, "mcp-cache.json"), "utf8"));
  const stable = (value: any): string => {
    if (value === undefined) return "undefined";
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable(value[key])}`)
      .join(",")}}`;
  };
  const guess = (secret: string) => {
    const identity = {
      command: node,
      args: [STUB, "s-env"],
      socket: undefined,
      env: { TOKEN: secret },
      inheritEnv: true,
      literalEnv: false,
      ...Object.fromEntries(
        [
          "cwd",
          "url",
          "headers",
          "requestHeadersCommand",
          "auth",
          "protocolVersion",
          "bearerToken",
          "bearerTokenEnv",
          "exposeResources",
          "includeTools",
          "excludeTools",
        ].map((key) => [key, undefined]),
      ),
    };
    return createHash("sha256").update(stable(identity)).digest("hex");
  };
  return ["SECRET-DUMMY-028", "SECRET-DUMMY-029", "SECRET-DUMMY-030"].filter(
    (secret) => guess(secret) === cache.servers[name].configHash,
  );
}

async function failing(): Promise<void> {
  console.log("Q2b: servers that fail; what each error says");
  const http = await serveHttp();
  const closed = await serveHttp();
  closed.close();
  const key = { "X-Api-Key": "@SECRET@" };
  const servers: Record<string, Rec> = {
    "no-command": { command: "/no/such/command", args: ["--token", "@SECRET@"] },
    "dies-quietly": { command: node, args: ["-e", "process.exit(3)", "@SECRET@"] },
    "dies-with-stderr": { command: node, args: [STUB, "dies", "--die", "--token", "@SECRET@"] },
    "no-cwd": { command: node, args: [STUB, "cwd"], cwd: "/no/such/@SECRET@" },
    "bad-url": { url: "http://[bad/200/x?key=@SECRET@" },
    "refused-query": { url: `${closed.url}/200/x?key=@SECRET@` },
    "refused-path": { url: `${closed.url}/200/@SECRET@` },
    "http-401": { url: `${http.url}/401/x?key=@SECRET@`, headers: key },
    "http-404": { url: `${http.url}/404/x?key=@SECRET@`, headers: key },
    "http-500": { url: `${http.url}/500/x?key=@SECRET@`, headers: key },
    "bad-header": { url: `${http.url}/200/x`, headers: { "X-Api-Key": "@SECRET@\nx" } },
  };
  // As today: the server is in mcp-adapter.json, and names a process variable.
  const today = ["dies-with-stderr", "refused-path"];
  const cases: [string, Rec, boolean][] = [
    ...Object.entries(servers).map(([name, definition]): [string, Rec, boolean] => [
      name,
      definition,
      true,
    ]),
    ...today.map((name): [string, Rec, boolean] => {
      const text = JSON.stringify(servers[name]).replaceAll("@SECRET@", "${SPIKE_SECRET}");
      return [`${name}-in-file`, JSON.parse(text), false];
    }),
  ];
  for (const [name, definition, inMemory] of cases) {
    const box = newBox(`q2b-${name}`, {
      plan: { when: "session_start", servers: inMemory ? { [name]: definition } : {} },
      steps: [echo(name), { tool: "mcp", args: {} }, { text: "end" }],
      config: { mcpServers: inMemory ? {} : { [name]: definition } },
    });
    http.log(box.evidence);
    const pi = startRpc(box, { env: inMemory ? {} : { SPIKE_SECRET: SECRET } });
    const turn = await pi.prompt("go");
    const status = notices(await pi.prompt("/mcp-adapter status"));
    await pi.stop();
    const [call, list] = toolTexts(turn);
    show(name, call!.text.replaceAll("\n", " | ").slice(0, 700));
    show(`${name}: holds the secret`, {
      toolResult: holds(call),
      proxyStatus: holds(list),
      userStatus: holds(status),
      notices: holds(notices(turn)),
      stderr: pi.stderr().includes(SECRET),
      files: filesWith(box, SECRET).map((file) => file.split("/").slice(-2).join("/")),
    });
  }
  http.close();
}

/** What an extension that knows the secret can do about the session file. */
async function redacted(): Promise<void> {
  const dies = { command: node, args: [STUB, "dies", "--die", "--token", "@SECRET@"] };
  for (const [starter, wake] of [
    ["the model's call", {}],
    ["a wake call at session_start", { wake: "dies" }],
  ] as const) {
    console.log(`Q2f: ${starter} starts a server that fails; tool results lose the secret`);
    const box = newBox("q2f", {
      plan: { when: "session_start", ...wake, servers: { dies } },
      steps: [echo("dies"), { tool: "mcp", args: {} }, { text: "end" }],
    });
    const pi = startRpc(box, { extensions: [...USUAL, REDACT] });
    await sleep(3000);
    show("starts of the server before the first turn", lines(box, "stub").length);
    const turn = await pi.prompt("go");
    show("Pi's output holds the secret", holds(pi.records) || pi.stderr().includes(SECRET));
    const status = notices(await pi.prompt("/mcp-adapter status"));
    await pi.stop();
    const calls = lines(box, "probe").filter(({ event }) => event === "call");
    for (const { text } of calls) show("our extension reads from the wake call", text);
    for (const { text } of toolTexts(turn)) show("the model reads", text.replaceAll("\n", " | "));
    show("the user's status text holds the secret", holds(status));
    showFiles(box);
  }
}

/** What the server and npm, and not the adapter, write down. */
async function talkative(): Promise<void> {
  console.log("Q2d: a healthy server that logs its settings, and two that npx starts");
  const token = ["--token", "@SECRET@"];
  const box = newBox("q2d", { plan: { when: "session_start", servers: {} } });
  // Two packages, so npx needs no registry: a folder, which the adapter leaves
  // to npx, and one that npm's cache holds, which the adapter starts itself.
  const folder = path.join(box.evidence, "stub-folder");
  const cached = path.join(box.home, ".npm/_npx/0123456789abcdef/node_modules/stub-cached");
  for (const [dir, end] of [
    [folder, "\nserveStdio();\n"],
    [cached, ""],
  ] as const) {
    mkdirSync(dir, { recursive: true });
    const program = `#!/usr/bin/env node\n${readFileSync(STUB, "utf8")}${end}`;
    writeFileSync(path.join(dir, "stub-mcp.mjs"), program, { mode: 0o755 });
    const name = path.basename(dir);
    const manifest = { name, version: "1.0.0", type: "module", bin: { [name]: "stub-mcp.mjs" } };
    writeFileSync(path.join(dir, "package.json"), JSON.stringify(manifest));
  }

  const servers = {
    noisy: { command: node, args: [STUB, "noisy", "--noisy", ...token] },
    "npx-cached": { command: "npx", args: ["-y", "stub-cached", "npx-cached", ...token] },
    "npx-folder": { command: "npx", args: ["-y", folder, "npx-folder", ...token] },
  };
  writeFileSync(
    path.join(box.evidence, "plan.json"),
    JSON.stringify({ when: "session_start", servers }),
  );
  setSteps(
    box,
    Object.keys(servers).flatMap((name) => [echo(name), { text: "end" }]),
  );

  const pi = startRpc(box, { env: { npm_config_offline: "true", npm_config_audit: "false" } });
  let before: string[] = [];
  for (const name of Object.keys(servers)) {
    show(`the call of ${name}`, toolTexts(await pi.prompt("go"))[0]!.text);
    const now = filesWith(box, SECRET);
    show(
      "new files with the secret",
      now.filter((file) => !before.includes(file)),
    );
    before = now;
  }
  await pi.stop();
  for (const file of before) {
    const text = readFileSync(path.join(box.dir, file), "utf8");
    const line = text.split("\n").find((candidate) => candidate.includes(SECRET))!;
    show(file, line.slice(0, 300));
  }
  const npxCache = path.join(box.agentDir, "mcp-npx-cache.json");
  show("the adapter's npx cache", readFileSync(npxCache, "utf8").replaceAll(box.dir, "<box>"));
  show("Pi's output holds the secret", holds(pi.records) || pi.stderr().includes(SECRET));
}

async function panel(): Promise<void> {
  console.log(
    "Q2c: the adapter's panel in a terminal; space makes s-env's tools direct, ctrl+s saves",
  );
  const http = await serveHttp();
  const box = newBox("q2c", {
    plan: { when: "session_start", servers: fourServers(http.url) },
    steps: [echo("s-env"), echo("s-args"), { text: "END-OF-TURN" }, { text: "LAST-TURN" }],
  });
  http.log(box.evidence);
  const pi = startTerminal(box);
  await pi.submit("go");
  await pi.waitFor(/END-OF-TURN/);
  const from = pi.text().length;
  await pi.submit("/mcp-adapter");
  const screen = await pi.waitFor(/h-url[\s\S]*?(esc|close)/i, from);
  show(
    "the panel",
    screen.slice(screen.lastIndexOf("MCP Servers")).replaceAll(/\s+/g, " ").slice(0, 500),
  );
  const saved = pi.text().length;
  pi.type(" ");
  await pi.waitFor(/1 direct|1 tools?|unsaved/i, saved);
  pi.type("\u0013");
  await pi.waitFor(/Direct tools updated/, saved);
  show("the adapter says", "Direct tools updated for this session.");
  await pi.submit("go");
  await pi.waitFor(/LAST-TURN/);
  writeFileSync(path.join(box.evidence, "screen.txt"), pi.text());
  await pi.stop();
  http.close();
  const files = [
    path.join(box.agentDir, "mcp-adapter.json"),
    path.join(box.project, ".pi", "mcp-adapter.json"),
  ];
  show(
    "adapter config files after it",
    files.filter((file) => existsSync(file)),
  );
  const tools = lines(box, "model").map((call) =>
    call.tools.map(({ name }: Rec) => name).join(" "),
  );
  show("the model's tools, before and after", [tools.at(-2), tools.at(-1)]);
  show("the terminal showed the secret", pi.text().includes(SECRET));
  showFiles(box);
}

const parts: Record<string, () => Promise<void>> = {
  control,
  healthy,
  traced,
  failing,
  redacted,
  talkative,
  panel,
};
for (const part of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts))
  await parts[part]!();
