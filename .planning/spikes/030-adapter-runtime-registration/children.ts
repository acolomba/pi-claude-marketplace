// Starts one child of pi-subagents and tells what it could do.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import {
  adapter,
  files,
  filesWith,
  lines,
  MODEL,
  newBox,
  OBSERVER,
  PROBE,
  startRpc,
  subagents,
  toolTexts,
} from "./pi.ts";
import { SECRET } from "./probe-extension.ts";

import type { Step } from "./model-extension.ts";
import type { Box, Rec } from "./pi.ts";
import type { Plan } from "./probe-extension.ts";

/** The state of the box's background run, from pi-subagents' own record. */
function backgroundState(box: Box): Rec | undefined {
  const record = files(box).find((file) => file.endsWith("/status.json"));
  return record && JSON.parse(readFileSync(path.join(box.dir, record), "utf8"));
}

export async function launchChild(setup: {
  plan: Plan;
  config: Rec;
  /** The `tools` line of the agent file; none when undefined. */
  tools: string | undefined;
  async: boolean;
  /** The main session's call, which fills the adapter's cache first; none when undefined. */
  before: Step | undefined;
  /** The child's one call. */
  step: Step;
}): Promise<Rec> {
  const launch = {
    agent: "one",
    task: `[child] ${JSON.stringify(setup.step)}`,
    async: setup.async,
  };
  const box = newBox("child", {
    plan: setup.plan,
    steps: [
      ...(setup.before ? [setup.before] : []),
      { text: "end" },
      { tool: "subagent", args: launch },
      { text: "end" },
    ],
    config: setup.config,
    // A background child loads the user's extensions from here.
    settings: { extensions: [MODEL, adapter.entry, PROBE, OBSERVER] },
  });
  const grant = setup.tools === undefined ? "" : `tools: ${setup.tools}\n`;
  mkdirSync(path.join(box.agentDir, "agents"));
  writeFileSync(
    path.join(box.agentDir, "agents", "one.md"),
    `---\nname: one\ndescription: Calls one tool.\n${grant}---\nDo the task.\n`,
  );

  const pi = startRpc(box, { extensions: [subagents.entry] });
  await pi.prompt("go");
  const [answer] = toolTexts(await pi.prompt("go"));
  const started = answer!.text.includes("Detached.");
  const running = () => !["complete", "failed"].includes(backgroundState(box)?.state);
  for (let wait = 0; started && running() && wait < 200; wait++) await sleep(200);
  await pi.stop();

  const [first, second] = lines(box, "model").filter((line) => line.child);
  if (first === undefined) {
    const why = started ? backgroundState(box)?.steps[0].error : answer!.text;
    return {
      "no child": why.replaceAll("\n", " ").slice(0, 330),
      "files with the secret": filesWith(box, SECRET),
    };
  }

  const names: string[] = first.tools.map(({ name }: Rec) => name);
  const result = second?.messages.findLast(({ role }: Rec) => role === "toolResult");
  return {
    "MCP tools": names.filter((name) => name.startsWith("mcp")).join(" ") || "none",
    "its call": result?.content[0].text,
    "own process": first.pid !== pi.pid,
    registrations: lines(box, "probe").filter(({ event }) => event === "register").length,
    "server starts": lines(box, "stub").filter(({ event }) => event === "start").length,
    "files with the secret": filesWith(box, SECRET),
  };
}
