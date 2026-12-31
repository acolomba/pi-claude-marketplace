import assert from "node:assert/strict";
import { test } from "node:test";

import {
  forkBackgroundLine,
  forkFrontmatterOf,
  forkLane,
  forkToolText,
  skillForkTask,
} from "../../extensions/pi-claude-marketplace/domain/fork-plan.ts";

for (const { label, frontmatter } of [
  { label: "no context key", frontmatter: { name: "review" } },
  { label: "the context inline", frontmatter: { context: "inline" } },
  { label: "the context Fork", frontmatter: { context: "Fork" } },
  { label: "the context fork with blanks", frontmatter: { context: " fork " } },
  { label: "a list context", frontmatter: { context: ["fork"] } },
  {
    label: "only an inherited context",
    frontmatter: Object.create({ context: "fork" }) as Record<string, unknown>,
  },
]) {
  test(`FMRUN-04: a frontmatter with ${label} asks for no fork`, () => {
    // act
    const fork = forkFrontmatterOf(frontmatter);

    // assert
    assert.strictEqual(fork, undefined);
  });
}

for (const { label, background, waits } of [
  { label: "false", background: false, waits: true },
  { label: "the word false", background: "false", waits: true },
  { label: "the word no", background: "no", waits: true },
  { label: "true", background: true, waits: false },
  { label: "the word False", background: "False", waits: true },
  { label: "the word off", background: "off", waits: true },
  { label: "the word No", background: "No", waits: true },
  { label: "a quoted zero", background: "0", waits: true },
  { label: "zero", background: 0, waits: true },
]) {
  test(`D-RG6-01: a fork whose background is ${label} ${waits ? "waits" : "does not wait"}`, () => {
    // act
    const fork = forkFrontmatterOf({ context: "fork", background });

    // assert
    assert.deepStrictEqual(fork, { agent: undefined, waits });
  });
}

test("D-RG6-01: a fork with no background key does not wait", () => {
  // act
  const fork = forkFrontmatterOf({ context: "fork" });

  // assert
  assert.deepStrictEqual(fork, { agent: undefined, waits: false });
});

test("D-RG6-01: an inherited background key does not make a fork wait", () => {
  // arrange
  const frontmatter = Object.create({ background: false }) as Record<string, unknown>;
  frontmatter.context = "fork";

  // act
  const fork = forkFrontmatterOf(frontmatter);

  // assert
  assert.deepStrictEqual(fork, { agent: undefined, waits: false });
});

for (const { label, frontmatter, namesModel } of [
  { label: "no model", frontmatter: { context: "fork" }, namesModel: undefined },
  { label: "a model", frontmatter: { context: "fork", model: "opus" }, namesModel: true },
  { label: "inherit", frontmatter: { context: "fork", model: "inherit" }, namesModel: true },
  { label: "an empty model", frontmatter: { context: "fork", model: "" }, namesModel: true },
  {
    label: "a model without a value",
    frontmatter: { context: "fork", model: null },
    namesModel: true,
  },
]) {
  test(`D-CPL4-04: a fork with ${label} ${namesModel === true ? "names" : "does not name"} a model`, () => {
    // act
    const fork = forkFrontmatterOf(frontmatter);

    // assert
    assert.strictEqual(fork?.namesModel, namesModel);
  });
}

for (const { label, agent, kept } of [
  { label: "a name", agent: "Explore", kept: "Explore" },
  { label: "a name with blanks, as written", agent: " Plan ", kept: " Plan " },
  { label: "an empty name", agent: "", kept: undefined },
  { label: "a number", agent: 7, kept: undefined },
]) {
  test(`D-RG6-05: a fork whose agent is ${label} keeps ${String(kept)}`, () => {
    // act
    const fork = forkFrontmatterOf({ context: "fork", agent, background: false });

    // assert
    assert.deepStrictEqual(fork, { agent: kept, waits: true });
  });
}

test("D-RG6-05: an inherited agent key names no agent", () => {
  // arrange
  const frontmatter = Object.create({ agent: "Explore" }) as Record<string, unknown>;
  frontmatter.context = "fork";

  // act
  const fork = forkFrontmatterOf(frontmatter);

  // assert
  assert.deepStrictEqual(fork, { agent: undefined, waits: false });
});

for (const { mode, waits, lane } of [
  { mode: "print", waits: false, lane: "wait" },
  { mode: "json", waits: false, lane: "wait" },
  { mode: "tui", waits: true, lane: "wait" },
  { mode: "rpc", waits: true, lane: "wait" },
  { mode: "tui", waits: false, lane: "background" },
  { mode: "rpc", waits: false, lane: "background" },
] as const) {
  test(`D-RG6-02: a fork that ${waits ? "waits" : "does not wait"} in ${mode} mode runs in the ${lane} lane`, () => {
    // act
    const chosen = forkLane({ agent: undefined, waits }, mode, false);

    // assert
    assert.strictEqual(chosen, lane);
  });
}

for (const mode of ["tui", "rpc", "json", "print"] as const) {
  test(`D-RG6-02: a background fork whose skill still runs in ${mode} mode waits`, () => {
    // act
    const chosen = forkLane({ agent: undefined, waits: false }, mode, true);

    // assert
    assert.strictEqual(chosen, "wait");
  });
}

test("FMRUN-04: the task is the skill's directory line, a blank line, and the body", () => {
  // act
  const task = skillForkTask("/s/d", "do it");

  // assert
  assert.strictEqual(task, "Base directory for this skill: /s/d\n\ndo it");
});

test("FMRUN-04: an empty body leaves the directory line and the blank line", () => {
  // act
  const task = skillForkTask("/s/d", "");

  // assert
  assert.strictEqual(task, "Base directory for this skill: /s/d\n\n");
});

test("D-RG6-01: a completed fork's tool text is Claude Code's forked execution text with the result", () => {
  // act
  const shown = forkToolText("demo:fork", { kind: "result", status: "completed", text: "x" });

  // assert
  assert.deepStrictEqual(shown, {
    text: 'Skill "demo:fork" completed (forked execution).\n\nResult:\nx',
    isError: false,
  });
});

for (const { status, text } of [
  { status: "failed", text: "The child failed." },
  { status: "cancelled", text: "[Request interrupted by user]" },
] as const) {
  test(`D-RG6-01: a ${status} fork's tool text is its end's text as an error`, () => {
    // act
    const shown = forkToolText("demo:fork", { kind: "result", status, text });

    // assert
    assert.deepStrictEqual(shown, { text, isError: true });
  });
}

// Claude Code's refusal of demo:fork, with its em dash escaped because the
// fix-unicode-dashes hook rewrites a literal one.
const DEMO_FORK_REFUSAL =
  "Skill demo:fork is already executing in this forked context \u2014 you are the subagent " +
  "running it. Execute the instructions in the skill body directly instead of re-invoking " +
  "the Skill tool.";

test("D-RG6-06: a refused fork's tool text is Claude Code's refusal of the skill as an error", () => {
  // act
  const shown = forkToolText("demo:fork", { kind: "refused" });

  // assert
  assert.deepStrictEqual(shown, { text: DEMO_FORK_REFUSAL, isError: true });
});

test("D-RG6-02: a background fork's line names the run by its async id", () => {
  // act
  const line = forkBackgroundLine("abc");

  // assert
  assert.strictEqual(line, "Running in the background as abc");
});

test("D-RG6-02: a launched fork's tool text is Claude Code's background text with the async id", () => {
  // act
  const shown = forkToolText("demo:scan", { kind: "launched", asyncId: "abc" });

  // assert
  assert.deepStrictEqual(shown, {
    text:
      'Skill "demo:scan" launched (forked execution, running in the background).\n\n' +
      "Running in the background as abc",
    isError: false,
  });
});
