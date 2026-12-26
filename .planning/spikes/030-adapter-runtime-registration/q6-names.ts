// Question 6: which names do hooks, `mcp_tool` hooks, agents, and children of
// pi-subagents know the server by?
import {
  isMcpProxyCall,
  serverPrefixNames,
  toolLiteralNames,
} from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import {
  builtinMcpServerName,
  generatedMcpServerKey,
} from "../../../extensions/pi-claude-marketplace/domain/name.ts";
import { launchChild } from "./children.ts";
import { lines, newBox, setSteps, show, startRpc, STUB, toolTexts } from "./pi.ts";
import { echo, node, slow } from "./servers.ts";

import type { Step } from "./model-extension.ts";
import type { Plan } from "./probe-extension.ts";
import type { Rec } from "./pi.ts";

/** The key of server `s` of plugin `p` in `mcp-adapter.json` today: `plugin_p_s_`. */
const TODAY = generatedMcpServerKey("p", "s");
/** Its name in Pi's built-in MCP today: `plugin_p_s`. */
const PLAIN = builtinMcpServerName("p", "s");

/** The entry as the project writes it today, with the secret in `env`. */
const ENTRY = {
  command: node,
  args: [STUB, "s"],
  env: { TOKEN: "@SECRET@" },
  directTools: "search",
  toolPrefix: "mcp",
  lifecycle: "lazy-keep-alive",
};
const NONE: Plan = { when: "command", servers: {} };
const memory = (key: string): Plan => ({
  when: "session_start",
  wake: "none",
  servers: { [key]: ENTRY },
});

async function names(): Promise<void> {
  // The last one gives a server name that is over the adapter's 59 characters.
  const long = "an-example-plugin-with-a-name-that-is-longer-than-usual";
  for (const plugin of ["p", "my-plugin", long]) {
    const today = generatedMcpServerKey(plugin, "s");
    const plain = builtinMcpServerName(plugin, "s");
    await namesOf(plugin, today, "in mcp-adapter.json, as today");
    await namesOf(plugin, today, "in memory");
    await namesOf(plugin, plain, "in memory");
  }
}

async function namesOf(plugin: string, key: string, where: string): Promise<void> {
  console.log(`Q6a: ${key} ${where}`);
  const configured = where !== "in memory";
  const fill = [echo(key), { text: "end" }];
  const box = newBox("q6a", {
    plan: configured ? NONE : memory(key),
    steps: fill,
    config: { mcpServers: configured ? { [key]: ENTRY } : {} },
    settings: { defaultTools: ["+tool_search"] },
  });
  const pi = startRpc(box);
  await pi.prompt("go");
  await pi.prompt("/spike tools");
  const { tools } = lines(box, "probe").findLast(({ event }) => event === "tools")!;
  const { name: tool, namespace } = tools.find(({ exposure }: Rec) => exposure === "deferred");
  const ownProxy = tools.some(({ name }: Rec) => name === namespace);
  show("the tool in Pi", tool);
  show("the server's own proxy tool", ownProxy ? namespace : "none");

  // A plugin's hooks, skills, and agents hold Claude Code's names.
  const claude = `mcp__plugin_${plugin}_s__`;
  const args = { text: "hi" };
  const routes: Record<string, Step> = {
    'mcp({ server, tool: "echo" })': echo(key, args),
    "mcp({ tool: Claude Code's name })": {
      tool: "mcp",
      args: { tool: `${claude}echo`, args: JSON.stringify(args) },
    },
    ...(ownProxy
      ? { [`${namespace}({ tool: "echo" })`]: { tool: namespace, args: { tool: "echo", args } } }
      : {}),
    "a direct call": { tool, args },
    tool_search: { tool: "tool_search", args: { query: "echo" } },
    "a direct call after tool_search": { tool, args },
  };
  setSteps(box, [...fill, ...Object.values(routes), { text: "end" }]);
  const before = lines(box, "observer").length;
  const texts = toolTexts(await pi.prompt("go")).map(({ text }) => text.replaceAll("\n", " "));
  for (const [i, route] of Object.keys(routes).entries()) show(route, texts[i]);
  const offered = lines(box, "model").map(({ tools: all }) =>
    all.map(({ name }: Rec) => name).filter((name: string) => name.startsWith("mcp")),
  );
  show("MCP tools that the model has, first and last call", [offered[0], offered.at(-1)]);
  const calls = lines(box, "observer")
    .slice(before)
    .filter(({ event }) => event === "tool_call");
  show("tool_call events", calls.map(({ toolName }) => toolName).join(", "));

  // The project's own matcher rules, on the names that real Pi sent.
  const inner = calls.filter(
    ({ toolName, input }) => toolName !== "tool_search" && !isMcpProxyCall({ toolName, input }),
  );
  show("inputs of the server's own tool events", [
    ...new Set(inner.map(({ input }) => JSON.stringify(input))),
  ]);
  for (const piName of new Set(inner.map(({ toolName }) => toolName))) {
    const rules = {
      "the adapter rule": { piName, builtinServer: undefined },
      "the built-in MCP rule": { piName, builtinServer: builtinMcpServerName(plugin, "s") },
    };
    for (const [rule, identity] of Object.entries(rules)) {
      show(`${piName} fires the hook matchers, by ${rule}`, {
        [`${claude}echo`]: toolLiteralNames(`${claude}echo`, identity),
        [`${claude}*`]: serverPrefixNames(claude, identity),
      });
    }
  }

  await pi.prompt(`/spike call ${key} echo {"text":"hook"}`);
  await pi.stop();
  const call = lines(box, "probe").findLast(({ server }) => server === key)!;
  show("the call of an mcp_tool hook, by key", call.text);
}

/** The `tools` lines that an agent file can hold, and the child's one call. */
function grants(configured: boolean): [string, string | undefined, Step][] {
  const args = { text: "child" };
  // The names that Q6a found.
  const tool = configured ? "mcp__plugin_p_s__echo" : "mcp__plugin_p_s___echo";
  const ownProxy = `mcp__${TODAY}`;
  return [
    ["no tools line", undefined, echo(TODAY, args)],
    ["the adapter form", `read,mcp:${TODAY}`, { tool: "mcp__plugin_p_s__echo", args }],
    ["the built-in form", `read,mcp:${PLAIN}`, { tool: "mcp__plugin_p_s__echo", args }],
    ["the proxy tool", "read,mcp", echo(TODAY, args)],
    [
      "the server's own proxy tool",
      `read,${ownProxy}`,
      { tool: ownProxy, args: { tool: "echo", args } },
    ],
    ["the tool's name in Pi", `read,${tool}`, { tool, args }],
  ];
}

async function children(): Promise<void> {
  for (const configured of [true, false]) {
    console.log(`Q6b: children; ${TODAY} is ${configured ? "in mcp-adapter.json" : "in memory"}`);
    for (const async of [false, true]) {
      for (const [label, tools, step] of grants(configured)) {
        const child = await launchChild({
          plan: configured ? NONE : memory(TODAY),
          config: { mcpServers: configured ? { [TODAY]: ENTRY } : {} },
          tools,
          async,
          before: echo(TODAY),
          step,
        });
        show(`${async ? "background" : "foreground"}, ${label} (tools: ${tools})`, child);
      }
    }
  }
}

/** The narrow grant of an in-memory server, before anything has filled the adapter's cache. */
async function childWithoutCache(): Promise<void> {
  console.log(
    "Q6c: a background child, granted only the server's own proxy tool; the cache is empty",
  );
  const servers = { [PLAIN]: ENTRY };
  const slowly = { [PLAIN]: slow(ENTRY) };
  // `wake` names the server whose missing tool our extension calls: in the main
  // session, which fills the cache, or in the child.
  const waits = { servers: slowly, wakeInChild: PLAIN, wait: true };
  const cases: [string, Partial<Plan> & Pick<Plan, "servers">][] = [
    ["no wake call", { servers }],
    ["the child wakes only the adapter", { servers, wakeInChild: "none" }],
    ["the main session wakes the server", { servers, wake: PLAIN, wakeInChild: "" }],
    [
      "the main session wakes the server, and the child wakes only the adapter",
      { servers, wake: PLAIN, wakeInChild: "none" },
    ],
    ["the child wakes the server", { servers, wakeInChild: PLAIN }],
    ["the child wakes a server that starts in 3 s, and waits", waits],
    ["the same at resources_discover", { ...waits, when: "resources_discover" }],
  ];
  for (const [label, plan] of cases) {
    const child = await launchChild({
      plan: { when: "session_start", ...plan },
      config: { mcpServers: {} },
      tools: `read,mcp__${PLAIN}`,
      async: true,
      before: undefined,
      step: { tool: `mcp__${PLAIN}`, args: { tool: "echo", args: { text: "child" } } },
    });
    show(label, child);
  }
}

/** A finding beside the question: hooks and a server that the user configured under a long name. */
async function userServer(): Promise<void> {
  for (const key of ["short", "a-server-that-the-user-gave-a-name-that-is-longer-than-usual"]) {
    console.log(`Q6d: ${key} in the user's mcp-adapter.json, with no direct tools`);
    const first: Step[] = [echo(key), { text: "end" }];
    const box = newBox("q6d", {
      plan: NONE,
      steps: first,
      config: { mcpServers: { [key]: { command: node, args: [STUB, "s"] } } },
    });
    const pi = startRpc(box);
    await pi.prompt("go");
    const { tools } = lines(box, "model").at(-1)!;
    const { name: tool } = tools.find(({ name }: Rec) => name.startsWith("mcp__"));
    setSteps(box, [...first, { tool, args: { tool: "echo", args: { text: "hi" } } }]);
    const before = lines(box, "observer").length;
    await pi.prompt("go");
    await pi.stop();
    for (const { event, toolName, input } of lines(box, "observer").slice(before))
      if (event === "tool_call")
        show(`${toolName} ${JSON.stringify(input)}`, {
          "hooks leave it out as a call of the proxy": isMcpProxyCall({ toolName, input }),
        });
  }
}

const parts: Record<string, () => Promise<void>> = {
  names,
  children,
  childWithoutCache,
  userServer,
};
for (const part of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts))
  await parts[part]!();
