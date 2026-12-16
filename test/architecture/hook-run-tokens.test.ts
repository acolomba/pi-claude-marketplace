/**
 * @fileoverview Pins the `{pi pid}` projection of a hook run's `CLAUDE_PID`:
 * only the exact decimal pid of a Pi that the scenario started reads as the
 * token, so a wrong pid shows as a mismatch in the runs table. Also pins the
 * projection of a hook run's `error`, whose random ids and user id read as
 * tokens.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { projectHookError, projectPiPid } from "../../features/lib/hook-run-tokens.ts";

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

test("D-RG4-03: projects every lowercase UUID of an error and the user id of a uid segment", () => {
  // act
  const projected = projectHookError(
    "/tmp/pi-subagents-uid-1000/artifacts/a46325db-8ec5-4146-be6f-76019a30c44e_out.md\n" +
      "Mission: 8be104d5-91b8-4e5e-b925-a13799871250 (failed)",
    1000,
  );

  // assert
  assert.strictEqual(
    projected,
    "/tmp/pi-subagents-uid-{uid}/artifacts/{uuid}_out.md\nMission: {uuid} (failed)",
  );
});

test("D-RG4-03: keeps an upper-case UUID and the uid of another user or a longer number", () => {
  // arrange
  const error = "A46325DB-8EC5-4146-BE6F-76019A30C44E uid-1001 uid-10000";

  // act
  const projected = projectHookError(error, 1000);

  // assert
  assert.strictEqual(projected, error);
});
