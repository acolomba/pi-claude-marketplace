/**
 * @fileoverview What the harness reads about live processes on a system with
 * no `/proc`, such as macOS: each read runs the system's `ps`.
 *
 * Linux names a process's whole environment in `/proc/<pid>/environ`, and the
 * harness reads that there. macOS shows the environment of a process only when
 * its program is not a system binary, so `ps -E` gives the environment of a
 * Node process and none for a hook script that `/bin/sh` runs. A caller that
 * looks for a hook script therefore reads its command line or its process
 * group, which `ps` gives for every process.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

// Where macOS and the BSDs keep `ps`, so a lookup never depends on `PATH`.
const PS = "/bin/ps";

// The process table of a busy machine, with every environment, passes the
// default megabyte.
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;

/** One live process: its pid, then its command line and the environment `ps` shows. */
export interface ListedProcess {
  readonly pid: number;
  readonly text: string;
}

// Runs `ps` and returns what it printed. `ps` exits 1 when no process
// matches, and prints nothing then.
async function ps(args: readonly string[]): Promise<string> {
  try {
    const { stdout } = await run(PS, args, { maxBuffer: MAX_OUTPUT_BYTES });
    return stdout;
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && error.code === 1) {
      return "";
    }

    throw error;
  }
}

/**
 * Returns every live process with its command line, followed by its
 * environment where the system shows it.
 */
export async function listProcesses(): Promise<readonly ListedProcess[]> {
  const lines = (await ps(["-axww", "-E", "-o", "pid=,command="])).split("\n");
  return lines.flatMap((line) => {
    const match = /^\s*(\d+)\s(.*)$/u.exec(line);
    return match === null ? [] : [{ pid: Number(match[1]), text: match[2] ?? "" }];
  });
}

/** Returns the process group of `pid`, or nothing once the process is gone. */
export async function processGroupOf(pid: number): Promise<number | undefined> {
  const text = (await ps(["-o", "pgid=", "-p", String(pid)])).trim();
  return text === "" ? undefined : Number(text);
}

/** Returns the command line of `pid`, or nothing once the process is gone. */
export async function commandLineOf(pid: number): Promise<string | undefined> {
  const text = (await ps(["-ww", "-o", "command=", "-p", String(pid)])).trim();
  return text === "" ? undefined : text;
}
