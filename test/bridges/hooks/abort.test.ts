import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { test } from "node:test";

import { withHookDeadline } from "../../../extensions/pi-claude-marketplace/bridges/hooks/abort.ts";

test("skips an operation that Pi already cancelled", async () => {
  // arrange
  const signal = AbortSignal.abort();

  // act
  const outcome = await withHookDeadline(1, signal, () => assert.fail("unexpected operation"));

  // assert
  assert.strictEqual(outcome, "cancelled");
});

for (const { seconds, milliseconds } of [
  { seconds: 0.0001, milliseconds: 1 },
  { seconds: 0.0125, milliseconds: 13 },
  { seconds: Number.MAX_VALUE, milliseconds: 2147483647 },
]) {
  test(`aborts after ${milliseconds} ms for a ${seconds} second budget`, async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const signals: AbortSignal[] = [];

    // act
    const operation = withHookDeadline(seconds, undefined, (signal) => {
      signals.push(signal);
      return new Promise<never>(() => {});
    });
    t.mock.timers.tick(milliseconds - 1);
    const before = signals[0]?.aborted;
    t.mock.timers.tick(1);
    const outcome = await operation;

    // assert
    assert.strictEqual(outcome, "timeout");
    assert.strictEqual(before, false);
    assert.strictEqual(signals[0]?.aborted, true);
  });
}

test("removes listeners and clears the timer when the operation wins", async (t) => {
  // arrange
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const caller = new AbortController();

  // act
  const signal = await withHookDeadline(1, caller.signal, (signal) => Promise.resolve(signal));
  t.mock.timers.tick(1000);

  // assert
  assert.ok(signal instanceof AbortSignal);
  assert.strictEqual(signal.aborted, false);
  assert.deepStrictEqual(getEventListeners(signal, "abort"), []);
  assert.deepStrictEqual(getEventListeners(caller.signal, "abort"), []);
});

test("keeps a caller cancellation when a late rejection follows it", async () => {
  // arrange
  const caller = new AbortController();

  // act
  const outcome = await withHookDeadline(1, caller.signal, (signal) => {
    caller.abort();
    return Promise.reject(new Error(signal.aborted ? "cancelled" : "live"));
  });

  // assert
  assert.strictEqual(outcome, "cancelled");
  assert.deepStrictEqual(getEventListeners(caller.signal, "abort"), []);
});
