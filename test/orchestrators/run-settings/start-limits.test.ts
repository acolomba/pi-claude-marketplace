import assert from "node:assert/strict";
import { homedir } from "node:os";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  agentEntries,
  judgeAgentCall,
  judgeSkillCall,
  judgeWorkflowCall,
  requestedAgent,
} from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { toolInfo } from "../../platform/pi-inventory-seed.ts";
import { restoreEnvironmentAfter } from "../../platform/process-environment.ts";

import {
  AGENT_REFUSAL,
  commandsPi,
  failingPi,
  idleNames,
  limitsOf,
  namesOf,
  projectContext,
  provingView,
  quietContext,
  quietPi,
  quietView,
  readContext,
  REVIEW_COMMAND,
  RUNNER_CALL,
  SKILL_BLOCKED,
  skillCommand,
  STAGED_REVIEW,
  toolCall,
  workflowView,
} from "./tool-call-doubles.ts";

import type { ExtensionAPI } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

for (const rule of ["Agent", "Task", "Agent(*)", "Task(*)", "Agent()", "Agent("]) {
  test(`D-RG4-02: the limit ${rule} refuses a call of pi-subagents' subagent that starts one child`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf([rule]), RUNNER_CALL);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(view);
  });
}

test("D-RG4-02: an Agent limit refuses a subagent_launch call of pi-subagents", async () => {
  // arrange
  const view = provingView("subagent_launch", Promise.resolve("own"));

  // act
  const refusal = await judgeAgentCall(
    quietPi(),
    view,
    limitsOf(["Agent"]),
    toolCall("subagent_launch", {}),
  );

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG5-04: an Agent limit refuses a subagent tool whose source proves nothing", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("unknown"));

  // act
  const refusal = await judgeAgentCall(quietPi(), view, limitsOf(["Agent"]), RUNNER_CALL);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG4-01: an Agent limit passes a subagent tool from another source", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("foreign"));

  // act
  const refusal = await judgeAgentCall(quietPi(), view, limitsOf(["Agent"]), RUNNER_CALL);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

for (const { label, call, rules } of [
  {
    label: "a call of a pi-subagents tool that starts no child",
    call: toolCall("subagent_agents", {}),
    rules: ["Agent"],
  },
  { label: "a call of another tool", call: toolCall("read", { path: "a.md" }), rules: ["Agent"] },
  { label: "a subagent call under no Agent limit", call: RUNNER_CALL, rules: ["Write"] },
  {
    label: "a subagent call for another agent type",
    call: toolCall("subagent", { agent: "demo:reviewer", task: "Review." }),
    rules: ["Agent(demo:runner)"],
  },
]) {
  test(`D-RG4-02: an Agent limit passes ${label} and proves no source`, async () => {
    // arrange
    const view = quietView();

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf(rules), call);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

for (const rule of ["Agent(demo:runner)", "Task(demo:runner)"]) {
  test(`D-RG5-03: the limit ${rule} refuses that agent type with its rule`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));

    // act
    const refusal = await judgeAgentCall(
      quietPi(),
      view,
      limitsOf(["Agent(demo:reviewer)", rule]),
      RUNNER_CALL,
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Agent type 'demo:runner' has been denied by permission rule '${rule}' from command.`,
    });
    verify(view);
  });
}

test("D-RG5-03: an Agent type refusal shows each hidden character of the plugin's rule by its code point", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));

  // act
  const refusal = await judgeAgentCall(
    quietPi(),
    view,
    limitsOf(["Agent(demo:ru\u202Enner)"]),
    toolCall("subagent", { agent: "demo:ru\u202Enner", task: "Run the tests." }),
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: String.raw`Agent type 'demo:ru\u{202E}nner' has been denied by permission rule 'Agent(demo:ru\u{202E}nner)' from command.`,
  });
  verify(view);
});

for (const { toolName, agent } of [
  { toolName: "subagent", agent: " demo:runner " },
  { toolName: "subagent", agent: "pi-claude-marketplace-demo-runner" },
  { toolName: "subagent_launch", agent: "demo:runner\n" },
  { toolName: "subagent_launch", agent: "pi-claude-marketplace-demo-runner" },
]) {
  test(`D-RG5-03: the limit Agent(demo:runner) refuses a ${toolName} call for ${JSON.stringify(agent)}, which pi-subagents starts as that agent`, async () => {
    // arrange
    const view = provingView(toolName, Promise.resolve("own"));

    // act
    const refusal = await judgeAgentCall(
      quietPi(),
      view,
      limitsOf(["Agent(demo:runner)"]),
      toolCall(toolName, { agent, task: "Run the tests." }),
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason:
        "Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.",
    });
    verify(view);
  });
}

for (const [type, agent] of [
  ["demo:review:security", "pi-claude-marketplace-demo-review-security"],
  ["team:demo:runner", "team:demo:runner"],
  ["team:demo:runner", "pi-claude-marketplace-team:demo-runner"],
  ["team:demo:runner", "pi-claude-marketplace-team-demo-runner"],
  ["demo:b:c:d", "pi-claude-marketplace-demo-b:c-d"],
] as const) {
  test(`D-RG5-03: Agent(${type}) refuses ${agent}`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));

    // act
    const refusal = await judgeAgentCall(
      quietPi(),
      view,
      limitsOf([`Agent(${type})`]),
      toolCall("subagent", { agent, task: "Check." }),
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Agent type '${type}' has been denied by permission rule 'Agent(${type})' from command.`,
    });
    verify(view);
  });
}

for (const { rule, agent } of [
  { rule: "Agent(demo:my-agent)", agent: "pi-claude-marketplace-demo-my:agent" },
  { rule: "Agent(demo.x:runner)", agent: "pi-claude-marketplace-demoax-runner" },
  { rule: "Agent(demo:runner)", agent: "Demo:Runner" },
  { rule: "Agent(demo:runner)", agent: "pi-claude-marketplace-demo-other" },
  { rule: "Agent(demo:runner)", agent: 7 },
  { rule: "Agent(runner)", agent: "pi-claude-marketplace-runner" },
  { rule: "Agent(demo:../x)", agent: "pi-claude-marketplace-demo-../x" },
  { rule: "Agent(:runner)", agent: "pi-claude-marketplace--runner" },
]) {
  test(`D-RG5-03: the limit ${rule} passes a subagent call for ${JSON.stringify(agent)}, which pi-subagents does not start as that agent`, async () => {
    // arrange
    const view = quietView();

    // act
    const refusal = await judgeAgentCall(
      quietPi(),
      view,
      limitsOf([rule]),
      toolCall("subagent", { agent, task: "Run the tests." }),
    );

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

/** A Pi whose tool list the judge reads `times` times, listing `names`. */
function listingPiTimes(times: number, ...names: string[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenReturn(names.map((name) => toolInfo(name)))
    .times(times);
  return pi;
}

const TASKS_CALL = toolCall("subagent", {
  tasks: [
    { agent: "demo:reviewer", task: "Review." },
    { agent: " demo:runner ", task: "Run." },
  ],
});

const WORKFLOW_CALL = toolCall("subagent_workflow", {
  script: 'return await agent("demo:reviewer", "Review.");',
});

test("D-RG5-04: a whole Agent limit refuses a subagent call that names no agent, which pi-subagents can still accept", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));

  // act
  const refusal = await judgeAgentCall(
    quietPi(),
    view,
    limitsOf(["Agent"]),
    toolCall("subagent", { task: "Work." }),
  );

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

for (const { label, call } of [
  { label: "a resume", call: toolCall("subagent_resume", { id: "run-1", message: "Go on." }) },
  { label: "a steer", call: toolCall("subagent_steer", { id: "run-1", message: "Go on." }) },
  { label: "a refine", call: toolCall("subagent_refine", { op: "refine", agent: "worker" }) },
  { label: "a new schedule", call: toolCall("subagent_schedule", { op: "create" }) },
  { label: "a project pane", call: toolCall("subagent_project", { op: "open" }) },
  { label: "a tool of a later pi-subagents", call: toolCall("subagent_future", {}) },
]) {
  test(`D-RG5-04: a whole Agent limit refuses ${label}, which can start a child with no subagent_launch call`, async () => {
    // arrange
    const view = provingView(call.toolName, Promise.resolve("own"));

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf(["Agent"]), call);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(view);
  });
}

test("D-RG4-01: an Agent limit passes a subagent_future tool from another source", async () => {
  // arrange
  const view = provingView("subagent_future", Promise.resolve("foreign"));

  // act
  const refusal = await judgeAgentCall(
    quietPi(),
    view,
    limitsOf(["Agent"]),
    toolCall("subagent_future", {}),
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

for (const call of [
  toolCall("subagent_stop", { ids: ["run-1"] }),
  toolCall("subagent_steer", { id: "run-1", message: "Go on.", mode: "follow_up" }),
  toolCall("subagent_refine", { op: "show" }),
  toolCall("subagent_workflow", { script: "return 1;", validate: true }),
  toolCall("subagents", { agent: "worker" }),
]) {
  test(`D-RG5-04: a whole Agent limit passes ${call.toolName} ${JSON.stringify(call.input)}, which starts no child, and proves no source`, async () => {
    // arrange
    const view = quietView();

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf(["Agent"]), call);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

type Exposure = ReturnType<ExtensionAPI["getAllTools"]>[number]["exposure"];

/**
 * A Pi that lists `subagent` and `subagent_launch` with `exposure` once, and
 * reads its active tools once when `active` is given.
 */
function launchPi(exposure: Exposure, active?: readonly string[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenReturn([toolInfo("subagent"), { ...toolInfo("subagent_launch"), exposure }])
    .times(1);
  if (active !== undefined) {
    when(() => pi.getActiveTools())
      .thenReturn([...active])
      .times(1);
  }

  return pi;
}

for (const { label, call } of [
  { label: "a tasks run", call: TASKS_CALL },
  {
    label: "a chain",
    call: toolCall("subagent", { options: { chain: [{ agent: "demo:reviewer" }] } }),
  },
  { label: "a workflow script", call: WORKFLOW_CALL },
]) {
  test(`D-RG5-04: a whole Agent limit refuses ${label} when Pi has no subagent_launch to ask before each child`, async () => {
    // arrange
    const view = provingView(call.toolName, Promise.resolve("own"));
    const pi = listingPiTimes(1, "subagent");

    // act
    const refusal = await judgeAgentCall(pi, view, limitsOf(["Agent"]), call);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(pi);
    verify(view);
  });

  test(`D-RG5-04: a whole Agent limit leaves ${label} to the subagent_launch call before each child`, async () => {
    // arrange
    const view = quietView();
    const pi = launchPi("deferred");

    // act
    const refusal = await judgeAgentCall(pi, view, limitsOf(["Agent"]), call);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(pi);
    verify(view);
  });
}

for (const { label, pi } of [
  { label: "a codemode tool", pi: () => launchPi("codemode") },
  { label: "an active direct tool", pi: () => launchPi("direct", ["read", "subagent_launch"]) },
]) {
  test(`D-RG5-04: a whole Agent limit leaves a workflow to subagent_launch as ${label}, which the model can call`, async () => {
    // arrange
    const view = quietView();
    const tools = pi();

    // act
    const refusal = await judgeAgentCall(tools, view, limitsOf(["Agent"]), WORKFLOW_CALL);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(tools);
    verify(view);
  });
}

for (const { label, pi } of [
  { label: "an inactive direct tool", pi: () => launchPi("direct", ["read", "subagent"]) },
  { label: "a hidden tool", pi: () => launchPi("hidden") },
  { label: "a model-only tool", pi: () => launchPi("model-only") },
]) {
  test(`D-RG5-04: a whole Agent limit refuses a workflow when subagent_launch is ${label}, which the model cannot call`, async () => {
    // arrange
    const view = provingView("subagent_workflow", Promise.resolve("own"));
    const tools = pi();

    // act
    const refusal = await judgeAgentCall(tools, view, limitsOf(["Agent"]), WORKFLOW_CALL);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(tools);
    verify(view);
  });
}

test("D-RG5-04: a whole Agent limit refuses a workflow with one debug line when the read of Pi's tools throws", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const view = provingView("subagent_workflow", Promise.resolve("own"));
  const pi = failingPi(new RangeError("tools unreadable"));

  // act
  const refusal = await judgeAgentCall(pi, view, limitsOf(["Agent"]), WORKFLOW_CALL);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  assert.deepStrictEqual(diagnostics, [
    "[run-settings] listing the tools for subagent_launch failed: RangeError",
  ]);
  verify(pi);
  verify(view);
});

test("D-RG5-04: a whole Agent limit refuses a workflow when the read of Pi's active tools throws", async () => {
  // arrange
  const view = provingView("subagent_workflow", Promise.resolve("own"));
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenReturn([toolInfo("subagent_launch")])
    .times(1);
  when(() => pi.getActiveTools())
    .thenThrow(new Error("no session"))
    .times(1);

  // act
  const refusal = await judgeAgentCall(pi, view, limitsOf(["Agent"]), WORKFLOW_CALL);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(pi);
  verify(view);
});

for (const { label, call } of [
  { label: "a tasks run with one task for it", call: TASKS_CALL },
  {
    label: "a chain with a parallel group that names its file's alias",
    call: toolCall("subagent", {
      options: {
        chain: [
          { agent: "demo:reviewer" },
          { parallel: [{ agent: "demo:other" }, { agent: "pi-claude-marketplace-demo-runner" }] },
        ],
      },
    }),
  },
  {
    label: "a chain with one parallel template that names it",
    call: toolCall("subagent", {
      options: { chain: [{ parallel: { agent: "demo:runner", task: "Run." } }] },
    }),
  },
]) {
  test(`D-RG5-04: the limit Agent(demo:runner) refuses ${label}`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf(["Agent(demo:runner)"]), call);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason:
        "Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.",
    });
    verify(view);
  });
}

for (const { label, call } of [
  {
    label: "a chain whose steps name other agents or are not objects",
    call: toolCall("subagent", {
      options: {
        chain: ["demo:runner", { agent: "demo:other", parallel: "demo:runner" }, null],
      },
    }),
  },
  { label: "a resume, which names no agent", call: toolCall("subagent_resume", { id: "run-1" }) },
  {
    label: "a steer of a child",
    call: toolCall("subagent_steer", { id: "run-1", message: "Go on." }),
  },
  {
    label: "a run of a schedule",
    call: toolCall("subagent_schedule", { op: "run", id: "nightly" }),
  },
  {
    label: "a project pane, which runs a Pi of its own",
    call: toolCall("subagent_project", { op: "open" }),
  },
  {
    label: "a refine of that agent, which starts pi-subagents' reviewer",
    call: toolCall("subagent_refine", { op: "refine", agent: "demo:runner" }),
  },
]) {
  test(`D-RG5-04: the limit Agent(demo:runner) passes ${label} and proves no source`, async () => {
    // arrange
    const view = quietView();

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf(["Agent(demo:runner)"]), call);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

for (const { rule, agentType, label, call } of [
  {
    rule: "Agent(demo:runner)",
    agentType: "demo:runner",
    label: "a new schedule, whose workflow script it cannot read",
    call: toolCall("subagent_schedule", { op: "create", every: "day", script: "nightly.js" }),
  },
  {
    rule: "Agent(reviewer)",
    agentType: "reviewer",
    label: "a refine, which starts pi-subagents' reviewer",
    call: toolCall("subagent_refine", { op: "refine", agent: "worker" }),
  },
  {
    rule: "Agent(demo:runner)",
    agentType: "demo:runner",
    label: "a tool of a later pi-subagents that names it",
    call: toolCall("subagent_future", { agent: "demo:runner" }),
  },
]) {
  test(`D-RG5-04: the limit ${rule} refuses ${label}`, async () => {
    // arrange
    const view = provingView(call.toolName, Promise.resolve("own"));

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf([rule]), call);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Agent type '${agentType}' has been denied by permission rule '${rule}' from command.`,
    });
    verify(view);
  });
}

test("D-RG5-04: the limit Agent(demo:runner) passes a subagent_launch call that resumes a child and names no agent", async () => {
  // arrange
  const view = quietView();

  // act
  const refusal = await judgeAgentCall(
    quietPi(),
    view,
    limitsOf(["Agent(demo:runner)"]),
    toolCall("subagent_launch", { key: "step-1", resume: "run-1" }),
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("D-RG5-03: a whole Agent limit and an agent type rule give the whole-Agent text", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));

  // act
  const refusal = await judgeAgentCall(
    quietPi(),
    view,
    limitsOf(["Agent(demo:runner)", "Agent"]),
    RUNNER_CALL,
  );

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
});

for (const { label, rejection, kind } of [
  {
    label: "an Error",
    rejection: () => Promise.reject(new RangeError("no tools")),
    kind: "RangeError",
  },
  {
    label: "a value that is no Error",
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case is a proof that rejects with a value that is no Error
    rejection: () => Promise.reject("no tools"),
    kind: "string",
  },
]) {
  test(`D-RG4-01: a source proof that rejects with ${label} refuses the call with one debug line`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const view = provingView("subagent", rejection());

    // act
    const refusal = await judgeAgentCall(quietPi(), view, limitsOf(["Agent"]), RUNNER_CALL);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    assert.deepStrictEqual(diagnostics, [
      `[run-settings] source proof of subagent failed: ${kind}`,
    ]);
  });
}

const SKILL_DENIED = { block: true, reason: "Permission to use Skill has been denied." };

for (const rule of ["Skill", "Skill()", "Skill(*)", "Skill(demo:review"]) {
  test(`FMRUN-02: the limit ${rule} refuses a run_plugin_command call with the text of the whole tool`, async () => {
    // act
    const refusal = await judgeSkillCall(
      quietPi(),
      idleNames(),
      homedir,
      limitsOf([rule]),
      toolCall("run_plugin_command", { command: "demo:deploy" }),
      quietContext(),
    );

    // assert
    assert.deepStrictEqual(refusal, SKILL_DENIED);
  });
}

test("FMRUN-02: the limit Skill refuses a read of a staged SKILL.md without reading the name table", async () => {
  // arrange
  const pi = commandsPi(REVIEW_COMMAND);
  const ctx = projectContext();

  // act
  const refusal = await judgeSkillCall(
    pi,
    idleNames(),
    homedir,
    limitsOf(["Skill"]),
    toolCall("read", { path: STAGED_REVIEW }),
    ctx,
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_DENIED);
  verify(pi);
  verify(ctx);
});

test("FMRUN-02: the whole Skill limit refuses before a name limit, with its own text", async () => {
  // act
  const refusal = await judgeSkillCall(
    quietPi(),
    idleNames(),
    homedir,
    limitsOf(["Skill(demo:review)", "Skill"]),
    toolCall("run_plugin_command", { command: "demo:review" }),
    quietContext(),
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_DENIED);
});

for (const { rule, command, refusal, claudeName } of [
  { rule: "Skill(deploy)", command: "team:demo:deploy", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review)", command: "/demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review)", command: "demo:other", refusal: undefined },
  { rule: "Skill(demo:review *)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review *)", command: "demo:other", refusal: undefined },
  { rule: "Skill(demo:*)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:*)", command: "demo:revert", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:rev:*)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:rev:*)", command: "demo:revert", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:rev*)", command: "demo:review", refusal: undefined },
  { rule: "Skill(demo:rev*)", command: "demo:revert", refusal: undefined },
  { rule: "Skill(demo:review:*)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review:*)", command: "demo:revert", refusal: undefined },
  { rule: "Skill(review)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(review)", command: "other:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(review)", command: "demo:revert", refusal: undefined },
  {
    rule: "Skill(demo:demo-lint)",
    command: "demo:lint",
    claudeName: "demo:demo-lint",
    refusal: SKILL_BLOCKED,
  },
  {
    rule: "Skill(demo:lint)",
    command: "demo:lint",
    claudeName: "demo:demo-lint",
    refusal: undefined,
  },
  {
    rule: "Skill(demo:deploy)",
    command: "demo.deploy",
    claudeName: "demo:deploy",
    refusal: SKILL_BLOCKED,
  },
  {
    rule: "Skill(demo:fancy)",
    command: "demo:ship",
    claudeName: "demo:fancy",
    refusal: SKILL_BLOCKED,
  },
  {
    rule: "Skill(demo:ship)",
    command: "demo:ship",
    claudeName: "demo:fancy",
    refusal: undefined,
  },
  {
    rule: "Skill(fancy)",
    command: "/demo:ship",
    claudeName: "demo:fancy",
    refusal: SKILL_BLOCKED,
  },
]) {
  test(`FMRUN-02: the limit ${rule} answers a run_plugin_command call of ${command}, whose Claude-form name is ${claudeName ?? "its Pi name"}`, async () => {
    // arrange
    const names = namesOf(
      {},
      claudeName === undefined ? {} : { [command.replace(/^\//, "")]: claudeName },
    );

    // act
    const judged = await judgeSkillCall(
      quietPi(),
      names,
      homedir,
      limitsOf([rule]),
      toolCall("run_plugin_command", { command }),
      readContext(1),
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(names);
  });
}

test("FMRUN-02: a name limit passes a run_plugin_command call whose command is not a string", async () => {
  // act
  const judged = await judgeSkillCall(
    quietPi(),
    idleNames(),
    homedir,
    limitsOf(["Skill(demo:review)"]),
    toolCall("run_plugin_command", { command: 7 }),
    quietContext(),
  );

  // assert
  assert.strictEqual(judged, undefined);
});

for (const { label, requested, home } of [
  { label: "the plain path", requested: STAGED_REVIEW, home: "/home/ada" },
  {
    label: "a path with ~",
    requested: "~/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md",
    home: "/project",
  },
  {
    label: "a file name with a Kelvin sign, which Pi's read tool also opens as a K",
    requested: STAGED_REVIEW.replace("SKILL.md", "S\u212aILL.md"),
    home: "/home/ada",
  },
  {
    label: "a path with ..",
    requested: "/project/sub/../.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md",
    home: "/home/ada",
  },
  {
    label: "a relative path",
    requested: ".pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md",
    home: "/home/ada",
  },
]) {
  test(`FMRUN-02: the limit Skill(demo:review) refuses a read of the staged demo:review SKILL.md by ${label}`, async () => {
    // arrange
    const pi = commandsPi(REVIEW_COMMAND);
    const names = namesOf({ "demo-review": "demo:review" });
    const ctx = readContext(1);

    // act
    const refusal = await judgeSkillCall(
      pi,
      names,
      () => home,
      limitsOf(["Skill(demo:review)"]),
      toolCall("read", { path: requested }),
      ctx,
    );

    // assert
    assert.deepStrictEqual(refusal, SKILL_BLOCKED);
    verify(pi);
    verify(names);
    verify(ctx);
  });
}

test("a bare skill limit uses the full prefix of a staged skill", async () => {
  // arrange
  const pi = commandsPi(REVIEW_COMMAND);
  const names = namesOf({ "demo-review": { name: "team:demo:review", prefix: "team:demo" } });
  const ctx = readContext(1);

  // act
  const refusal = await judgeSkillCall(
    pi,
    names,
    homedir,
    limitsOf(["Skill(review)"]),
    toolCall("read", { path: STAGED_REVIEW }),
    ctx,
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_BLOCKED);
  verify(pi);
  verify(names);
  verify(ctx);
});

test("ISO-04: the limit Skill(demo:review) refuses a read of a shared store's demo:review SKILL.md by the name table with the project unloaded", async (t) => {
  // arrange
  restoreEnvironmentAfter(t, ["PI_CODING_AGENT_DIR"]);
  process.env.PI_CODING_AGENT_DIR = "/project/.pi";
  const pi = commandsPi(REVIEW_COMMAND);
  const names = namesOf({ "demo-review": "demo:review" }, {}, false);
  const ctx = readContext(1);

  // act
  const refusal = await judgeSkillCall(
    pi,
    names,
    homedir,
    limitsOf(["Skill(demo:review)"]),
    toolCall("read", { path: STAGED_REVIEW }),
    ctx,
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_BLOCKED);
  verify(pi);
  verify(names);
  verify(ctx);
});

for (const { rule, claudeName } of [
  { rule: "Skill(demo:other)", claudeName: "demo:review" },
  { rule: "Skill(demo:review)", claudeName: undefined },
]) {
  test(`FMRUN-02: the limit ${rule} passes a read of a staged SKILL.md named ${String(claudeName)}`, async () => {
    // arrange
    const pi = commandsPi(REVIEW_COMMAND);
    const names = namesOf(claudeName === undefined ? {} : { "demo-review": claudeName });
    const ctx = readContext(1);

    // act
    const judged = await judgeSkillCall(
      pi,
      names,
      homedir,
      limitsOf([rule]),
      toolCall("read", { path: STAGED_REVIEW }),
      ctx,
    );

    // assert
    assert.strictEqual(judged, undefined);
    verify(names);
  });
}

test("FMRUN-02: a Skill limit passes a read of one of Pi's own skills", async () => {
  // arrange
  const own = "/project/.pi/skills/review/SKILL.md";
  const pi = commandsPi(skillCommand("skill:review", own));
  const ctx = projectContext();

  // act
  const judged = await judgeSkillCall(
    pi,
    idleNames(),
    homedir,
    limitsOf(["Skill"]),
    toolCall("read", { path: own }),
    ctx,
  );

  // assert
  assert.strictEqual(judged, undefined);
  verify(pi);
  verify(ctx);
});

test("FMRUN-02: a Skill limit passes a read of another file of a staged skill without reading Pi's commands", async () => {
  // arrange
  const ctx = projectContext();

  // act
  const judged = await judgeSkillCall(
    quietPi(),
    idleNames(),
    homedir,
    limitsOf(["Skill"]),
    toolCall("read", {
      path: "/project/.pi/pi-claude-marketplace/resources/skills/demo-review/notes.md",
    }),
    ctx,
  );

  // assert
  assert.strictEqual(judged, undefined);
  verify(ctx);
});

for (const { label, call } of [
  { label: "a bash call", call: toolCall("bash", { command: "cat SKILL.md" }) },
  { label: "a read whose path is not a string", call: toolCall("read", { path: 7 }) },
]) {
  test(`FMRUN-02: a Skill limit passes ${label} without reading anything`, async () => {
    // act
    const judged = await judgeSkillCall(
      quietPi(),
      idleNames(),
      homedir,
      limitsOf(["Skill"]),
      call,
      quietContext(),
    );

    // assert
    assert.strictEqual(judged, undefined);
  });
}

test("FMRUN-02: a run_plugin_command call under no Skill limit passes without reading anything", async () => {
  // arrange
  const pi = quietPi();
  const names = idleNames();
  const ctx = quietContext();

  // act
  const judged = await judgeSkillCall(
    pi,
    names,
    homedir,
    limitsOf(["Agent", "Write"]),
    toolCall("run_plugin_command", { command: "demo:review" }),
    ctx,
  );

  // assert
  assert.strictEqual(judged, undefined);
  verify(pi);
  verify(names);
  verify(ctx);
});

for (const { label, proof } of [
  { label: "proves pi-dynamic-workflows' own", proof: "own" as const },
  { label: "proves nothing", proof: "unknown" as const },
]) {
  test(`D-RG5-04: a Workflow limit refuses a workflow call whose source ${label}`, async () => {
    // arrange
    const view = workflowView("workflow", Promise.resolve(proof));

    // act
    const refusal = await judgeWorkflowCall(
      view,
      limitsOf(["Workflow"]),
      toolCall("workflow", { script: "await agent('Run the tests.');" }),
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: "Permission to use Workflow has been denied.",
    });
    verify(view);
  });
}

test("D-RG5-04: a Workflow limit passes a workflow tool from another source", async () => {
  // arrange
  const view = workflowView("workflow", Promise.resolve("foreign"));

  // act
  const refusal = await judgeWorkflowCall(
    view,
    limitsOf(["Workflow"]),
    toolCall("workflow", { script: "await agent('Run the tests.');" }),
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

for (const { label, input } of [
  { label: "resumes a run", input: { action: "resume", runId: "run-1" } },
  { label: "names an action that it does not have", input: { action: "start" } },
  { label: "names no action", input: {} },
]) {
  test(`D-RG5-04: a Workflow limit refuses a workflow_control call that ${label}`, async () => {
    // arrange
    const view = workflowView("workflow_control", Promise.resolve("own"));

    // act
    const refusal = await judgeWorkflowCall(
      view,
      limitsOf(["Workflow"]),
      toolCall("workflow_control", input),
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: "Permission to use Workflow has been denied.",
    });
    verify(view);
  });
}

test("D-RG5-04: a Workflow limit passes a workflow_control call that resumes a run of another source", async () => {
  // arrange
  const view = workflowView("workflow_control", Promise.resolve("foreign"));

  // act
  const refusal = await judgeWorkflowCall(
    view,
    limitsOf(["Workflow"]),
    toolCall("workflow_control", { action: "resume", runId: "run-1" }),
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

for (const { label, rules, toolName, input } of [
  ...["list", "status", "pause", "stop"].map((action) => ({
    label: `a workflow_control ${action} call`,
    rules: ["Workflow"],
    toolName: "workflow_control",
    input: { action, runId: "run-1" },
  })),
  {
    label: "a workflow call under an Agent limit",
    rules: ["Agent", "Task"],
    toolName: "workflow",
    input: {},
  },
]) {
  test(`D-RG5-04: ${label} passes the Workflow judge and proves no source`, async () => {
    // arrange
    const view = quietView();

    // act
    const refusal = await judgeWorkflowCall(view, limitsOf(rules), toolCall(toolName, input));

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

for (const { label, command, commands, rule, refusal } of [
  {
    label: "a command that the table lacks",
    command: "demo:review",
    commands: {},
    rule: "Skill(demo:other)",
    refusal: SKILL_BLOCKED,
  },
  {
    label: "a command that the table names and the rule accepts",
    command: "demo:ship",
    commands: { "demo:ship": "demo:fancy" },
    rule: "Skill(demo:fancy)",
    refusal: SKILL_BLOCKED,
  },
  {
    label: "a command that the table names and the rule does not accept",
    command: "demo:ship",
    commands: { "demo:ship": "demo:fancy" },
    rule: "Skill(demo:other)",
    refusal: undefined,
  },
]) {
  test(`D-RG5-04: an incomplete table judges ${label}`, async () => {
    // arrange
    const names = namesOf({}, commands, true, true);

    const pi = quietPi();
    const ctx = readContext(1);

    // act
    const judged = await judgeSkillCall(
      pi,
      names,
      homedir,
      limitsOf([rule]),
      toolCall("run_plugin_command", { command }),
      ctx,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(names);
    verify(pi);
    verify(ctx);
  });
}

for (const { label, skills, rule, refusal } of [
  {
    label: "lacks the skill",
    skills: {},
    rule: "Skill(demo:other)",
    refusal: SKILL_BLOCKED,
  },
  {
    label: "names the skill, which the rule does not accept",
    skills: { "demo-review": "demo:review" },
    rule: "Skill(demo:other)",
    refusal: undefined,
  },
]) {
  test(`D-RG5-04: a read of a staged SKILL.md under an incomplete table and ${label}`, async () => {
    // arrange
    const names = namesOf(skills, {}, true, true);

    const pi = commandsPi(REVIEW_COMMAND);
    const ctx = readContext(1);

    // act
    const judged = await judgeSkillCall(
      pi,
      names,
      homedir,
      limitsOf([rule]),
      toolCall("read", { path: STAGED_REVIEW }),
      ctx,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(names);
    verify(pi);
    verify(ctx);
  });
}

for (const command of [" demo:review ", " /demo:review "]) {
  test(`D-RG5-04: the limit Skill(demo:review) refuses a run_plugin_command call of ${JSON.stringify(command)}`, async () => {
    // act
    const judged = await judgeSkillCall(
      quietPi(),
      namesOf({}),
      homedir,
      limitsOf(["Skill(demo:review)"]),
      toolCall("run_plugin_command", { command }),
      readContext(1),
    );

    // assert
    assert.deepStrictEqual(judged, SKILL_BLOCKED);
  });
}

test("D-CPL4-05: each entry of a call has its own model, else the one of the step or the call around it", () => {
  // arrange
  const input = {
    model: "opus",
    tasks: [{ agent: "a" }, { agent: "b", model: "haiku" }],
    options: { chain: [{ model: "sonnet", parallel: [{ agent: "c" }] }] },
  };

  // act
  const entries = agentEntries(input);

  // assert
  assert.deepStrictEqual(entries, [
    { fields: input, model: "opus" },
    { fields: { agent: "a" }, model: "opus" },
    { fields: { agent: "b", model: "haiku" }, model: "haiku" },
    { fields: { model: "sonnet", parallel: [{ agent: "c" }] }, model: "sonnet" },
    { fields: { agent: "c" }, model: "sonnet" },
  ]);
});

for (const { agent, name } of [
  { agent: " demo:runner ", name: "demo:runner" },
  { agent: 7, name: undefined },
]) {
  test(`reads the agent ${JSON.stringify(agent)} of an entry as ${String(name)}`, () => {
    // arrange
    const entry = { fields: { agent }, model: undefined };

    // act
    const requested = requestedAgent(entry);

    // assert
    assert.strictEqual(requested, name);
  });
}

for (const { tool, input, parameter } of [
  { tool: "subagent", input: { model: "opus" }, parameter: "model:opus" },
  { tool: "subagent", input: { worktree: true }, parameter: "isolation:worktree" },
  {
    tool: "subagent",
    input: { tasks: [{ agent: "review", model: "opus" }] },
    parameter: "model:o*s",
  },
  { tool: "subagent_launch", input: { worktree: true }, parameter: "isolation:*" },
  { tool: "subagent_launch", input: { model: "sonnet" }, parameter: "model:*" },
]) {
  test(`refuses a matching ${parameter} request through ${tool}`, async () => {
    // arrange
    const view = provingView(tool, Promise.resolve("own"));
    const rules = limitsOf([`Task(${parameter})`]);

    // act
    const refusal = await judgeAgentCall(quietPi(), view, rules, toolCall(tool, input));

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Permission to use Agent with ${parameter} has been denied.`,
    });
    verify(view);
  });
}

for (const { tool, input, parameter } of [
  { tool: "subagent", input: { agent: "demo:reviewer" }, parameter: "model:*" },
  { tool: "subagent", input: { model: "sonnet" }, parameter: "model:opus" },
  { tool: "subagent", input: { model: "opus" }, parameter: "model:op?s" },
  { tool: "subagent", input: { model: "opus" }, parameter: "model:OPUS" },
  { tool: "subagent", input: { worktree: false }, parameter: "isolation:*" },
  { tool: "subagent", input: { worktree: true }, parameter: "isolation:container" },
  { tool: "subagent_resume", input: { model: "opus" }, parameter: "model:opus" },
]) {
  test(`leaves ${tool} ${JSON.stringify(input)} alone under Agent(${parameter})`, async () => {
    // arrange
    const rules = limitsOf([`Agent(${parameter})`]);

    // act
    const refusal = await judgeAgentCall(quietPi(), quietView(), rules, toolCall(tool, input));

    // assert
    assert.strictEqual(refusal, undefined);
  });
}
