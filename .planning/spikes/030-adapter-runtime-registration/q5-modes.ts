// Question 5: is a server that is registered at `session_start` usable in the
// very first turn of each mode? Each box runs twice: without the adapter's
// metadata cache, and with the cache that the first run left.
import { setTimeout as sleep } from "node:timers/promises";

import {
  adapter,
  lines,
  MODEL,
  newBox,
  OBSERVER,
  oneShot,
  PROBE,
  show,
  startRpc,
  startTerminal,
  STUB,
  toolTexts,
  USUAL,
} from "./pi.ts";
import { echo, node, slow } from "./servers.ts";

import type { Plan } from "./probe-extension.ts";
import type { Box, Rec } from "./pi.ts";

const END = "END-OF-TURN";

/** The first prompt of a new Pi process, sent as early as the mode allows. */
const modes: Record<string, (box: Box) => Promise<unknown>> = {
  print: (box) => oneShot(box, "print", "go"),
  json: (box) => oneShot(box, "json", "go"),
  async rpc(box) {
    const pi = startRpc(box);
    await pi.prompt("go");
    await pi.stop();
  },
  async terminal(box) {
    const pi = startTerminal(box, { args: ["go"] });
    await pi.waitFor(new RegExp(END));
    await pi.stop();
  },
};

const s = { command: node, args: [STUB, "s"], env: { TOKEN: "@SECRET@" } };
const steps = [echo("s"), { text: END }, echo("s"), { text: END }];

/** Runs one Pi process, and prints what its first model call was told and got. */
async function firstTurn(
  label: string,
  box: Box,
  run: (box: Box) => Promise<unknown>,
): Promise<void> {
  const before = lines(box, "model").length;
  await run(box);
  const [first, second] = lines(box, "model").slice(before);
  const proxy = first!.tools.find(({ name }: Rec) => name === "mcp");
  const result = second!.messages.findLast(({ role }: Rec) => role === "toolResult");
  show(label, {
    tools: first!.tools.map(({ name }: Rec) => name).join(" "),
    servers: proxy?.description.match(/Servers?: ([^\n]*)/)?.[1] ?? "not named",
    call: result.content[0].text,
  });
}

console.log("Q5a: the first turn in each mode");
for (const [mode, run] of Object.entries(modes)) {
  const box = newBox(`q5a-${mode}`, { plan: { when: "session_start", servers: { s } }, steps });
  await firstTurn(`${mode}, no cache`, box, run);
  await firstTurn(`${mode}, with the cache`, box, run);
  const stub = lines(box, "stub");
  const count = (event: string) => stub.filter((line) => line.event === event).length;
  show("server starts and stops in both runs", [count("start"), count("exit")]);
}

console.log("Q5b: what the first model call is told, with the cache");
const none: Plan = { when: "command", servers: {} };
const memory: Plan = { when: "session_start", servers: { s } };
const woken: Plan = { ...memory, wake: "none" };
const wokenLater: Plan = { ...woken, when: "resources_discover" };
const adapterLast = [MODEL, PROBE, OBSERVER, adapter.entry];
const cases: [string, Plan, Rec, string[]][] = [
  ["s in mcp-adapter.json", none, { s }, USUAL],
  ["s in memory", memory, {}, USUAL],
  ["s in memory, and the adapter woken at session_start", woken, {}, USUAL],
  ["the same, but the adapter loads last", woken, {}, adapterLast],
  ["s in memory, and the adapter woken at resources_discover", wokenLater, {}, USUAL],
  ["the same, but the adapter loads last", wokenLater, {}, adapterLast],
];
for (const [label, plan, mcpServers, extensions] of cases) {
  const box = newBox("q5b", { plan, steps, config: { mcpServers } });
  const run = async () => {
    const pi = startRpc(box, { extensions });
    await pi.prompt("go");
    await pi.stop();
  };
  await run();
  await firstTurn(label, box, run);
  if (plan.wake)
    show(
      "the wake-up call's answer",
      lines(box, "probe").findLast(({ event }) => event === "call")!.text,
    );
}

console.log("Q5c: no cache; a wake call of s itself; does the first turn have mcp__s?");
const other = { command: node, args: [STUB, "other"], directTools: true };
const primed: Plan = { ...wokenLater, wake: "s" };
const patient: Plan = { ...primed, wait: true, servers: { s: slow(s) } };
const print = (extensions: string[]) => (box: Box) => oneShot(box, "print", "go", { extensions });
const RUNS = 6;
for (const [label, plan, run] of [
  ["our handler does not wait for the call; print mode", primed, print(USUAL)],
  [
    "the same in RPC mode, with a prompt 3 s after the start",
    primed,
    async (box) => {
      const pi = startRpc(box);
      await sleep(3000);
      await pi.prompt("go");
      await pi.stop();
    },
  ],
  ["our handler waits, and s starts in 3 s; print mode", patient, print(USUAL)],
  ["the same, but the adapter loads last", patient, print(adapterLast)],
] as [string, Plan, (box: Box) => Promise<unknown>][]) {
  const found = await Promise.all(
    Array.from({ length: RUNS }, async () => {
      const box = newBox("q5c", { plan, steps, config: { mcpServers: { other } } });
      await run(box);
      return lines(box, "model")[0]!.tools.some(({ name }: Rec) => name === "mcp__s");
    }),
  );
  show(label, `yes in ${found.filter(Boolean).length} of ${RUNS} runs`);
}

console.log("Q5d: what the model finds before it calls the server");
const finds = [
  { tool: "mcp", args: { search: "echo" } },
  { tool: "mcp", args: { server: "s" } },
  { tool: "mcp", args: { connect: "s" } },
  { tool: "mcp", args: { search: "echo" } },
  { text: END },
];
for (const [label, plan, mcpServers] of [
  ["s in mcp-adapter.json", none, { s }],
  ["s in memory", memory, {}],
  ["s in memory, after a call of a missing tool of s", primed, {}],
] as [string, Plan, Rec][]) {
  const box = newBox("q5d", { plan, steps: [...finds, ...finds], config: { mcpServers } });
  for (const cache of ["no cache", "with the cache"]) {
    const answered = () => lines(box, "probe").filter(({ event }) => event === "call");
    const before = answered().length;
    const pi = startRpc(box);
    while (plan.wake && answered().length === before) await sleep(100);
    const texts = toolTexts(await pi.prompt("go")).map(({ text }) =>
      text.replaceAll(/\s+/g, " ").slice(0, 130),
    );
    await pi.stop();
    show(`${label}, ${cache}`, texts);
    if (plan.wake) show("the call of the missing tool", answered().at(-1)!.text);
  }
}
