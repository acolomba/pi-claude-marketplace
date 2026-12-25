import assert from "node:assert/strict";
import test from "node:test";

import { CLAUDE_MODEL_NAME_LIST } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts";
import { matchersMatchingNoName } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/name-verdicts.ts";

// A pattern whose test of the names backtracks for longer than any time limit.
const NEVER_ENDS = "(.*.*)*X";

function modelNameMatchersSelectingNoName(matchers: readonly string[]): readonly string[] {
  return matchersMatchingNoName([{ names: CLAUDE_MODEL_NAME_LIST, matchers }]).flatMap(
    ({ selectingNoName }) => [...selectingNoName],
  );
}

test("D-RG9-03: lists each matcher that can select no name of its list, and no other", () => {
  // arrange
  const matchers = [
    "permission_prompt",
    "idle_prompt",
    "*",
    "",
    "idle_prompt|permission_prompt",
    "idle_(",
    "idle_.*",
    "perm.*",
  ];

  // act
  const lists = matchersMatchingNoName([{ names: ["idle_prompt"], matchers }]);

  // assert
  assert.deepStrictEqual(lists, [
    {
      names: ["idle_prompt"],
      matchers,
      selectingNoName: new Set(["permission_prompt", "idle_(", "perm.*"]),
    },
  ]);
});

test("D-RG9-03: tests each list against its own names and keeps its own fields, in input order", () => {
  // arrange
  const modelNames = {
    event: "PostModelSwitch",
    names: CLAUDE_MODEL_NAME_LIST,
    matchers: ["idle_prompt", "opus.*"],
  };
  const notificationTypes = {
    event: "Notification",
    names: ["idle_prompt"],
    matchers: ["idle_prompt", "opus.*"],
  };

  // act
  const lists = matchersMatchingNoName([modelNames, notificationTypes]);

  // assert
  assert.deepStrictEqual(lists, [
    { ...modelNames, selectingNoName: new Set(["idle_prompt"]) },
    { ...notificationTypes, selectingNoName: new Set(["opus.*"]) },
  ]);
});

test("D-RG3-02: a pattern that never ends leaves the later patterns of every list without a verdict", () => {
  // arrange
  const modelNames = { names: CLAUDE_MODEL_NAME_LIST, matchers: ["gpt-5.*", NEVER_ENDS, "x.*"] };
  const notificationTypes = { names: ["idle_prompt"], matchers: ["perm.*", "opus"] };

  // act
  const lists = matchersMatchingNoName([modelNames, notificationTypes]);

  // assert
  assert.deepStrictEqual(lists, [
    { ...modelNames, selectingNoName: new Set(["gpt-5.*"]) },
    { ...notificationTypes, selectingNoName: new Set(["opus"]) },
  ]);
});

test("D-RG3-02: no list gives no result", () => {
  // act
  const lists = matchersMatchingNoName([]);

  // assert
  assert.deepStrictEqual(lists, []);
});

for (const [matcher, expected] of [
  ["", false],
  ["*", false],
  ["claude-opus-4-6", false],
  ["opus|claude-opus-4-6", false],
  ["claude-opus-4-[0-9]", false],
  ["claude-3-haiku", false],
  ["claude-opus-4-0", false],
  ["opus", true],
  ["Claude-Opus-4-6", true],
  ["us.anthropic.claude-opus-4-6-v1", true],
  ["gpt-5.*", true],
  ["claude-(opus", true],
] as const) {
  test(`D-RG3-02: ${expected ? "lists" : "leaves out"} the model-name matcher "${matcher}"`, () => {
    // arrange

    // act
    const matchesNone = modelNameMatchersSelectingNoName([matcher]).includes(matcher);

    // assert
    assert.strictEqual(matchesNone, expected);
  });
}

test("D-RG3-02: a pattern after one that never ends has no verdict and is left out", () => {
  // arrange
  const matchers = [NEVER_ENDS, "gpt-5.*"];

  // act
  const matchesNone = modelNameMatchersSelectingNoName(matchers);

  // assert
  assert.deepStrictEqual([...matchesNone], []);
});

test("D-RG3-02: a pattern that matches no name before one that never ends is still listed", () => {
  // arrange
  const matchers = ["gpt-5.*", NEVER_ENDS];

  // act
  const matchesNone = modelNameMatchersSelectingNoName(matchers);

  // assert
  assert.deepStrictEqual([...matchesNone], ["gpt-5.*"]);
});

test("D-RG3-02: an exact matcher and an invalid pattern after one that never ends are still listed", () => {
  // arrange
  const matchers = [NEVER_ENDS, "opus", "claude-(opus"];

  // act
  const matchesNone = modelNameMatchersSelectingNoName(matchers);

  // assert
  assert.deepStrictEqual([...matchesNone].sort(), ["claude-(opus", "opus"]);
});

test("D-RG3-02: each of many ordinary patterns gets its own verdict", () => {
  // arrange
  const matchers = Array.from({ length: 200 }, (_, index) =>
    index % 2 === 0 ? `gpt-${index}.*` : `^claude-(opus|sonnet)|x${index}`,
  );

  // act
  const matchesNone = modelNameMatchersSelectingNoName(matchers);

  // assert
  assert.deepStrictEqual(
    [...matchesNone],
    matchers.filter((_, index) => index % 2 === 0),
  );
});

test("T-03-27: a pattern whose test throws has no verdict, and the patterns around it are still tested", () => {
  // arrange
  const tooLarge = `${"a".repeat(50_000)}.`;
  const matchers = ["gpt-5.*", tooLarge, "claude-opus-4-[0-9]", "gemini-.*"];

  // act
  const matchesNone = modelNameMatchersSelectingNoName(matchers);

  // assert
  assert.deepStrictEqual([...matchesNone], ["gpt-5.*", "gemini-.*"]);
});
