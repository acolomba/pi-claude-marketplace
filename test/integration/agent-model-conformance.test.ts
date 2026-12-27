// test/integration/agent-model-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-subagents and Pi's virtual models.
// The extension registers one virtual model for each Claude name that an agent
// can hold, in the main Pi and in each child, and the model that a child asks
// for is chosen when it sends its first request (D-CPL4-09). Only the
// installed pi-subagents shows whether a child finds such a model, so these
// cases start real children and compare the model of every request that each
// child sent to a scripted provider.

import assert from "node:assert/strict";
import test from "node:test";

import { getBuiltinProviders } from "@earendil-works/pi-ai/providers/all";

import { AGENT_MODEL_PROVIDER } from "../../extensions/pi-claude-marketplace/domain/agent-model.ts";
import {
  FIXTURE_TIMEOUT_MS,
  runRealSubagentChild,
} from "../../features/lib/real-subagent-child.ts";

import type {
  RealChildAgent,
  RealChildObservation,
} from "../../features/lib/real-subagent-child.ts";

const PLUGIN = "demo";

/** An agent whose child runs in the foreground and makes one tool call. */
function foregroundAgent(name: string, installedModel: string): RealChildAgent {
  return {
    name,
    installedModel,
    frontmatter: [["tools", "Bash"]],
    body: "Run the tools the task names.",
    calls: [{ tool: "bash", arguments: { command: "echo from-child" } }],
  };
}

/** The model of each request that the child of `agent` sent, in order. */
function modelsAsked(run: RealChildObservation, agent: string): readonly (string | undefined)[] {
  return run.requests
    .filter(({ marker }) => marker === `[pg3-task-${PLUGIN}:${agent}]`)
    .map(({ model }) => model);
}

test("D-CPL4-09: Pi's own catalog has no provider with the id of the agent models", () => {
  // act
  const providers: readonly string[] = getBuiltinProviders();

  // assert
  assert.ok(!providers.includes(AGENT_MODEL_PROVIDER));
});

test(
  "D-CPL4-09: a child in the foreground runs on the model that its agent's name selects",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const run = await runRealSubagentChild({
      mcpProfile: "builtin",
      piPath: process.env.PATH ?? "",
      asyncByDefault: false,
      models: ["claude-opus-4-8", "claude-opus-5-5"],
      agents: [
        foregroundAgent("newest", "claude-plugins/opus"),
        foregroundAgent("missing", "claude-plugins/fable"),
      ],
    });

    // assert
    assert.deepStrictEqual(
      { opus: modelsAsked(run, "newest"), fable: modelsAsked(run, "missing") },
      { opus: ["claude-opus-5-5", "claude-opus-5-5"], fable: ["scripted", "scripted"] },
    );
  },
);

test(
  "D-CPL4-03: a child of the family of its session's model runs on the session's model",
  { timeout: FIXTURE_TIMEOUT_MS },
  async () => {
    // act
    const run = await runRealSubagentChild({
      mcpProfile: "builtin",
      piPath: process.env.PATH ?? "",
      asyncByDefault: false,
      models: ["claude-opus-4-8", "claude-opus-5-5"],
      mainModel: "claude-opus-4-8",
      agents: [foregroundAgent("follower", "claude-plugins/opus")],
    });

    // assert
    assert.deepStrictEqual(modelsAsked(run, "follower"), ["claude-opus-4-8", "claude-opus-4-8"]);
  },
);
