import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import {
  createLimitCompiler,
  denied,
  hasSpecifier,
  WHOLE_AGENT_LIMIT,
} from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import { projectContext, quietContext } from "./tool-call-doubles.ts";

import type {
  PathLimit,
  StartedName,
  ToolLimit,
} from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

/** The Pi tools that a path limit covers. */
function pathTools({ predicate }: PathLimit): string[] {
  if (predicate.kind !== "path-tool") {
    throw new Error(`a path limit holds the predicate ${predicate.kind}`);
  }

  return [...predicate.piEvents];
}

/** The data of a limit, with a Skill limit's matcher read as whether it limits the whole tool. */
function shapeOf(limit: ToolLimit): Record<string, unknown> {
  switch (limit.kind) {
    case "skill":
      return { kind: limit.kind, whole: limit.names === undefined };
    case "command":
      return { kind: limit.kind, claudeName: limit.claudeName, piName: limit.piName };
    case "path":
      return { kind: limit.kind, claudeName: limit.claudeName, tools: pathTools(limit) };
    case "tool":
    case "agent":
    case "mcp":
    case "workflow":
    case "every":
      return { ...limit };
  }
}

/** The one limit of `rule`, read in the session that `ctx` gives. */
function limitOf(rule: string, ctx: ExtensionContext): ToolLimit {
  const [limit] = createLimitCompiler([])([rule], ctx).limits;
  if (limit === undefined) {
    throw new Error(`${rule} limits nothing`);
  }

  return limit;
}

/** The Claude-form names that the `Skill(<name>)` rule `rule` accepts. */
function skillNamesOf(rule: string): (start: StartedName) => boolean {
  const limit = limitOf(rule, quietContext());
  if (limit.kind !== "skill" || limit.names === undefined) {
    throw new Error(`${rule} is no Skill name limit`);
  }

  return limit.names;
}

test("FMRUN-02: the refusal of a limited tool is Claude Code's text", () => {
  // act
  const refusal = denied("Write");

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Write has been denied.",
  });
});

test("D-RG5-04: reads each rule as the limit that its Claude Code name gives it", () => {
  // arrange
  const ctx = projectContext();
  const rules = [
    "mcp__plugin_demo_srv__pong",
    "mcp__plugin_demo_srv",
    "mcp__plugin_demo_srv__*",
    "Agent",
    "Task(*)",
    "Agent()",
    "Agent(demo:runner",
    "Agent(demo:runner)",
    "Agent(runner)",
    "Agent(demo:review:security)",
    "Agent(demo:../x)",
    "Agent(:runner)",
    "Agent(team:demo:runner)",
    "Agent(demo:b:c:d)",
    "Agent(demo:my-agent)",
    "Skill",
    "Skill()",
    "Skill(*)",
    "Skill(demo:review",
    "Skill(demo:review)",
    "Workflow",
    "Workflow(review)",
    "workflow",
    "WebFetch",
    "(Write)",
    "bash",
    "Write",
    "Bash(rm *)",
    "Read(./a.txt)",
    "Edit(./a.txt)",
    "Write(./a.txt)",
  ];

  // act
  const { limits } = createLimitCompiler([])(rules, ctx);

  // assert
  assert.deepStrictEqual(limits.map(shapeOf), [
    { kind: "mcp", rule: "mcp__plugin_demo_srv__pong", server: "plugin_demo_srv", tool: "pong" },
    { kind: "mcp", rule: "mcp__plugin_demo_srv", server: "plugin_demo_srv", tool: undefined },
    { kind: "mcp", rule: "mcp__plugin_demo_srv__*", server: "plugin_demo_srv", tool: undefined },
    { kind: "agent", rule: "Agent", agentType: undefined, fileName: undefined },
    { kind: "agent", rule: "Task(*)", agentType: undefined, fileName: undefined },
    { kind: "agent", rule: "Agent()", agentType: undefined, fileName: undefined },
    { kind: "agent", rule: "Agent(demo:runner", agentType: undefined, fileName: undefined },
    {
      kind: "agent",
      rule: "Agent(demo:runner)",
      agentType: "demo:runner",
      fileName: /^pi-claude-marketplace-demo[:-]runner$/u,
    },
    { kind: "agent", rule: "Agent(runner)", agentType: "runner", fileName: undefined },
    {
      kind: "agent",
      rule: "Agent(demo:review:security)",
      agentType: "demo:review:security",
      fileName: /^pi-claude-marketplace-demo[:-]review[:-]security$/u,
    },
    { kind: "agent", rule: "Agent(demo:../x)", agentType: "demo:../x", fileName: undefined },
    { kind: "agent", rule: "Agent(:runner)", agentType: ":runner", fileName: undefined },
    {
      kind: "agent",
      rule: "Agent(team:demo:runner)",
      agentType: "team:demo:runner",
      fileName: /^pi-claude-marketplace-team[:-]demo[:-]runner$/u,
    },
    {
      kind: "agent",
      rule: "Agent(demo:b:c:d)",
      agentType: "demo:b:c:d",
      fileName: /^pi-claude-marketplace-demo[:-]b[:-]c[:-]d$/u,
    },
    {
      kind: "agent",
      rule: "Agent(demo:my-agent)",
      agentType: "demo:my-agent",
      fileName: /^pi-claude-marketplace-demo[:-]my-agent$/u,
    },
    { kind: "skill", whole: true },
    { kind: "skill", whole: true },
    { kind: "skill", whole: true },
    { kind: "skill", whole: true },
    { kind: "skill", whole: false },
    { kind: "workflow" },
    { kind: "workflow" },
    { kind: "tool", claudeName: "Write", piName: "write" },
    { kind: "command", claudeName: "Bash", piName: "bash" },
    {
      kind: "path",
      claudeName: "Read",
      tools: ["read", "grep", "find", "ls", "edit", "write"],
    },
    { kind: "path", claudeName: "Edit", tools: ["edit", "write"] },
    { kind: "path", claudeName: "Write", tools: ["write"] },
  ]);
  verify(ctx);
});

const EVERY_TOOL_LIMITS = [
  { kind: "tool", claudeName: "Bash", piName: "bash" },
  { kind: "tool", claudeName: "PowerShell", piName: "powershell" },
  { kind: "tool", claudeName: "Read", piName: "read" },
  { kind: "tool", claudeName: "Edit", piName: "edit" },
  { kind: "tool", claudeName: "Write", piName: "write" },
  { kind: "tool", claudeName: "Grep", piName: "grep" },
  { kind: "tool", claudeName: "Glob", piName: "find" },
  { kind: "tool", claudeName: "LS", piName: "ls" },
  { kind: "agent", rule: "Agent", agentType: undefined, fileName: undefined },
  { kind: "skill", whole: true },
  { kind: "workflow" },
  { kind: "mcp", rule: "mcp__*", server: "*", tool: undefined },
];

for (const { rules, limits } of [
  { rules: ["*"], limits: [...EVERY_TOOL_LIMITS, { kind: "every" }] },
  {
    rules: ["*", "Bash"],
    limits: [
      ...EVERY_TOOL_LIMITS,
      { kind: "tool", claudeName: "Bash", piName: "bash" },
      { kind: "every" },
    ],
  },
  { rules: ["(*)", "*(x)", "B*"], limits: [] },
]) {
  test(`D-RG17-06: reads the rules ${JSON.stringify(rules)} as ${String(limits.length)} limits`, () => {
    // act
    const compiled = createLimitCompiler([])(rules, quietContext());

    // assert
    assert.deepStrictEqual(compiled.limits.map(shapeOf), limits);
  });
}

for (const { rule, claudeName, accepted, prefix } of [
  { rule: "Skill(review)", claudeName: "team:demo:review", prefix: "team:demo", accepted: true },
  {
    rule: "Skill(team:demo:review)",
    claudeName: "team:demo:review",
    prefix: "team:demo",
    accepted: true,
  },
  {
    rule: "Skill(team:demo:*)",
    claudeName: "team:demo:review",
    prefix: "team:demo",
    accepted: true,
  },
  { rule: "Skill(team:*)", claudeName: "team:demo:review", prefix: "team:demo", accepted: true },
  {
    rule: "Skill(demo:review)",
    claudeName: "team:demo:review",
    prefix: "team:demo",
    accepted: false,
  },
  { rule: "Skill(web)", claudeName: "demo:build:web", prefix: "demo", accepted: false },
  { rule: "Skill(deploy)", claudeName: "team:demo:deploy", accepted: true },
  { rule: "Skill(demo:review)", claudeName: "demo:review", accepted: true },
  { rule: "Skill(demo:review)", claudeName: "demo:other", accepted: false },
  { rule: "Skill(demo:review *)", claudeName: "demo:review", accepted: true },
  { rule: "Skill(demo:*)", claudeName: "demo:revert", accepted: true },
  { rule: "Skill(demo:*)", claudeName: "other:review", accepted: false },
  { rule: "Skill(demo:rev*)", claudeName: "demo:review", accepted: false },
  { rule: "Skill(review)", claudeName: "other:review", accepted: true },
  { rule: "Skill(review)", claudeName: "demo:revert", accepted: false },
]) {
  test(`FMRUN-02: the limit ${rule} answers ${String(accepted)} for the Claude-form name ${claudeName}`, () => {
    // arrange
    const names = skillNamesOf(rule);

    // act
    const answer = names({ name: claudeName, prefix });

    // assert
    assert.strictEqual(answer, accepted);
  });
}

test("D-RG5-04: a rule that the specifier compiler cannot read limits the whole tool and logs only the tool's name", (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = projectContext();

  // act
  const { limits } = createLimitCompiler([])(["Bash(curl -H token-a1b2c3"], ctx);

  // assert
  assert.deepStrictEqual(limits.map(shapeOf), [
    { kind: "tool", claudeName: "Bash", piName: "bash" },
  ]);
  assert.deepStrictEqual(diagnostics, [
    "[run-settings] a Bash limit that the specifier compiler cannot read limits every call",
  ]);
  verify(ctx);
});

test("D-RG5-07: reads the inherited rules beside the record's", () => {
  // act
  const compiled = createLimitCompiler(["Write", "WebFetch"])(["Agent"], quietContext());

  // assert
  assert.deepStrictEqual(
    { limits: compiled.limits.map(shapeOf), inherited: compiled.inheritedLimits.map(shapeOf) },
    {
      limits: [{ kind: "agent", rule: "Agent", agentType: undefined, fileName: undefined }],
      inherited: [{ kind: "tool", claudeName: "Write", piName: "write" }],
    },
  );
});

test("D-RG5-04: keeps the limits of rules with no specifier without reading the session's directory", () => {
  // arrange
  const ctx = quietContext();
  const compile = createLimitCompiler([]);

  // act
  const [first, second] = [compile(["Write"], ctx), compile(["Write"], ctx)];

  // assert
  assert.strictEqual(second, first);
  verify(ctx);
});

for (const { inheritedCwd, root } of [
  { inheritedCwd: "/parent", root: "/parent" },
  { inheritedCwd: undefined, root: "/project" },
]) {
  test(`anchors an inherited path at the project root ${root}`, () => {
    // arrange
    const compile = createLimitCompiler(["Read(/private)"], undefined, inheritedCwd);
    const ctx = projectContext();

    // act
    const [limit] = compile([], ctx).inheritedLimits;

    // assert
    assert.ok(limit?.kind === "path" && limit.predicate.kind === "path-tool");
    assert.strictEqual(limit.predicate.pathGlob.testAbsolute(`${root}/private`), true);
    verify(ctx);
  });
}

test("D-RG5-04: reads rules again when they change", () => {
  // arrange
  const compile = createLimitCompiler([]);

  // act
  const [first, second] = [compile(["Write"], quietContext()), compile(["Agent"], quietContext())];

  // assert
  assert.notStrictEqual(second, first);
  assert.deepStrictEqual(second.limits.map(shapeOf), [
    { kind: "agent", rule: "Agent", agentType: undefined, fileName: undefined },
  ]);
});

test("D-RG5-03: keeps the limits of rules with a specifier while the session's directory stays", () => {
  // arrange
  const ctx = projectContext(2);
  const compile = createLimitCompiler([]);

  // act
  const [first, second] = [compile(["Read(./a.txt)"], ctx), compile(["Read(./a.txt)"], ctx)];

  // assert
  assert.strictEqual(second, first);
  verify(ctx);
});

test("D-RG5-03: reads rules with a specifier again when the session's directory changes", () => {
  // arrange
  const first = projectContext();
  const second = mock<ExtensionContext>({ exactParams: true, name: "other context" });
  when(() => second.cwd)
    .thenReturn("/other")
    .once();
  const compile = createLimitCompiler([]);

  // act
  const compiled = [compile(["Read(./a.txt)"], first), compile(["Read(./a.txt)"], second)];

  // assert
  assert.notStrictEqual(compiled[1], compiled[0]);
  verify(first);
  verify(second);
});

for (const { rule, ctx, specifier } of [
  { rule: "Bash(rm *)", ctx: projectContext, specifier: true },
  { rule: "Read(./a.txt)", ctx: projectContext, specifier: true },
  { rule: "Agent(demo:runner)", ctx: quietContext, specifier: true },
  { rule: "Agent", ctx: quietContext, specifier: false },
  { rule: "Skill(demo:review)", ctx: quietContext, specifier: true },
  { rule: "Skill", ctx: quietContext, specifier: false },
  { rule: "Workflow(review)", ctx: quietContext, specifier: false },
  { rule: "Write", ctx: quietContext, specifier: false },
  { rule: "mcp__plugin_demo_srv", ctx: quietContext, specifier: false },
]) {
  test(`D-RG5-07: the limit ${rule} answers ${String(specifier)} to whether it reads a specifier`, () => {
    // arrange
    const limit = limitOf(rule, ctx());

    // act
    const answer = hasSpecifier(limit);

    // assert
    assert.strictEqual(answer, specifier);
  });
}

test("D-RG17-06: no limit of the rule * reads a specifier", () => {
  // arrange
  const { limits } = createLimitCompiler([])(["*"], quietContext());

  // act
  const answers = limits.map(hasSpecifier);

  // assert
  assert.deepStrictEqual(answers, new Array(13).fill(false));
});

test("D-RG5-07: the limit of a run whose limits cannot reach a child is a whole Agent limit", () => {
  // act
  const shape = shapeOf(WHOLE_AGENT_LIMIT);

  // assert
  assert.deepStrictEqual(shape, {
    kind: "agent",
    rule: "Agent",
    agentType: undefined,
    fileName: undefined,
  });
});
