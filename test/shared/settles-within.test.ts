import assert from "node:assert/strict";
import { test } from "node:test";

import { settlesWithin } from "../../extensions/pi-claude-marketplace/shared/settles-within.ts";

const LIMIT_MS = 10_000;

/** How many timers keep this process alive now. */
function liveTimers(): number {
  return process.getActiveResourcesInfo().filter((resource) => resource === "Timeout").length;
}

test("answers true for a promise that settles, and leaves no timer", async () => {
  // arrange
  const before = liveTimers();

  // act
  const settled = await settlesWithin(Promise.resolve("done"), LIMIT_MS);

  // assert
  assert.strictEqual(settled, true);
  assert.strictEqual(liveTimers(), before);
});

test("rejects with the reason of a promise that rejects, and leaves no timer", async () => {
  // arrange
  const before = liveTimers();
  const reason = new Error("the work failed");

  // act
  const settled = settlesWithin(Promise.reject(reason), LIMIT_MS);

  // assert
  await assert.rejects(settled, reason);
  assert.strictEqual(liveTimers(), before);
});

test("answers false at the limit for a promise that does not settle, and not before", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const answers: boolean[] = [];
  const waiting = settlesWithin(new Promise(() => undefined), LIMIT_MS).then((settled) => {
    answers.push(settled);
  });

  // act
  t.mock.timers.tick(LIMIT_MS - 1);
  await Promise.resolve();
  const beforeTheLimit = [...answers];
  t.mock.timers.tick(1);
  await waiting;

  // assert
  assert.deepStrictEqual([beforeTheLimit, answers], [[], [false]]);
});
