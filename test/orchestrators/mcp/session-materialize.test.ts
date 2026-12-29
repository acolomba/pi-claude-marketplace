import assert from "node:assert/strict";
import test from "node:test";

import { mock, verify } from "strong-mock";

import { createMcpSessionMaterializer } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/session-materialize.ts";
import { expectSoftDepProbes } from "../../edge/notification-boundary.ts";

import type { AgentGrantsStepInput } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts";
import type { BuiltinRegistrationStepInput } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts";
import type { RuntimeServerInput } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

type McpSessionSteps = Parameters<typeof createMcpSessionMaterializer>[0];

type StepName = "builtin registration" | "registration in memory" | "agent grants";

interface StepCall {
  readonly step: StepName;
  readonly input: BuiltinRegistrationStepInput | RuntimeServerInput | AgentGrantsStepInput;
}

/** How a recording step ends after it records its call. */
type StepEnding = "resolve" | "throw" | "reject";

function endStep(step: StepName, ending: StepEnding): Promise<void> {
  if (ending === "throw") {
    throw new Error(`${step} threw`);
  }

  return ending === "reject" ? Promise.reject(new Error(`${step} rejected`)) : Promise.resolve();
}

/** The three session steps, each recording its call into one shared log before it ends as told. */
function recordingSteps(
  calls: StepCall[],
  endings: {
    readonly registration?: StepEnding;
    readonly memory?: StepEnding;
    readonly grants?: StepEnding;
  } = {},
): McpSessionSteps {
  return {
    builtinRegistrationStep: (input) => {
      calls.push({ step: "builtin registration", input });
      return endStep("builtin registration", endings.registration ?? "resolve");
    },
    runtimeRegistrationStep: (input) => {
      calls.push({ step: "registration in memory", input });
      return endStep("registration in memory", endings.memory ?? "resolve");
    },
    agentGrantsStep: (input) => {
      calls.push({ step: "agent grants", input });
      return endStep("agent grants", endings.grants ?? "resolve");
    },
  };
}

/** A Pi that allows exactly one soft-dependency snapshot and nothing else. */
function piAllowingOneSnapshot(): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  expectSoftDepProbes(pi, 1);
  return pi;
}

test("D-MB-10: opens one load run and hands it to the three steps in their order", async () => {
  // arrange
  const pi = piAllowingOneSnapshot();
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
  const calls: StepCall[] = [];
  const materialize = createMcpSessionMaterializer(recordingSteps(calls));

  // act
  await materialize(pi, ctx);

  // assert
  const snapshot = calls[0]?.input.snapshot;
  assert.deepStrictEqual(calls, [
    { step: "builtin registration", input: { pi, ctx, snapshot } },
    { step: "registration in memory", input: { pi, ctx, snapshot } },
    { step: "agent grants", input: { pi, ctx, snapshot } },
  ]);
  assert.ok(snapshot !== undefined);
  const { softDeps: _softDeps, ...run } = snapshot;
  assert.deepStrictEqual(run, { origin: { kind: "load" }, entrySink: pi });
  verify(pi);
  verify(ctx);
});

for (const failing of ["registration", "memory", "grants"] as const) {
  for (const ending of ["throw", "reject"] as const) {
    test(`NFR-2: a ${failing} step that fails by ${ending} lets the other steps run, and the materializer resolves`, async () => {
      // arrange
      const pi = piAllowingOneSnapshot();
      const ctx = mock<ExtensionContext>({ exactParams: true, name: "extension context" });
      const calls: StepCall[] = [];
      const materialize = createMcpSessionMaterializer(
        recordingSteps(calls, { [failing]: ending }),
      );

      // act
      await materialize(pi, ctx);

      // assert
      assert.deepStrictEqual(
        calls.map((call) => call.step),
        ["builtin registration", "registration in memory", "agent grants"],
      );
      verify(pi);
      verify(ctx);
    });
  }
}
