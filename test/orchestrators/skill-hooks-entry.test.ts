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
  test("a restart moves the skill last with its new digest and no spent slots", () => {
    // arrange
    const second = { ...START, skill: "other" };
    const latest = { ...START, digest: "b".repeat(64) };

    // act
    const starts = liveSkillStarts([START, second, latest, { kind: "boundary" }]);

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
