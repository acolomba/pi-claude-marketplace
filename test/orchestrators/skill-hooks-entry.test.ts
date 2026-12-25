import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  appendSkillHooksEntry,
  liveSkillStarts,
  skillHooksDigest,
  skillHooksEntriesSinceBoundary,
} from "../../extensions/pi-claude-marketplace/orchestrators/skill-hooks-entry.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { SessionBranch } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts";

const START = {
  kind: "started",
  scope: "project",
  marketplace: "fixtures",
  plugin: "demo",
  skill: "guard",
  digest: "a".repeat(64),
} as const;

function custom(data: unknown, customType = "claude-skill-hooks"): SessionBranch[number] {
  return { type: "custom", id: "e", timestamp: "2026-12-20", parentId: null, customType, data };
}

describe("appendSkillHooksEntry", () => {
  test("appends the start under the skill hooks custom type", () => {
    // arrange
    const entries: unknown[] = [];

    // act
    appendSkillHooksEntry(
      {
        appendEntry: (type, data) => {
          entries.push({ type, data });
        },
      },
      START,
    );

    // assert
    assert.deepStrictEqual(entries, [{ type: "claude-skill-hooks", data: START }]);
  });
});

describe("skillHooksEntriesSinceBoundary", () => {
  test("reads valid entries after the last boundary in branch order", (t) => {
    // arrange
    const lines = captureDebugLog(t);
    const spent = { ...START, kind: "spent", group: 0, handler: 1, event: "PreToolUse" };
    const { digest, ...slot } = spent;
    const branch = [
      custom(START),
      custom({ kind: "boundary" }),
      custom(START),
      custom({ kind: "boundary" }),
      custom(START, "other"),
      custom(START),
      custom({ ...START, command: "private" }),
      custom({ ...START, digest: digest.slice(1) }),
      custom({ ...START, digest: "Z".repeat(64) }),
      custom(slot),
    ];

    // act
    const entries = skillHooksEntriesSinceBoundary(branch);

    // assert
    assert.deepStrictEqual(entries, [START, slot]);
    assert.deepStrictEqual(lines, Array(3).fill("[skill-hooks] invalid skill hooks entry"));
  });
});

describe("liveSkillStarts", () => {
  const owner = { scope: "project", marketplace: "fixtures", plugin: "demo" } as const;
  const removed = { ...owner, kind: "removed" } as const;
  const spent = {
    ...owner,
    kind: "spent",
    skill: "guard",
    event: "PreToolUse",
    group: 1,
    handler: 2,
  } as const;
  const live = { ...owner, skill: "guard", digest: START.digest, spent: new Set<string>() };
  const other = { ...START, skill: "other" };

  for (const { label, entries, expected } of [
    { label: "starts with no spent slots", entries: [START], expected: [live] },
    {
      label: "records the spent slot",
      entries: [START, spent],
      expected: [{ ...live, spent: new Set(["PreToolUse|1|2"]) }],
    },
    { label: "ignores a spend before a start", entries: [spent, START], expected: [live] },
    { label: "clears spent slots on restart", entries: [START, spent, START], expected: [live] },
    {
      label: "ends only the named skill",
      entries: [START, other, { ...removed, skill: "guard" }],
      expected: [{ ...live, skill: "other" }],
    },
    { label: "ends all skills of the plugin", entries: [START, other, removed], expected: [] },
    { label: "allows a start after removal", entries: [START, removed, START], expected: [live] },
    {
      label: "ignores another plugin",
      entries: [START, { ...removed, plugin: "other" }],
      expected: [live],
    },
    {
      label: "ignores another scope",
      entries: [START, { ...removed, scope: "user" }],
      expected: [live],
    },
    {
      label: "ignores another marketplace",
      entries: [START, { ...removed, marketplace: "other" }],
      expected: [live],
    },
    {
      label: "ends all starts at a boundary",
      entries: [START, other, { kind: "boundary" }],
      expected: [],
    },
  ] as const) {
    test(label, () => {
      // arrange
      const branch = [...entries];

      // act
      const starts = liveSkillStarts(branch);

      // assert
      assert.deepStrictEqual(starts, expected);
    });
  }

  test("a restart moves the skill last with its new digest and no spent slots", () => {
    // arrange
    const second = { ...START, skill: "other" };
    const latest = { ...START, digest: "b".repeat(64) };

    // act
    const starts = liveSkillStarts([START, second, latest]);

    // assert
    assert.deepStrictEqual(
      starts,
      [second, latest].map(({ scope, marketplace, plugin, skill, digest }) => ({
        scope,
        marketplace,
        plugin,
        skill,
        digest,
        spent: new Set(),
      })),
    );
  });
});

describe("skillHooksDigest", () => {
  test("the digest ignores object key order but preserves commands, matchers and array order", () => {
    // arrange
    const hook = { matcher: "Bash", command: "run" };

    // act
    const digest = skillHooksDigest([hook, 2]);

    // assert
    assert.match(digest, /^[0-9a-f]{64}$/);
    assert.equal(digest, skillHooksDigest([{ command: "run", matcher: "Bash" }, 2]));
    assert.notEqual(digest, skillHooksDigest([{ ...hook, command: "stop" }, 2]));
    assert.notEqual(digest, skillHooksDigest([{ ...hook, matcher: "Read" }, 2]));
    assert.notEqual(digest, skillHooksDigest([2, hook]));
  });

  test("values that JSON cannot encode hash as null", () => {
    // arrange
    const expected = skillHooksDigest(null);

    // act
    const digests = [undefined, 1n, Symbol("hook")].map((value) => skillHooksDigest(value));

    // assert
    assert.deepStrictEqual(digests, [expected, expected, expected]);
  });
});
