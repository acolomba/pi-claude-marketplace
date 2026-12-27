import assert from "node:assert/strict";
import { test } from "node:test";

import { parseHooksValue } from "../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import {
  invocationFieldWarnings,
  type InvocationKind,
} from "../../extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts";

interface WarningRow {
  readonly kind: InvocationKind;
  readonly behavior: string;
  readonly frontmatter: Readonly<Record<string, unknown>>;
  readonly warnings: readonly string[];
}

interface FieldRow {
  readonly field: string;
  readonly value: unknown;
  readonly skill: readonly string[];
  readonly command: readonly string[];
}

// The fields of Claude Code's skills page, each with a valid value and every
// line that install prints for it (D-RG17-02).
const FIELD_ROWS: readonly FieldRow[] = [
  { field: "name", value: "greet", skill: [], command: [] },
  { field: "description", value: "Greets.", skill: [], command: [] },
  { field: "when_to_use", value: "When a user says hello.", skill: [], command: [] },
  { field: "argument-hint", value: "[name]", skill: [], command: [] },
  { field: "arguments", value: "name tone", skill: [], command: [] },
  { field: "disable-model-invocation", value: true, skill: [], command: [] },
  { field: "user-invocable", value: false, skill: [], command: [] },
  { field: "allowed-tools", value: "Bash", skill: [], command: [] },
  { field: "disallowed-tools", value: "Bash", skill: [], command: [] },
  { field: "model", value: "opus", skill: [], command: [] },
  { field: "effort", value: "high", skill: [], command: [] },
  { field: "context", value: "fork", skill: [], command: [] },
  { field: "agent", value: "Explore", skill: [], command: [] },
  { field: "background", value: false, skill: [], command: [] },
  {
    field: "hooks",
    value: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "true" }] }] },
    skill: [],
    command: ["[greet] dropped fields: hooks"],
  },
  {
    field: "paths",
    value: "src/**",
    skill: ["[greet] dropped fields: paths"],
    command: ["[greet] dropped fields: paths"],
  },
  { field: "shell", value: "bash", skill: [], command: [] },
  { field: "metadata", value: { author: "Ada" }, skill: [], command: [] },
  { field: "license", value: "MIT", skill: [], command: [] },
  { field: "compatibility", value: "Needs git.", skill: [], command: [] },
];

const INVOCATION_KINDS: readonly InvocationKind[] = ["skill", "command"];

for (const row of FIELD_ROWS) {
  for (const kind of INVOCATION_KINDS) {
    test(`D-RG17-02: gives a ${kind} that sets only ${row.field} the lines of its table row`, () => {
      // act
      const fieldWarnings = invocationFieldWarnings("greet", { [row.field]: row.value }, kind);

      // assert
      assert.deepStrictEqual(fieldWarnings, row[kind]);
    });
  }
}

test("D-RG17-02: the field table holds each of Claude Code's 20 frontmatter fields once", () => {
  assert.deepStrictEqual(
    FIELD_ROWS.map(({ field }) => field),
    [
      "name",
      "description",
      "when_to_use",
      "argument-hint",
      "arguments",
      "disable-model-invocation",
      "user-invocable",
      "allowed-tools",
      "disallowed-tools",
      "model",
      "effort",
      "context",
      "agent",
      "background",
      "hooks",
      "paths",
      "shell",
      "metadata",
      "license",
      "compatibility",
    ],
  );
});

const DROPPED_ROWS: readonly WarningRow[] = [
  {
    kind: "command",
    behavior: "lists the unhonored fields and leaves allowed-tools out",
    frontmatter: {
      name: "greet",
      description: "Greets.",
      paths: "src/**",
      "allowed-tools": "Bash",
      hooks: {},
    },
    warnings: ["[greet] dropped fields: paths, hooks"],
  },
  {
    kind: "skill",
    behavior: "drops only paths alongside allowed-tools and empty hooks",
    frontmatter: {
      name: "greet",
      description: "Greets.",
      paths: "src/**",
      "allowed-tools": "Bash",
      hooks: {},
    },
    warnings: ["[greet] dropped fields: paths"],
  },
  {
    kind: "command",
    behavior:
      "lists the two unhonored fields in frontmatter key order, without effort, disallowed-tools, and model",
    frontmatter: {
      paths: "src/**",
      background: true,
      hooks: {},
      "disallowed-tools": "Bash",
      context: "fork",
      model: "x",
      agent: "a",
      effort: "high",
    },
    warnings: ["[greet] dropped fields: paths, hooks"],
  },
  {
    kind: "command",
    behavior: "leaves out agent, context fork, and background, which apply in a fork (D-RG6-07)",
    frontmatter: {
      hooks: {},
      agent: "a",
      context: "fork",
      background: false,
      paths: "src/**",
    },
    warnings: ["[greet] dropped fields: hooks, paths"],
  },
  {
    kind: "skill",
    behavior: "reports a skipped hook separately from dropped paths",
    frontmatter: { paths: "src/**", hooks: { Notification: [] } },
    warnings: [
      "[greet] dropped fields: paths",
      "[greet] hooks: Notification hooks do not run from a skill",
    ],
  },
  {
    kind: "command",
    behavior: "lists paths and hooks together even for a Notification hook",
    frontmatter: { paths: "src/**", hooks: { Notification: [] } },
    warnings: ["[greet] dropped fields: paths, hooks"],
  },
  {
    kind: "skill",
    behavior: "gives no warning for empty frontmatter",
    frontmatter: {},
    warnings: [],
  },
];

for (const { kind, behavior, frontmatter, warnings } of DROPPED_ROWS) {
  test(`D-CF1-05: ${kind} ${behavior}`, () => {
    // arrange
    const expectedWarnings = warnings;

    // act
    const fieldWarnings = invocationFieldWarnings("greet", frontmatter, kind);

    // assert
    assert.deepStrictEqual(fieldWarnings, expectedWarnings);
  });
}

test("D-CF1-05: ignores an unhonored field that only the prototype carries", () => {
  // arrange
  const frontmatter: Record<string, unknown> = {};
  Object.setPrototypeOf(frontmatter, { hooks: {} });

  // act
  const fieldWarnings = invocationFieldWarnings("greet", frontmatter, "command");

  // assert
  assert.deepStrictEqual(fieldWarnings, []);
});

const LONG_EFFORT = "abcdefghij".repeat(7);

// The form of an Anthropic key, which is longer than the shown part.
const KEY_FORM = ["sk-ant", "api03", `${"x".repeat(93)}AA`].join("-");

for (const { label, effort, shown } of [
  { label: "a word", effort: "turbo", shown: '"turbo"' },
  { label: "off", effort: "off", shown: '"off"' },
  { label: "a number", effort: 42, shown: "42" },
  { label: "a boolean", effort: true, shown: "true" },
  { label: "a list", effort: ["high"], shown: "a list" },
  { label: "a mapping", effort: { level: "high" }, shown: "a mapping" },
  {
    label: "a string longer than 64 characters",
    effort: LONG_EFFORT,
    shown: '"abcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcdefghijabcd..."',
  },
  { label: "a credential longer than 64 characters", effort: KEY_FORM, shown: '"***"' },
  {
    label: "a credential across the cut",
    effort: `${"y".repeat(50)} ${KEY_FORM}`,
    shown: `"${"y".repeat(50)} ***"`,
  },
  {
    label: "a string of exactly 64 characters",
    effort: "x".repeat(64),
    shown: `"${"x".repeat(64)}"`,
  },
  {
    label: "a string that holds an escape sequence",
    effort: "\u001b[31mred\n",
    shown: '"\\u001b[31mred\\n"',
  },
  {
    label: "a string that holds an 8-bit CSI, a bidi override, and a line separator",
    effort: "\u009b31mred\u202eder\u2028x",
    shown: '"\\u{9B}31mred\\u{202E}der\\u{2028}x"',
  },
]) {
  test(`D-RG5-06: names an effort value that is ${label} as ${shown}`, () => {
    // arrange
    const frontmatter = { name: "review", effort };

    // act
    const fieldWarnings = invocationFieldWarnings("review", frontmatter, "skill");

    // assert
    assert.deepStrictEqual(fieldWarnings, [
      `[review] unknown effort value ${shown} -- the session's thinking level applies`,
    ]);
  });
}

for (const { label, frontmatter } of [
  { label: "no effort", frontmatter: { name: "review" } },
  { label: "an effort with no value", frontmatter: { effort: null } },
  { label: "an empty effort", frontmatter: { effort: "" } },
  { label: "a blank effort", frontmatter: { effort: "   " } },
  { label: "the effort High", frontmatter: { effort: "High" } },
  { label: "the effort ' med '", frontmatter: { effort: " med " } },
  { label: "the effort XHIGH", frontmatter: { effort: "XHIGH" } },
]) {
  test(`D-RG5-06: gives no warning for ${label}`, () => {
    // act
    const fieldWarnings = invocationFieldWarnings("review", frontmatter, "skill");

    // assert
    assert.deepStrictEqual(fieldWarnings, []);
  });
}

test("D-RG5-06: gives the dropped-fields line first and the effort line second", () => {
  // act
  const fieldWarnings = invocationFieldWarnings(
    "review",
    { effort: "turbo", paths: "src/**" },
    "skill",
  );

  // assert
  assert.deepStrictEqual(fieldWarnings, [
    "[review] dropped fields: paths",
    `[review] unknown effort value "turbo" -- the session's thinking level applies`,
  ]);
});

test("D-RG5-06: ignores an effort value that only the prototype carries", () => {
  // arrange
  const frontmatter: Record<string, unknown> = {};
  Object.setPrototypeOf(frontmatter, { effort: "turbo" });

  // act
  const fieldWarnings = invocationFieldWarnings("review", frontmatter, "skill");

  // assert
  assert.deepStrictEqual(fieldWarnings, []);
});

test("D-RG5-06: gives the same lines on every call and leaves the frontmatter as it was", () => {
  // arrange
  const frontmatter = { paths: "src/**", effort: ["high"] };

  // act
  const first = invocationFieldWarnings("review", frontmatter, "skill");
  const second = invocationFieldWarnings("review", frontmatter, "skill");

  // assert
  assert.deepStrictEqual(first, [
    "[review] dropped fields: paths",
    "[review] unknown effort value a list -- the session's thinking level applies",
  ]);
  assert.deepStrictEqual(second, first);
  assert.deepStrictEqual(frontmatter, { paths: "src/**", effort: ["high"] });
});

for (const { label, context, shown } of [
  { label: "a word", context: "inline", shown: '"inline"' },
  { label: "fork in another case", context: "Fork", shown: '"Fork"' },
  { label: "fork with spaces", context: " fork ", shown: '" fork "' },
  { label: "a list", context: ["a"], shown: "a list" },
  { label: "a mapping", context: { kind: "fork" }, shown: "a mapping" },
  { label: "a boolean", context: true, shown: "true" },
  {
    label: "a string that holds an escape sequence",
    context: "\u001b[31mfork",
    shown: '"\\u001b[31mfork"',
  },
]) {
  test(`D-RG6-07: names a context value that is ${label} as ${shown}`, () => {
    // act
    const fieldWarnings = invocationFieldWarnings("s", { name: "s", context }, "skill");

    // assert
    assert.deepStrictEqual(fieldWarnings, [
      `[s] unknown context value ${shown} -- the body runs in the main session`,
    ]);
  });
}

for (const { label, frontmatter } of [
  { label: "the context fork", frontmatter: { context: "fork" } },
  { label: "no context", frontmatter: { name: "s" } },
  { label: "a context with no value", frontmatter: { context: null } },
  { label: "an empty context", frontmatter: { context: "" } },
  { label: "a blank context", frontmatter: { context: "  " } },
]) {
  test(`D-RG6-07: gives no context line for ${label}`, () => {
    // act
    const fieldWarnings = invocationFieldWarnings("s", frontmatter, "skill");

    // assert
    assert.deepStrictEqual(fieldWarnings, []);
  });
}

test("D-RG6-07: gives the context line after the dropped-fields line and the effort line", () => {
  // act
  const fieldWarnings = invocationFieldWarnings(
    "s",
    {
      context: "inline",
      effort: "turbo",
      paths: "src/**",
    },
    "skill",
  );

  // assert
  assert.deepStrictEqual(fieldWarnings, [
    "[s] dropped fields: paths",
    `[s] unknown effort value "turbo" -- the session's thinking level applies`,
    `[s] unknown context value "inline" -- the body runs in the main session`,
  ]);
});

test("D-RG6-07: ignores a context value that only the prototype carries", () => {
  // arrange
  const frontmatter: Record<string, unknown> = {};
  Object.setPrototypeOf(frontmatter, { context: "inline" });

  // act
  const fieldWarnings = invocationFieldWarnings("s", frontmatter, "skill");

  // assert
  assert.deepStrictEqual(fieldWarnings, []);
});

test("D-RG10-04: names only the events that never run from a skill in key order", () => {
  // arrange
  const hooks = { SessionStart: [], Notification: [], PreToolUse: [] };

  // act
  const warnings = invocationFieldWarnings("greet", { hooks }, "skill");

  // assert
  assert.deepStrictEqual(warnings, [
    "[greet] hooks: SessionStart, Notification hooks do not run from a skill",
  ]);
});

test("D-RG10-04: quotes unknown names and shows hidden characters", () => {
  // arrange
  const hooks = { FooEvent: [], "a\u202eb\u009b": [] };

  // act
  const warnings = invocationFieldWarnings("greet", { hooks }, "skill");

  // assert
  assert.deepStrictEqual(warnings, [
    '[greet] hooks: "FooEvent", "a\\u{202E}b\\u{9B}" hooks do not run from a skill',
  ]);
});

test("D-RG10-04: counts events beyond the first ten names", () => {
  // arrange
  const hooks = Object.fromEntries(Array.from("abcdefghijkl", (name) => [name, []]));

  // act
  const warnings = invocationFieldWarnings("greet", { hooks }, "skill");

  // assert
  assert.deepStrictEqual(warnings, [
    '[greet] hooks: "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", and 2 more hooks do not run from a skill',
  ]);
});

for (const { label, hooks } of [
  { label: "a string", hooks: "run-checks.sh" },
  { label: "a list", hooks: [] },
  { label: "null", hooks: null },
  {
    label: "a malformed event beside a skipped event",
    hooks: { PreToolUse: "x", Notification: [] },
  },
]) {
  test(`D-RG10-04: gives only the inline parser's reason for ${label}`, () => {
    // arrange
    const parsed = parseHooksValue(hooks, "inline");
    assert.ok(!parsed.ok);

    // act
    const warnings = invocationFieldWarnings("greet", { hooks }, "skill");

    // assert
    assert.deepStrictEqual(warnings, [`[greet] hooks${parsed.reason}`]);
  });
}

test("FMRUN-08: repeated reads keep the hooks line last", () => {
  // arrange
  const frontmatter = {
    hooks: { Notification: [] },
    context: "inline",
    effort: "turbo",
    paths: "src/**",
  };

  // act
  const first = invocationFieldWarnings("s", frontmatter, "skill");
  const second = invocationFieldWarnings("s", frontmatter, "skill");

  // assert
  assert.deepStrictEqual(first, [
    "[s] dropped fields: paths",
    `[s] unknown effort value "turbo" -- the session's thinking level applies`,
    `[s] unknown context value "inline" -- the body runs in the main session`,
    "[s] hooks: Notification hooks do not run from a skill",
  ]);
  assert.deepStrictEqual(second, first);
});

for (const { label, value, shown } of [
  {
    label: "a list that holds a mapping",
    value: ["Write", { "Bash(rm -rf": "x)" }],
    shown: "a mapping",
  },
  { label: "a list that holds a list", value: [["Bash"]], shown: "a list" },
  { label: "a mapping", value: { Bash: true }, shown: "a mapping" },
  { label: "a number", value: 5, shown: "5" },
]) {
  test(`D-RG5-04: names a disallowed-tools value that is ${label}`, () => {
    // act
    const fieldWarnings = invocationFieldWarnings(
      "deploy",
      { "disallowed-tools": value },
      "command",
    );

    // assert
    assert.deepStrictEqual(fieldWarnings, [
      `[deploy] unknown disallowed-tools value ${shown} -- it limits no tool`,
    ]);
  });
}

for (const { label, value } of [
  { label: "a string", value: "Write Bash" },
  { label: "a list of strings", value: ["Write", "Bash(rm *)"] },
  { label: "a list with an empty item", value: ["Write", null] },
  { label: "empty", value: null },
]) {
  test(`D-RG5-04: names no disallowed-tools value that is ${label}`, () => {
    // act
    const fieldWarnings = invocationFieldWarnings(
      "deploy",
      { "disallowed-tools": value },
      "command",
    );

    // assert
    assert.deepStrictEqual(fieldWarnings, []);
  });
}
