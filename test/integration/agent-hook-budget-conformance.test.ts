// test/integration/agent-hook-budget-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-subagents' own foreground executor.
// No public step shows which of a child's tool calls the budget guard saw, and
// every installed hook sends the same limit. Each case gives the executor a
// limit of two calls and reads both counters (D-RG13-02).

import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import {
  createFauxCore,
  fauxAssistantMessage,
  fauxText,
  fauxToolCall,
} from "@earendil-works/pi-ai/providers/faux";

import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";
import { restoreEnvironmentAfter } from "../platform/process-environment.ts";

import { importPeerModule } from "./optional-peer.ts";
import { findPiSubagentsPackage } from "./pi-subagents-peer.ts";

interface Child {
  readonly messages: readonly {
    readonly role: string;
    readonly isError?: boolean;
    readonly content: readonly { readonly text?: string }[];
  }[];
}

interface Update {
  readonly details: { readonly progress: readonly { readonly toolCount: number }[] };
}

interface Executor {
  readonly runSync: (
    cwd: string,
    agents: readonly object[],
    name: string,
    task: string,
    options: object,
  ) => Promise<Child>;
}

interface StructuredOutput {
  readonly createStructuredOutputRuntime: (schema: object, directory: string) => object;
}

interface Adapter {
  readonly toSubagentDelegationResponse: (
    request: object,
    outcome: { readonly details: { readonly results: readonly Child[] } },
    aborted: boolean,
  ) => {
    readonly status: string;
    readonly result?: unknown;
    readonly usage?: { readonly toolCalls: number };
  };
}

type Call = readonly [tool: string, input: Parameters<typeof fauxToolCall>[1]];

const JUDGE = {
  name: "judge",
  description: "Check one hook condition",
  source: "runtime",
  filePath: "",
  systemPrompt: "Inspect",
  systemPromptMode: "replace",
  inheritProjectContext: false,
  inheritGlobalContext: false,
  inheritSkills: false,
  allowNestedSubagents: false,
  tools: ["read"],
};
const SCHEMA = { type: "object", required: ["ok"], properties: { ok: { type: "boolean" } } };
const VERDICT: Call = ["structured_output", { value: { ok: false } }];

/** Runs one real child that makes `calls` in turn, and returns what both counters saw. */
async function runChild(t: TestContext, calls: readonly Call[]) {
  const { cwd, root } = await createHermeticEnvironment(t, "agent-budget-");
  restoreEnvironmentAfter(t, ["PI_OFFLINE"]);
  process.env.PI_OFFLINE = "1";
  await writeFile(path.join(cwd, "proof.txt"), "evidence");
  const peer = await findPiSubagentsPackage();
  const [{ runSync }, { createStructuredOutputRuntime }, { toSubagentDelegationResponse }] =
    await Promise.all([
      importPeerModule<Executor>(peer, "src", "runs", "foreground", "execution.js"),
      importPeerModule<StructuredOutput>(peer, "src", "runs", "shared", "structured-output.js"),
      importPeerModule<Adapter>(peer, "src", "slash", "delegation-adapters.js"),
    ]);
  const faux = createFauxCore({ models: [{ id: "local" }] });
  faux.setResponses([
    ...calls.map(([tool, input]) =>
      fauxAssistantMessage([fauxToolCall(tool, input)], { stopReason: "toolUse" }),
    ),
    fauxAssistantMessage([fauxText("Finished.")]),
  ]);
  let observed = 0;
  const child = await runSync(cwd, [JUDGE], "judge", "Inspect proof.txt", {
    runId: "run-1",
    cwd,
    modelOverride: `${faux.provider}/local`,
    toolBudget: { hard: 2, block: "*" },
    structuredOutput: createStructuredOutputRuntime(SCHEMA, root),
    parentProviderRegistry: {
      getRegisteredProviderIds: () => [faux.provider],
      getRegisteredNativeProvider: () => undefined,
      getRegisteredProviderConfig: () => ({
        baseUrl: "http://localhost:0",
        apiKey: "scripted-model",
        api: faux.api,
        streamSimple: faux.streamSimple,
        models: faux.models,
      }),
    },
    onUpdate: ({ details }: Update) => {
      observed = Math.max(observed, ...details.progress.map(({ toolCount }) => toolCount));
    },
  });
  const { status, result, usage } = toSubagentDelegationResponse(
    { result: { kind: "structured" } },
    { details: { results: [child] } },
    false,
  );
  return {
    answers: child.messages.flatMap(({ role, isError, content }) =>
      role === "toolResult" ? [[isError, content[0]?.text?.split("\n", 1)[0]]] : [],
    ),
    observed,
    terminal: { status, result, toolCalls: usage?.toolCalls },
  };
}

test("a corrected verdict passes the guard after more malformed calls than its limit", async (t) => {
  // arrange
  const malformed: Call = ["structured_output", { ok: true }];

  // act
  const run = await runChild(t, [malformed, malformed, malformed, VERDICT]);

  // assert
  const refusal = [true, 'Validation failed for tool "structured_output":'];
  assert.deepStrictEqual(run, {
    answers: [refusal, refusal, refusal, [false, "Structured output captured."]],
    observed: 4,
    terminal: {
      status: "completed",
      result: { kind: "structured", value: { ok: false } },
      toolCalls: 4,
    },
  });
});

test("the guard blocks a verdict after two inspections spend its limit", async (t) => {
  // arrange
  const inspection: Call = ["read", { path: "proof.txt" }];

  // act
  const run = await runChild(t, [inspection, inspection, VERDICT]);

  // assert
  assert.deepStrictEqual(run, {
    answers: [
      [false, "evidence"],
      [false, "evidence"],
      [
        true,
        "Tool budget hard limit reached after 3 tool calls (hard 2). The 'structured_output' tool is blocked so you can finalize from the context you already have.",
      ],
    ],
    observed: 3,
    terminal: { status: "structured_output_failed", result: undefined, toolCalls: 3 },
  });
});
