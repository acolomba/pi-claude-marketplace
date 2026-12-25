/**
 * @fileoverview The harness directory of a profile Pi, and the logs its
 * stand-ins keep there.
 *
 * A stand-in of a profile Pi, such as the scripted model, appends one JSON
 * line per event to `<harness dir>/<name>.jsonl`, and a stand-in process
 * writes its pid to `<harness dir>/<name>-<pid>.pid`. The harness directory
 * lies inside the sandbox home, so the `Before()` that empties the sandbox
 * empties it too (HAR-05). A model turn keeps the lines each log gained during
 * the turn (HAR-03), and the release of a profile Pi checks, after Pi stops,
 * that every process a pid file names is gone within a bounded wait.
 */

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const LOG_SUFFIX = ".jsonl";
const PID_SUFFIX = ".pid";

// How long the stand-in check waits for the stand-ins to exit after Pi stops.
// The margin covers a loaded CI runner, as the shared Pi's reset does.
const STAND_IN_EXIT_TIMEOUT_MS = 10_000;
const PROCESS_EXIT_POLL_MS = 50;

// A stand-in writes each line with one append, so a read sees a line half
// written only for a moment; a second covers a loaded CI runner. A line still
// unfinished after it fails the read.
const PARTIAL_LINE_WAIT_MS = 1_000;
const PARTIAL_LINE_POLL_MS = 10;

/** Returns the harness directory of the sandbox home `home`: `<home>/harness`. */
export function harnessDirectory(home: string): string {
  return path.join(home, "harness");
}

async function logNames(directory: string): Promise<string[]> {
  return (await readdir(directory)).filter((name) => name.endsWith(LOG_SUFFIX)).sort();
}

// A stand-in appends whole lines, each ending in a newline. A read can see a
// line whose write has not finished: `partial` says whether the text holds
// one after its last newline, and `complete` holds the lines before it.
interface LogText {
  readonly complete: readonly string[];
  readonly partial: boolean;
}

async function logText(file: string): Promise<LogText> {
  const text = await readFile(file, "utf8");
  const end = text.lastIndexOf("\n") + 1;
  return {
    complete: text
      .slice(0, end)
      .split("\n")
      .filter((line) => line !== ""),
    partial: end < text.length,
  };
}

/**
 * Returns the line count of every `*.jsonl` log in `directory`, by file name.
 * A line whose write has not finished counts, because its write began before
 * this read, so the lines a later read gains leave it out.
 */
export async function readLogLengths(directory: string): Promise<ReadonlyMap<string, number>> {
  const names = await logNames(directory);
  const lengths = await Promise.all(
    names.map(async (name) => {
      const { complete, partial } = await logText(path.join(directory, name));
      return complete.length + (partial ? 1 : 0);
    }),
  );
  return new Map(names.map((name, index) => [name, lengths[index] ?? 0]));
}

// The complete lines of `file` once the line that its first read saw
// unfinished, if any, has finished. Later lines that this wait sees come
// along, and the next `readLogLengths()` counts them, so no line is counted
// twice. Fails when that line is still unfinished after `PARTIAL_LINE_WAIT_MS`.
async function finishedLogLines(file: string): Promise<readonly string[]> {
  const first = await logText(file);
  const deadline = Date.now() + PARTIAL_LINE_WAIT_MS;
  let { complete } = first;
  while (first.partial && complete.length <= first.complete.length) {
    assert.ok(Date.now() < deadline, `${file} ends in a line whose write never finished`);
    await delay(PARTIAL_LINE_POLL_MS);
    ({ complete } = await logText(file));
  }

  return complete;
}

/**
 * Returns the lines every `*.jsonl` log in `directory` gained since `lengths`
 * was read, each parsed as JSON, by file name. A log that `lengths` does not
 * name gained all its lines. A log that gained no line is left out. A line
 * whose write began before this read belongs to the lines it returns, as
 * `readLogLengths()` counts it: the read waits a bounded time for that line
 * to finish, and fails when it does not, so the line lands in exactly one
 * turn.
 */
export async function readLogLinesSince(
  directory: string,
  lengths: ReadonlyMap<string, number>,
): Promise<ReadonlyMap<string, readonly unknown[]>> {
  const gained = await Promise.all(
    (await logNames(directory)).map(async (name): Promise<[string, unknown[]]> => {
      const complete = await finishedLogLines(path.join(directory, name));
      const added = complete.slice(lengths.get(name) ?? 0).map((line): unknown => JSON.parse(line));
      return [name, added];
    }),
  );
  return new Map(gained.filter(([, lines]) => lines.length > 0));
}

// How often a wait for log lines reads the logs again.
const LOG_POLL_MS = 50;

/**
 * Reads the lines the logs of `directory` gained since `lengths`, as
 * `readLogLinesSince()` does, until `finished` accepts them, and returns
 * them. Fails with `what` when `timeoutMs` passes first.
 */
export async function waitForLogLines(
  directory: string,
  lengths: ReadonlyMap<string, number>,
  finished: (logs: ReadonlyMap<string, readonly unknown[]>) => boolean,
  what: string,
  timeoutMs: number,
): Promise<ReadonlyMap<string, readonly unknown[]>> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const logs = await readLogLinesSince(directory, lengths);
    if (finished(logs)) {
      return logs;
    }

    assert.ok(Date.now() < deadline, what);
    await delay(LOG_POLL_MS);
  }
}

// The `*.jsonl` logs in `directory` whose last line has no newline.
async function logsWithPartialLine(directory: string): Promise<string[]> {
  const names = await logNames(directory);
  const texts = await Promise.all(names.map((name) => logText(path.join(directory, name))));
  return names.filter((_name, index) => texts[index]?.partial === true);
}

/** Returns whether the process `pid` still exists. */
export function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error: unknown) {
    // EPERM means the process exists but belongs to another user.
    return !(error instanceof Error && "code" in error && error.code === "ESRCH");
  }
}

/** Waits at most `timeoutMs` for `pids` to end, and returns those that still run. */
export async function awaitProcessExits(
  pids: readonly number[],
  timeoutMs: number,
): Promise<readonly number[]> {
  const deadline = Date.now() + timeoutMs;
  let running = pids.filter((pid) => isRunning(pid));
  while (running.length > 0 && Date.now() < deadline) {
    await delay(PROCESS_EXIT_POLL_MS);
    running = running.filter((pid) => isRunning(pid));
  }

  return running;
}

/** One pid file in a harness directory: its name and the pid it holds. */
export interface PidFile {
  readonly file: string;
  readonly pid: number;
}

/** Returns the text of `file`, or nothing when the file does not exist. */
export async function readTextIfPresent(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8");
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }

    throw error;
  }
}

/**
 * Reads each pid file in `directory` whose name `accepts` takes, in name
 * order. A process removes its pid file when it exits, so a file that is gone
 * between the listing and the read is left out: its process has exited.
 */
export async function readPidFiles(
  directory: string,
  accepts: (name: string) => boolean,
): Promise<readonly PidFile[]> {
  const names = (await readdir(directory)).filter(accepts).sort();
  const texts = await Promise.all(
    names.map((name) => readTextIfPresent(path.join(directory, name))),
  );
  return names.flatMap((file, index) => {
    const text = texts[index];
    return text === undefined ? [] : [{ file, pid: Number(text.trim()) }];
  });
}

// A pid that is not an integer names no process to watch, so it counts as running.
function stillRunning(standIns: readonly PidFile[]): PidFile[] {
  return standIns.filter(({ pid }) => !Number.isInteger(pid) || isRunning(pid));
}

/**
 * Asserts that every process a `*.pid` file in `directory` names has exited,
 * so a stand-in that outlived its profile Pi fails the scenario (HAR-05).
 * Each file holds one pid. The check reads the files once, through
 * `readPidFiles()`, then waits up to `STAND_IN_EXIT_TIMEOUT_MS` for the
 * processes to exit, because a stand-in that Pi stopped tracking exits only
 * when its stdin closes, a moment after Pi exits (P2-DC-77). A process that
 * still runs after the wait fails the scenario. So does a `*.jsonl` log that
 * does not end in a newline: no stand-in is left to finish its last line, and
 * no later read of the scenario would report it.
 */
export async function assertStandInsStopped(directory: string): Promise<void> {
  const standIns = await readPidFiles(directory, (name) => name.endsWith(PID_SUFFIX));
  const deadline = Date.now() + STAND_IN_EXIT_TIMEOUT_MS;
  let running = stillRunning(standIns);
  while (running.length > 0 && Date.now() < deadline) {
    await delay(PROCESS_EXIT_POLL_MS);
    running = stillRunning(running);
  }

  assert.deepStrictEqual(running, [], "these stand-in processes outlived the profile Pi");
  assert.deepStrictEqual(
    await logsWithPartialLine(directory),
    [],
    "these stand-in logs end in a line whose write never finished",
  );
}
