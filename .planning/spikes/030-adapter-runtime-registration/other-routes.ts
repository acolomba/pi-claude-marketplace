// Not one of the eight questions: two other routes that keep a secret out of
// the files and out of Pi's environment. They are Pi's own
// `pi.registerMcpServer()`, and an entry of `mcp-adapter.json` whose value is
// a command.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { launchChild } from "./children.ts";
import { filesWith, lines, newBox, show, startRpc, STUB, toolTexts } from "./pi.ts";
import { SECRET } from "./probe-extension.ts";
import { echo, fourServers, node } from "./servers.ts";
import { serveHttp } from "./stub-mcp.mjs";

import type { Plan } from "./probe-extension.ts";
import type { Box, Rec } from "./pi.ts";

function showLeaks(box: Box, pid: number): void {
  show("files with the secret", filesWith(box, SECRET));
  show(
    "Pi's environment holds it",
    readFileSync(`/proc/${pid}/environ`, "latin1").includes(SECRET),
  );
}

async function piApi(): Promise<void> {
  console.log(
    "Other route 1: pi.registerMcpServer(), called while the extension loads; the adapter is active",
  );
  const http = await serveHttp();
  const names = ["s-env", "s-args", "h-headers", "h-url"];
  const box = newBox("other-1", {
    plan: { api: "pi", when: "factory", servers: fourServers(http.url) },
    steps: [...names.map((name) => echo(name)), { text: "end" }],
  });
  http.log(box.evidence);
  const pi = startRpc(box);
  show(
    "the calls",
    toolTexts(await pi.prompt("go"))
      .map(({ text }) => text)
      .join(", "),
  );
  const got = lines(box, "stub").filter((line) => JSON.stringify(line).includes(SECRET));
  show("servers that received the secret", [...new Set(got.map(({ tag }) => tag))].join(" "));
  const events = lines(box, "observer").filter(({ event }) => event === "tool_call");
  show("tool events", events.map(({ toolName }) => toolName).join(" "));
  await pi.prompt("/observe s-env");
  const { answer, listedByPi } = lines(box, "observer").at(-1)!;
  show(
    "another extension reads the secret, from the adapter",
    JSON.stringify(answer).includes(SECRET),
  );
  show("another extension reads the secret, from Pi", JSON.stringify(listedByPi).includes(SECRET));
  showLeaks(box, pi.pid);
  await pi.stop();
  http.close();

  for (const tools of [undefined, "read,mcp:plugin_p_s"]) {
    const child = await launchChild({
      plan: {
        api: "pi",
        when: "factory",
        servers: { plugin_p_s: { command: node, args: [STUB, "s"] } },
      },
      config: { mcpServers: {} },
      tools,
      async: true,
      before: echo("plugin_p_s"),
      step: echo("plugin_p_s"),
    });
    show(`a background child, tools: ${tools}`, child);
  }
}

async function commandValue(): Promise<void> {
  console.log(
    "Other route 2: entries of mcp-adapter.json, as today, with `!<command>` in env and in headers",
  );
  const http = await serveHttp();
  const print = path.join(path.dirname(fileURLToPath(import.meta.url)), "print-secret.mjs");
  const store = path.join(mkdtempSync(path.join(tmpdir(), "spike030-store-")), "secret.txt");
  const key = "plugin_p_s_";
  const value = `!${node} ${print} ${store}`;
  const usual = { directTools: "search", toolPrefix: "mcp", lifecycle: "lazy-keep-alive" };
  const entry = { command: node, args: [STUB, "s"], env: { TOKEN: value }, ...usual };
  const remote = { url: `${http.url}/200/h`, headers: { "X-Api-Key": value }, ...usual };
  const plan: Plan = { when: "command", servers: {} };
  const config = { mcpServers: { [key]: entry, plugin_p_h_: remote } };
  const steps = [echo(key), echo("plugin_p_h_"), { text: "end" }];
  const box = newBox("other-2", { plan, config, steps: [...steps, ...steps] });
  http.log(box.evidence);
  const hashes: string[] = [];
  for (const secret of [SECRET, "another-secret"]) {
    writeFileSync(store, secret);
    const pi = startRpc(box);
    show(
      "the calls",
      toolTexts(await pi.prompt("go")).map(({ text }) => text),
    );
    const seen = lines(box, "stub");
    const headers = seen.filter((line) => line.headers).map((line) => line.headers["x-api-key"]);
    show("the servers received", [
      seen.findLast(({ event }) => event === "start")!.env.TOKEN,
      headers.at(-1),
    ]);
    showLeaks(box, pi.pid);
    await pi.stop();
    const cache = JSON.parse(readFileSync(path.join(box.agentDir, "mcp-cache.json"), "utf8"));
    hashes.push(cache.servers[key].configHash);
  }
  show("the hash in the cache is the same for both secrets", hashes[0] === hashes[1]);
  const events: Rec[] = lines(box, "observer").filter(({ event }) => event === "tool_call");
  show("tool events", [...new Set(events.map(({ toolName }) => toolName))].join(" "));
  http.close();
  const child = await launchChild({
    plan,
    config: { mcpServers: { [key]: entry } },
    tools: `read,mcp:${key}`,
    async: true,
    before: echo(key),
    step: { tool: "mcp__plugin_p_s__echo", args: { text: "child" } },
  });
  show(`a background child, tools: read,mcp:${key}`, child);
}

const parts: Record<string, () => Promise<void>> = { piApi, commandValue };
for (const part of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts))
  await parts[part]!();
