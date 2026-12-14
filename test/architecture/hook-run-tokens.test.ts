/**
 * @fileoverview Pins the `{pi pid}` projection of a hook run's `CLAUDE_PID`:
 * only the exact decimal pid of a Pi that the scenario started reads as the
 * token, so a wrong pid shows as a mismatch in the runs table.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { projectPiPid } from "../../features/lib/hook-run-tokens.ts";

test("HVAR-01: projects the pid of a started Pi as {pi pid}", () => {
  // arrange
  const pids = new Set([4242, 5150]);

  // act
  const projected = [projectPiPid("4242", pids), projectPiPid("5150", pids)];

  // assert
  assert.deepStrictEqual(projected, ["{pi pid}", "{pi pid}"]);
});

test("HVAR-01: keeps the pid of a process the scenario did not start", () => {
  // arrange
  const pids = new Set([4242]);

  // act
  const projected = projectPiPid("4243", pids);

  // assert
  assert.strictEqual(projected, "4243");
});

for (const value of ["+4242", "-4242", " 4242", "4242 ", "04242", "4242x", "4242.0", ""]) {
  test(`HVAR-01: keeps ${JSON.stringify(value)}, which is not the exact decimal pid`, () => {
    // arrange
    const pids = new Set([4242]);

    // act
    const projected = projectPiPid(value, pids);

    // assert
    assert.strictEqual(projected, value);
  });
}

test("HVAR-01: maps nothing when the scenario started no Pi", () => {
  // arrange
  const pids = new Set<number>();

  // act
  const projected = projectPiPid("4242", pids);

  // assert
  assert.strictEqual(projected, "4242");
});
