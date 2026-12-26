// Question 1: does a server registered in memory connect, and what does the
// model see of it?
import { lines, newBox, setSteps, show, startRpc, STUB, toolTexts } from "./pi.ts";
import { SECRET } from "./probe-extension.ts";
import { echo, fourServers, node } from "./servers.ts";
import { serveHttp } from "./stub-mcp.mjs";

import type { Rec } from "./pi.ts";

async function connectFour(): Promise<void> {
  console.log("Q1a: four servers, registered at session_start, called by the model");
  const http = await serveHttp();
  const names = ["s-env", "s-args", "h-headers", "h-url"];
  const box = newBox("q1a", {
    plan: { when: "session_start", servers: fourServers(http.url) },
    steps: [
      { tool: "mcp", args: {} },
      { tool: "mcp", args: { server: "s-env" } },
      ...names.map((name) => echo(name)),
      { tool: "mcp", args: { search: "echo" } },
      { text: "end" },
    ],
  });
  http.log(box.evidence);
  const pi = startRpc(box);
  const turn = await pi.prompt("go");
  await pi.stop();
  http.close();

  for (const { name, result } of lines(box, "probe").filter(({ event }) => event === "register")) {
    show(`register ${name}`, result);
  }
  for (const { tool, text } of toolTexts(turn)) show(`the model reads from ${tool}`, text);
  const stub = lines(box, "stub");
  const got = (tag: string) =>
    stub.some((line) => line.tag === tag && JSON.stringify(line).includes(SECRET));
  for (const name of names) show(`${name} received the secret`, got(name));
  const calls = lines(box, "model");
  const toolNames = (call: Rec) => call.tools.map(({ name }: Rec) => name).join(" ");
  show("tools in the model's first call", toolNames(calls[0]!));
  show("tools in the model's last call", toolNames(calls.at(-1)!));
  const proxy = (call: Rec) => call.tools.find(({ name }: Rec) => name === "mcp").description;
  show(
    "the proxy tool's description, first call",
    proxy(calls[0]!).split("\n").slice(0, 12).join(" | "),
  );
  show(
    "the proxy tool's description, last call",
    proxy(calls.at(-1)!).split("\n").slice(0, 12).join(" | "),
  );
  const events = lines(box, "observer").filter(({ event }) => event === "tool_call");
  show("tool events that a hook sees", events.map(({ toolName }) => toolName).join(" "));
}

async function directTools(): Promise<void> {
  const http = await serveHttp();
  const prefixes = [undefined, "server", "none", "short", "mcp"];
  const direct = [undefined, true, "search", ["echo"]];
  const servers: Record<string, Rec> = {};
  for (const [p, toolPrefix] of prefixes.entries()) {
    for (const [d, directTools] of direct.entries()) {
      servers[`x${p}${d}`] = { url: `${http.url}/200/x${p}${d}`, toolPrefix, directTools };
    }
  }

  const settings: [string, Rec, Rec][] = [
    ["no settings", {}, {}],
    ["settings.directTools true", { directTools: true }, {}],
    [
      "settings.directTools search, toolPrefix mcp",
      { directTools: "search", toolPrefix: "mcp" },
      {},
    ],
    ["settings.namespaceProxyTools false", { namespaceProxyTools: false }, {}],
    ["MCP_DIRECT_TOOLS=x00,x43/echo", {}, { MCP_DIRECT_TOOLS: "x00,x43/echo" }],
  ];
  for (const [label, setting, env] of settings) {
    console.log(
      `Q1b: ${Object.keys(servers).length} definitions with each toolPrefix and directTools; ${label}`,
    );
    const box = newBox("q1b", {
      plan: { when: "session_start", servers },
      config: { mcpServers: {}, settings: setting },
    });
    http.log(box.evidence);
    const pi = startRpc(box, { env });
    for (const name of Object.keys(servers)) await pi.prompt(`/spike call ${name} echo {}`);
    await pi.prompt("/spike tools");
    await pi.stop();
    const { tools } = lines(box, "probe").findLast(({ event }) => event === "tools")!;
    const mcp = tools.filter(({ name }: Rec) => /mcp|echo/.test(name));
    const byExposure = Object.groupBy(mcp, ({ exposure, name }: any) =>
      name.includes("echo") ? `echo tools, ${exposure}` : `proxy tools, ${exposure}`,
    );
    for (const [exposure, list] of Object.entries(byExposure)) {
      show(
        exposure,
        `${list!.length}, such as ${list!
          .slice(0, 3)
          .map(({ name }: any) => name)
          .join(" ")}`,
      );
    }
  }
  http.close();
}

/** Does a call work by each tool name that the adapter tells the model? */
async function toolNames(): Promise<void> {
  const deferred = "mcp__s__echo";
  for (const toolPrefix of [undefined, "none", "short", "mcp"]) {
    console.log(`Q1c: the names that the model reads, with toolPrefix ${toolPrefix}`);
    const box = newBox("q1c", {
      plan: {
        when: "session_start",
        servers: { s: { command: node, args: [STUB, "s"], toolPrefix } },
      },
      steps: [{ tool: "mcp", args: { connect: "s" } }, { text: "end" }],
    });
    const pi = startRpc(box);
    await pi.prompt("go");
    setSteps(box, [
      { text: "" },
      { text: "" },
      { tool: "mcp", args: { search: "echo" } },
      { tool: "mcp", args: { tool: deferred, args: "{}" } },
      { tool: deferred, args: {} },
      { tool: "mcp", args: { server: "s", tool: deferred, args: "{}" } },
      { tool: "mcp__s", args: { tool: "echo", args: {} } },
      { text: "end" },
    ]);
    const [search, ...rest] = toolTexts(await pi.prompt("go")).map(({ text }) => text);
    const named = /^\w*echo$/m.exec(search!)![0];
    const labels = [
      `mcp({ tool: "${deferred}" })`,
      `${deferred}, which the model does not have`,
      `mcp({ server: "s", tool: "${deferred}" })`,
      'mcp__s({ tool: "echo" })',
    ];
    for (const [i, label] of labels.entries()) show(label, rest[i]);
    setSteps(box, [
      ...Array.from({ length: 8 }, () => ({ text: "" })),
      { tool: "mcp", args: { tool: named, args: "{}" } },
      { text: "end" },
    ]);
    const [byName] = toolTexts(await pi.prompt("go"));
    show(`mcp({ tool: "${named}" }), the name from the search`, byName!.text);
    await pi.stop();
  }
}

const parts: Record<string, () => Promise<void>> = { connectFour, directTools, toolNames };
for (const part of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts))
  await parts[part]!();
