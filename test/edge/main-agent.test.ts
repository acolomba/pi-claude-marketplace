import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { registerMainAgent } from "../../extensions/pi-claude-marketplace/edge/main-agent.ts";
import { createOwnModelSwitches } from "../../extensions/pi-claude-marketplace/shared/own-model-switch.ts";
import { piModel } from "../platform/pi-model-seed.ts";

import type { AgentModelNotice } from "../../extensions/pi-claude-marketplace/edge/agent-model.ts";
import type { MainAgent } from "../../extensions/pi-claude-marketplace/orchestrators/main-agent.ts";
import type {
  BeforeAgentStartEvent,
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
  ToolCallEventResult,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function session(agent: MainAgent | undefined, fail = false) {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "Pi" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const start = It.willCapture<(event: BeforeAgentStartEvent) => void>("before start");
  const check =
    It.willCapture<(event: ToolCallEvent) => ToolCallEventResult | undefined>("tool check");
  const switches = createOwnModelSwitches();
  const problems: Parameters<AgentModelNotice["warn"]>[1][] = [];
  when(() => {
    pi.registerFlag("agent", {
      type: "string",
      description: "Run the session as an installed plugin agent.",
    });
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("before_agent_start", start);
  })
    .thenReturn()
    .times(1);
  when(() => {
    pi.on("tool_call", check);
  })
    .thenReturn()
    .times(1);
  when(() => pi.getFlag("agent"))
    .thenReturn("demo:plain")
    .times(1);
  when(() => ctx.cwd)
    .thenReturn("/project")
    .times(1);
  const active = registerMainAgent(
    pi,
    switches,
    {
      warn: (_ctx, problem) => {
        problems.push(problem);
      },
      forget: () => undefined,
    },
    (cwd, project, flag) => {
      if (fail) {
        return Promise.reject(new Error("no agents"));
      }

      return Promise.resolve(
        cwd === "/project" && project && flag === "demo:plain" ? agent : undefined,
      );
    },
  );
  active.registerLimits();
  function run() {
    const event: BeforeAgentStartEvent = {
      type: "before_agent_start",
      messageType: "user",
      prompt: "go",
      systemPrompt: "",
      systemPromptOptions: {
        cwd: "/project",
        selectedTools: ["bash", "read"],
        hiddenTools: [],
        toolSnippets: {},
        toolGuidelines: {},
        promptGuidelines: [],
        appendSystemPrompt: "",
        sections: {},
        contextFiles: [],
        skills: [
          {
            name: "demo-guide",
            description: "Guide",
            baseDir: "/skills/demo-guide",
            filePath: "/skills/demo-guide/SKILL.md",
            disableModelInvocation: false,
            sourceInfo: {
              path: "/skills/demo-guide/SKILL.md",
              source: "extension",
              scope: "user",
              origin: "top-level",
            },
          },
        ],
      },
    };
    assert.ok(start.value);
    assert.ok(check.value);
    start.value(event);
    const { customPrompt, selectedTools } = event.systemPromptOptions;
    return [
      customPrompt,
      selectedTools,
      event.systemPromptOptions.skills.length,
      check.value({ type: "tool_call", toolName: "bash", toolCallId: "1", input: {} }),
    ];
  }

  return { pi, ctx, active, switches, problems, run };
}

function reviewer(model?: string): MainAgent {
  return {
    name: "demo:plain",
    prompt: "Review.",
    model,
    limits: [],
    allows: (tool) => tool === "read",
    check: () => ({ block: true, reason: "No bash." }),
  };
}

test("keeps the session prompt when the body is empty and still checks tool calls", async () => {
  // arrange
  const { pi, ctx, active, run } = session({ ...reviewer(), prompt: "", limits: ["Skill"] });
  assert.deepStrictEqual(active.limits(), []);

  // act
  const before = run();
  await active.load(ctx, true);
  const after = run();

  // assert
  assert.deepStrictEqual(active.limits(), ["Skill"]);
  assert.deepStrictEqual(before, [undefined, ["bash", "read"], 1, undefined]);
  assert.deepStrictEqual(after, [undefined, ["read"], 0, { block: true, reason: "No bash." }]);
  verify(pi);
  verify(ctx);
});

for (const fail of [false, true]) {
  test(`the session keeps its tools when the agent is ${fail ? "unreadable" : "absent"}`, async () => {
    // arrange
    const { pi, ctx, active, run } = session(undefined, fail);

    // act
    await active.load(ctx, true);
    const prompt = run();

    // assert
    assert.deepStrictEqual(prompt, [undefined, ["bash", "read"], 1, undefined]);
    verify(pi);
    verify(ctx);
  });
}

for (const { written, accepted, reason } of [
  { written: "inherit", accepted: undefined, reason: undefined },
  { written: "missing", accepted: undefined, reason: "unknown" },
  { written: "haiku", accepted: false, reason: "no-key" },
  { written: "haiku", accepted: true, reason: undefined },
]) {
  test(`the agent with model ${written} reports ${reason ?? "no fallback"}`, async () => {
    // arrange
    const { pi, ctx, active, switches, problems, run } = session(reviewer(written));
    const registry = mock<ExtensionContext["modelRegistry"]>({ exactParams: true, name: "models" });
    const haiku = { ...piModel(true), id: "claude-haiku-5-5" };
    when(() => ctx.model)
      .thenReturn(piModel(true))
      .times(1);
    when(() => ctx.modelRegistry)
      .thenReturn(registry)
      .times(2);
    when(() => registry.getAll())
      .thenReturn([haiku])
      .times(1);
    when(() => registry.getAvailable())
      .thenReturn([haiku])
      .times(1);
    if (accepted !== undefined) {
      when(() => pi.setModel(haiku))
        .thenResolve(accepted)
        .times(1);
    }

    // act
    await active.load(ctx, true);
    const prompt = run();

    // assert
    assert.deepStrictEqual(prompt, ["Review.", ["read"], 1, { block: true, reason: "No bash." }]);
    assert.strictEqual(switches.isOwn(haiku), false);
    assert.deepStrictEqual(
      problems,
      reason === undefined ? [] : [{ agent: "demo:plain", written, reason }],
    );
    verify(registry);
    verify(pi);
    verify(ctx);
  });
}
