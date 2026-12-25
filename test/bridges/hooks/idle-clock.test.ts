import assert from "node:assert/strict";
import test from "node:test";

import { createIdleClock } from "../../../extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts";

import type {
  IdleClock,
  IdleTimer,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts";

interface StartedTimer {
  readonly fire: () => void;
  readonly delayMs: number;
  cancelled: boolean;
}

// One clock with a timer that records each start and each cancel, a
// background-run flag the case sets, and a count of the fires.
interface ClockUnderTest {
  readonly clock: IdleClock;
  readonly timers: StartedTimer[];
  readonly fires: () => number;
  readonly setBackgroundRunning: (running: boolean) => void;
}

function clockUnderTest(): ClockUnderTest {
  const timers: StartedTimer[] = [];
  let fireCount = 0;
  let backgroundRunning = false;
  const timer: IdleTimer = (fire, delayMs) => {
    const started: StartedTimer = { fire, delayMs, cancelled: false };
    timers.push(started);
    return () => {
      started.cancelled = true;
    };
  };

  const clock = createIdleClock({
    delayMs: 500,
    timer,
    backgroundRunning: () => backgroundRunning,
    onFire: () => {
      fireCount += 1;
    },
  });
  return {
    clock,
    timers,
    fires: () => fireCount,
    setBackgroundRunning: (running) => {
      backgroundRunning = running;
    },
  };
}

function timerStates(timers: readonly StartedTimer[]): Array<[number, boolean]> {
  return timers.map(({ delayMs, cancelled }) => [delayMs, cancelled]);
}

function fireTimer(timers: readonly StartedTimer[], index: number): void {
  const started = timers[index];
  if (started === undefined) {
    throw new Error(`no timer ${index.toString()}`);
  }

  started.fire();
}

test("D-RG9-01: constructing a clock starts no timer", () => {
  // arrange
  const { timers, fires } = clockUnderTest();

  // act
  const started = timerStates(timers);

  // assert
  assert.deepStrictEqual(started, []);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: a run end with no background run starts one timer of the delay", () => {
  // arrange
  const { clock, timers, fires } = clockUnderTest();

  // act
  clock.runEnded();

  // assert
  assert.deepStrictEqual(timerStates(timers), [[500, false]]);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: a run end while a background run is running holds the clock with no timer", () => {
  // arrange
  const { clock, timers, setBackgroundRunning } = clockUnderTest();
  setBackgroundRunning(true);

  // act
  clock.runEnded();

  // assert
  assert.deepStrictEqual(timerStates(timers), []);
});

test("D-RG9-01: the timer's fire with no background run calls onFire once and leaves the clock idle", () => {
  // arrange
  const { clock, timers, fires } = clockUnderTest();
  clock.runEnded();

  // act
  fireTimer(timers, 0);
  fireTimer(timers, 0);
  clock.backgroundIdle();

  // assert
  assert.strictEqual(fires(), 1);
  assert.deepStrictEqual(timerStates(timers), [[500, false]]);
});

test("D-RG9-01: the timer's fire while a background run is announced holds the clock and calls no onFire", () => {
  // arrange
  const { clock, timers, fires, setBackgroundRunning } = clockUnderTest();
  clock.runEnded();
  setBackgroundRunning(true);

  // act
  fireTimer(timers, 0);
  setBackgroundRunning(false);
  clock.backgroundIdle();
  fireTimer(timers, 1);

  // assert
  assert.strictEqual(fires(), 1);
  assert.deepStrictEqual(timerStates(timers), [
    [500, false],
    [500, false],
  ]);
});

test("D-RG9-01: the last background run's end starts a timer from a held clock", () => {
  // arrange
  const { clock, timers, fires, setBackgroundRunning } = clockUnderTest();
  setBackgroundRunning(true);
  clock.runEnded();
  setBackgroundRunning(false);

  // act
  clock.backgroundIdle();

  // assert
  assert.deepStrictEqual(timerStates(timers), [[500, false]]);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: the last background run's end while the timer waits starts a fresh timer and cancels the old one", () => {
  // arrange
  const { clock, timers, fires } = clockUnderTest();
  clock.runEnded();

  // act
  clock.backgroundIdle();
  fireTimer(timers, 0);

  // assert
  assert.deepStrictEqual(timerStates(timers), [
    [500, true],
    [500, false],
  ]);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: the last background run's end before any run end starts no timer", () => {
  // arrange
  const { clock, timers } = clockUnderTest();

  // act
  clock.backgroundIdle();

  // assert
  assert.deepStrictEqual(timerStates(timers), []);
});

test("D-RG9-01: the last background run's end after a stop starts no timer", () => {
  // arrange
  const { clock, timers, setBackgroundRunning } = clockUnderTest();
  setBackgroundRunning(true);
  clock.runEnded();
  clock.stop();

  // act
  clock.backgroundIdle();

  // assert
  assert.deepStrictEqual(timerStates(timers), []);
});

test("D-RG9-01: a cancel while the timer waits cancels it, and a later background end starts none", () => {
  // arrange
  const { clock, timers, fires } = clockUnderTest();
  clock.runEnded();

  // act
  clock.cancel();
  fireTimer(timers, 0);
  clock.backgroundIdle();

  // assert
  assert.deepStrictEqual(timerStates(timers), [[500, true]]);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: a cancel while a background run holds the clock ends that run's wait, so its end starts no timer", () => {
  // arrange
  const { clock, timers, fires, setBackgroundRunning } = clockUnderTest();
  setBackgroundRunning(true);
  clock.runEnded();

  // act
  clock.cancel();
  setBackgroundRunning(false);
  clock.backgroundIdle();

  // assert
  assert.deepStrictEqual(timerStates(timers), []);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: a cancel after a stop leaves the clock stopped", () => {
  // arrange
  const { clock, timers } = clockUnderTest();
  clock.stop();

  // act
  clock.cancel();
  clock.runEnded();

  // assert
  assert.deepStrictEqual(timerStates(timers), []);
});

test("D-RG9-01: a stop cancels the waiting timer, and every later call does nothing", () => {
  // arrange
  const { clock, timers, fires } = clockUnderTest();
  clock.runEnded();

  // act
  clock.stop();
  fireTimer(timers, 0);
  clock.runEnded();
  clock.backgroundIdle();
  clock.cancel();
  clock.stop();

  // assert
  assert.deepStrictEqual(timerStates(timers), [[500, true]]);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: a second run end cancels the first timer and starts a new one", () => {
  // arrange
  const { clock, timers, fires } = clockUnderTest();
  clock.runEnded();

  // act
  clock.runEnded();
  fireTimer(timers, 0);

  // assert
  assert.deepStrictEqual(timerStates(timers), [
    [500, true],
    [500, false],
  ]);
  assert.strictEqual(fires(), 0);
});

test("D-RG9-01: a run end while the timer waits and a background run is running cancels the timer and holds", () => {
  // arrange
  const { clock, timers, fires, setBackgroundRunning } = clockUnderTest();
  clock.runEnded();
  setBackgroundRunning(true);

  // act
  clock.runEnded();
  fireTimer(timers, 0);

  // assert
  assert.deepStrictEqual(timerStates(timers), [[500, true]]);
  assert.strictEqual(fires(), 0);
});
