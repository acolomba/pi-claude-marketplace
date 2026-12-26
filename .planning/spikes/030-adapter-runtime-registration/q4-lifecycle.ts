// Question 4: how long does a registration live, how does it end, and what
// happens when a name is taken or the adapter is not there?
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import {
  adapter,
  lines,
  MODEL,
  newBox,
  OBSERVER,
  PROBE,
  show,
  startRpc,
  story,
  STUB,
  toolTexts,
} from "./pi.ts";
import { echo, node } from "./servers.ts";

import type { Plan } from "./probe-extension.ts";
import type { Box, Rec, Rpc } from "./pi.ts";

/** A stdio server with the secret in `env`, which answers under `tag`. */
const server = (tag: string): Rec => ({
  command: node,
  args: [STUB, tag],
  env: { TOKEN: "@SECRET@" },
});

/** What the model gets when it calls `echo` of server `s`. */
async function turn(pi: Rpc): Promise<string> {
  return toolTexts(await pi.prompt("go"))[0]!.text;
}

/** Prints what happened since the last call, one line per step. */
function teller(box: Box): (label: string) => void {
  let told = 0;
  return (label) => {
    const all = story(box);
    show(label, all.slice(told).join(" > "));
    told = all.length;
  };
}

async function sessions(label: string, plan: Plan): Promise<void> {
  console.log(`Q4a: ${label}`);
  const box = newBox("q4a", {
    plan,
    steps: Array.from({ length: 5 }, () => [echo("s"), { text: "end" }]).flat(),
  });
  const pi = startRpc(box);
  const tell = teller(box);
  if (plan.when === "command") await pi.prompt("/spike register s");
  show("the model calls s", await turn(pi));
  tell("start");
  const { response } = await pi.request({ type: "get_state" });
  const { response: forks } = await pi.request({ type: "get_fork_messages" });
  const changes: [string, () => Promise<unknown>][] = [
    ["reload", () => pi.prompt("/spike reload")],
    ["new", () => pi.request({ type: "new_session" })],
    [
      "resume",
      () => pi.request({ type: "switch_session", sessionPath: response.data.sessionFile }),
    ],
    ["fork", () => pi.request({ type: "fork", entryId: forks.data.messages[0].entryId })],
  ];
  for (const [name, change] of changes) {
    await change();
    show(`the model calls s after ${name}`, await turn(pi));
    tell(name);
  }
  await pi.stop();
  tell("quit");
}

async function endAndReplace(): Promise<void> {
  console.log("Q4b: dispose, and a new value");
  const box = newBox("q4b", {
    plan: { when: "command", servers: { s: server("s") } },
    steps: [
      echo("s"),
      { text: "end" },
      echo("s"),
      { tool: "mcp", args: {} },
      { tool: "mcp__s", args: { tool: "echo", args: "{}" } },
      { tool: "mcp__s__echo", args: {} },
      { text: "end" },
      echo("s"),
      { text: "end" },
    ],
  });
  const pi = startRpc(box);
  const tools = async () => {
    await pi.prompt("/spike tools");
    const { tools: all } = lines(box, "probe").findLast(({ event }) => event === "tools")!;
    return all
      .filter(({ name }: Rec) => name.startsWith("mcp"))
      .map(({ name, exposure, active }: Rec) => `${name} (${exposure}, active: ${active})`);
  };
  await pi.prompt("/spike register s");
  show("the model calls s", await turn(pi));
  show("MCP tools in Pi", await tools());
  await pi.prompt("/spike dispose");
  show("MCP tools in Pi after dispose", await tools());
  const texts = toolTexts(await pi.prompt("go")).map(({ text }) => text);
  show("the model calls s after dispose", texts[0]);
  show("the model lists the servers after dispose", texts[1]);
  show("the model calls the tool mcp__s after dispose", texts[2]);
  show("the model calls the tool mcp__s__echo after dispose", texts[3]);
  show(
    "the model's tools",
    lines(box, "model").map(({ tools: offered }) => offered.map(({ name }: Rec) => name).join(" ")),
  );
  await pi.prompt("/spike replace s OTHER-DUMMY-031");
  show("the model calls s after a new registration", await turn(pi));
  await pi.stop();
  show("story", story(box).join(" > "));
}

async function takenNames(): Promise<void> {
  console.log("Q4c: a name that is taken");
  const configured = (tag: string) => ({
    command: node,
    args: [STUB, tag],
    env: { TOKEN: "none" },
  });
  const servers = {
    "in-user-file": server("memory"),
    "in-project-file": server("memory"),
    s: server("memory"),
  };
  for (const trusted of [false, true]) {
    const box = newBox("q4c", {
      plan: { when: "session_start", servers },
      steps: [echo("in-user-file"), echo("in-project-file"), echo("s"), { text: "end" }],
      config: { mcpServers: { "in-user-file": configured("user file") } },
      projectConfig: { mcpServers: { "in-project-file": configured("project file") } },
      trusted,
    });
    const pi = startRpc(box);
    const texts = toolTexts(await pi.prompt("go")).map(({ text }) => text);
    await pi.prompt("/spike register s");
    await pi.stop();
    show(`the project is trusted: ${trusted}`, "");
    show("  story", story(box).join(" > "));
    show("  the model calls all three", texts);
    show(
      "  stderr",
      pi
        .stderr()
        .split("\n")
        .filter((line) => line.includes("collides")),
    );
  }
}

async function disabledByUser(): Promise<void> {
  console.log("Q4d: the user turns the server off with the adapter's own command");
  const box = newBox("q4d", {
    plan: { when: "session_start", servers: { s: server("s") } },
    steps: Array.from({ length: 3 }, () => [echo("s"), { text: "end" }]).flat(),
    trusted: true,
  });
  const pi = startRpc(box);
  const said = (await pi.prompt("/mcp-adapter disable s"))
    .filter(({ method }) => method === "notify")
    .map(({ message }) => message);
  show("/mcp-adapter disable s", said);
  show("the model calls s", await turn(pi));
  await pi.request({ type: "new_session" });
  show("the model calls s in a new session", await turn(pi));
  const file = path.join(box.project, ".pi", "mcp-adapter.json");
  const config = () => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : "no file");
  show(".pi/mcp-adapter.json", config());
  await pi.prompt("/mcp-adapter enable s");
  show(".pi/mcp-adapter.json after /mcp-adapter enable s", config());
  await pi.request({ type: "new_session" });
  show("the model calls s in the next session", await turn(pi));
  await pi.stop();
  show("story", story(box).join(" > "));
}

async function order(): Promise<void> {
  console.log("Q4e: load order and moment");
  const orders: [string, string[]][] = [
    ["adapter first", [MODEL, adapter.entry, PROBE, OBSERVER]],
    ["adapter last", [MODEL, PROBE, OBSERVER, adapter.entry]],
    ["no adapter", [MODEL, PROBE, OBSERVER]],
  ];
  for (const [name, extensions] of orders) {
    for (const when of ["factory", "session_start", "resources_discover"] as const) {
      const box = newBox("q4e", {
        plan: { when, servers: { s: server("s") } },
        steps: [echo("s"), { text: "end" }],
      });
      const pi = startRpc(box, { extensions });
      const text = await turn(pi);
      await pi.stop();
      const { result } = lines(box, "probe").find(({ event }) => event === "register")!;
      show(`${name}, at ${when}`, `register: ${result}; the model's first call: ${text}`);
    }
  }
}

const parts: Record<string, () => Promise<void>> = {
  sessions: async () => {
    const servers = { s: server("s") };
    await sessions("registered at every session_start", { when: "session_start", servers });
    await sessions("the same, disposed at session_shutdown", {
      when: "session_start",
      dispose: true,
      servers,
    });
    await sessions("registered once, in the first session only", { when: "command", servers });
  },
  endAndReplace,
  takenNames,
  disabledByUser,
  order,
};
for (const part of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts))
  await parts[part]!();
