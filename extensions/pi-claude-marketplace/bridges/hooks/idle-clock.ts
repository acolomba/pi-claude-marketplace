// bridges/hooks/idle-clock.ts
//
// The clock that decides when the idle Notification hooks run (D-RG9-01). A
// run's end starts one timer of the delay; when it fires, the clock calls
// `onFire` once. Constructing a clock starts no timer.
//
// A run that ends while a background child runs holds the clock with no
// timer. The end of the last child starts the delay from that end, and a fire
// while a child runs holds the clock again. A child that never ends holds it
// for the rest of the load, so no hook runs.
//
// A cancel (a user action) ends the wait for that run, also while a child
// holds the clock, so the child's later end starts nothing. A stop
// (`session_shutdown`) ends the clock for the rest of the load.

/** Starts one timer that calls `fire` after `delayMs`, and returns its cancel. */
export type IdleTimer = (fire: () => void, delayMs: number) => () => void;

/** The idle wait after a run, which its owner tells what happens (D-RG9-01). */
export interface IdleClock {
  /** A run ended and may arm the clock. */
  readonly runEnded: () => void;
  /** The last running background child ended. */
  readonly backgroundIdle: () => void;
  /** The user acted: the clock waits for no notice until the next run end. */
  readonly cancel: () => void;
  /** The session ends: every later call does nothing. */
  readonly stop: () => void;
}

type IdleState = "idle" | "held" | "waiting" | "stopped";

/** Creates an idle clock that calls `onFire` when a wait ends (D-RG9-01). */
export function createIdleClock(options: {
  readonly delayMs: number;
  readonly timer: IdleTimer;
  readonly backgroundRunning: () => boolean;
  readonly onFire: () => void;
}): IdleClock {
  let state: IdleState = "idle";
  let cancelTimer: (() => void) | undefined;
  // The number of the timer that may fire. A clear moves it on, so a timer
  // that was replaced or cancelled does nothing if its callback still runs.
  let timerNumber = 0;

  // A caller that ends a wait sets the new state first, so a cancel that
  // throws leaves the clock in that state with no timer that may fire.
  function clearTimer(): void {
    timerNumber += 1;
    const cancel = cancelTimer;
    cancelTimer = undefined;
    cancel?.();
  }

  function fire(timerId: number): void {
    if (timerId !== timerNumber || state !== "waiting") {
      return;
    }

    cancelTimer = undefined;
    if (options.backgroundRunning()) {
      state = "held";
      return;
    }

    state = "idle";
    options.onFire();
  }

  function startTimer(): void {
    clearTimer();
    const timerId = timerNumber;
    cancelTimer = options.timer(() => {
      fire(timerId);
    }, options.delayMs);
    state = "waiting";
  }

  return {
    runEnded: () => {
      if (state === "stopped") {
        return;
      }

      if (options.backgroundRunning()) {
        state = "held";
        clearTimer();
        return;
      }

      startTimer();
    },
    backgroundIdle: () => {
      if (state === "held" || state === "waiting") {
        startTimer();
      }
    },
    cancel: () => {
      if (state !== "stopped") {
        state = "idle";
      }

      clearTimer();
    },
    stop: () => {
      state = "stopped";
      clearTimer();
    },
  };
}
