import assert from "node:assert/strict";
import { test } from "node:test";

import { invocationFieldWarnings } from "../../extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts";

interface WarningRow {
  readonly behavior: string;
  readonly frontmatter: Readonly<Record<string, unknown>>;
  readonly warnings: readonly string[];
}

const DROPPED_ROWS: readonly WarningRow[] = [
  {
    behavior: "lists the unhonored fields and leaves allowed-tools out",
    frontmatter: {
      name: "greet",
      description: "Greets.",
      model: "x",
      "allowed-tools": "Bash",
      hooks: {},
    },
    warnings: ["[greet] dropped fields: model, hooks"],
  },
  {
    behavior:
      "lists the six unhonored fields in frontmatter key order, without effort and disallowed-tools",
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
    warnings: ["[greet] dropped fields: paths, background, hooks, context, model, agent"],
  },
  {
    behavior: "lists model alone beside effort and disallowed-tools",
    frontmatter: { model: "opus", effort: "high", "disallowed-tools": "Bash" },
    warnings: ["[greet] dropped fields: model"],
  },
  {
    behavior: "gives no warning for effort and disallowed-tools, which apply during the run",
    frontmatter: { effort: "high", "disallowed-tools": "Bash" },
    warnings: [],
  },
  {
    behavior: "gives no warning for fields Pi reads or the bridge honors",
    frontmatter: {
      arguments: "a b",
      shell: "bash",
      "user-invocable": false,
      "argument-hint": "x",
      "disable-model-invocation": true,
    },
    warnings: [],
  },
  {
    behavior: "gives no warning for empty frontmatter",
    frontmatter: {},
    warnings: [],
  },
];

for (const { behavior, frontmatter, warnings } of DROPPED_ROWS) {
  test(`D-CF1-05: ${behavior}`, () => {
    // arrange
    const expectedWarnings = warnings;

    // act
    const fieldWarnings = invocationFieldWarnings("greet", frontmatter);

    // assert
    assert.deepStrictEqual(fieldWarnings, expectedWarnings);
  });
}

test("D-CF1-05: ignores an unhonored field that only the prototype carries", () => {
  // arrange
  const frontmatter: Record<string, unknown> = {};
  Object.setPrototypeOf(frontmatter, { model: "x" });

  // act
  const fieldWarnings = invocationFieldWarnings("greet", frontmatter);

  // assert
  assert.deepStrictEqual(fieldWarnings, []);
});

const LONG_EFFORT = "abcdefghij".repeat(7);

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
    const fieldWarnings = invocationFieldWarnings("review", frontmatter);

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
    const fieldWarnings = invocationFieldWarnings("review", frontmatter);

    // assert
    assert.deepStrictEqual(fieldWarnings, []);
  });
}

test("D-RG5-06: gives the dropped-fields line first and the effort line second", () => {
  // act
  const fieldWarnings = invocationFieldWarnings("review", { effort: "turbo", model: "opus" });

  // assert
  assert.deepStrictEqual(fieldWarnings, [
    "[review] dropped fields: model",
    `[review] unknown effort value "turbo" -- the session's thinking level applies`,
  ]);
});

test("D-RG5-06: ignores an effort value that only the prototype carries", () => {
  // arrange
  const frontmatter: Record<string, unknown> = {};
  Object.setPrototypeOf(frontmatter, { effort: "turbo" });

  // act
  const fieldWarnings = invocationFieldWarnings("review", frontmatter);

  // assert
  assert.deepStrictEqual(fieldWarnings, []);
});

test("D-RG5-06: gives the same lines on every call and leaves the frontmatter as it was", () => {
  // arrange
  const frontmatter = { model: "opus", effort: ["high"] };

  // act
  const first = invocationFieldWarnings("review", frontmatter);
  const second = invocationFieldWarnings("review", frontmatter);

  // assert
  assert.deepStrictEqual(first, [
    "[review] dropped fields: model",
    "[review] unknown effort value a list -- the session's thinking level applies",
  ]);
  assert.deepStrictEqual(second, first);
  assert.deepStrictEqual(frontmatter, { model: "opus", effort: ["high"] });
});
