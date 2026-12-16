// bridges/hooks/agent-tool-source.ts
//
// D-RG4-01: whether a tool comes from pi-subagents itself, proved by where Pi
// says the tool came from and not by its name. Another extension can register
// a tool named `subagent`; such a tool keeps its own name in the hooks. The
// proof reads only the tool's own package, so it holds when a tool allowlist
// leaves pi-subagents' other tools out of Pi's tool list.
//
// A source path is pi-subagents' own when the nearest `package.json` above it
// has the name `pi-subagents`, or when it is the path Pi gives the subagent
// tool of a pi-subagents fan-out child. A source with no readable answer is
// foreign, with one debug line for each path and view, so its tool keeps its
// name. Each path is read once for one view, which lives for one bridge load,
// except after a read that failed: that answer serves only the asks that
// shared the read, and the next ask reads again.

import path from "node:path";

import { hookDebugLog } from "../../shared/debug-log.ts";

import { readFileHead } from "./bounded-read.ts";

import type { FileHead } from "./bounded-read.ts";

/** Answers whether a tool source belongs to pi-subagents (D-RG4-01). */
export interface AgentToolSource {
  /** Whether `sourcePath`, a tool's `sourceInfo.path`, is pi-subagents' own. */
  isPiSubagents(sourcePath: string): Promise<boolean>;
}

type ReadHead = (file: string, maxBytes: number) => Promise<FileHead>;

// The path Pi gives a tool that pi-subagents' named inline factory registers
// in a fan-out child.
const FANOUT_CHILD_SOURCE = "<inline:pi-subagents:fanout-child>";

const PACKAGE_NAME = "pi-subagents";

const PACKAGE_READ_BYTES = 65_536;

type Verdict =
  | "own"
  | "other package"
  | "relative path"
  | "no package.json"
  | "unreadable package.json"
  | "package.json read failed";

function packageVerdict(text: string): Verdict {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return "unreadable package.json";
  }

  return typeof parsed === "object" &&
    parsed !== null &&
    "name" in parsed &&
    parsed.name === PACKAGE_NAME
    ? "own"
    : "other package";
}

async function nearestPackageVerdict(directory: string, readHead: ReadHead): Promise<Verdict> {
  const head = await readHead(path.join(directory, "package.json"), PACKAGE_READ_BYTES);
  if (head.kind === "absent") {
    const parent = path.dirname(directory);
    return parent === directory ? "no package.json" : nearestPackageVerdict(parent, readHead);
  }

  if (head.kind === "refused") {
    return "package.json read failed";
  }

  if (head.truncated) {
    return "unreadable package.json";
  }

  return packageVerdict(head.text);
}

async function sourceVerdict(sourcePath: string, readHead: ReadHead): Promise<Verdict> {
  if (sourcePath === FANOUT_CHILD_SOURCE) {
    return "own";
  }

  if (!path.isAbsolute(sourcePath)) {
    return "relative path";
  }

  return nearestPackageVerdict(path.dirname(sourcePath), readHead);
}

function answerOf(sourcePath: string, verdict: Verdict, logged: Set<string>): boolean {
  if (verdict !== "own" && verdict !== "other package" && !logged.has(sourcePath)) {
    logged.add(sourcePath);
    hookDebugLog(`agent-tool-source: the tool source ${sourcePath} is foreign: ${verdict}`);
  }

  return verdict === "own";
}

/**
 * D-RG4-01: a source proof that keeps one answer for each path it is asked
 * about. Creating it reads nothing. A relative path, a path with no
 * `package.json` above it, and a `package.json` that cannot be read, does not
 * parse, or holds more than 65,536 bytes answer false with one debug line. A
 * nearest `package.json` with another name answers false with none. Asks of
 * one path at the same time share one read. After a read that failed, such
 * as a `package.json` that is not a regular file or an open that fails, the
 * path keeps no answer, so a failure during a reinstall does not turn the
 * `Agent` guards off until the next load. Each later ask reads again, and
 * writes no second debug line for the path (OBS-01).
 */
export function createAgentToolSource(
  readHead: (file: string, maxBytes: number) => Promise<FileHead> = readFileHead,
): AgentToolSource {
  const answers = new Map<string, Promise<boolean>>();
  const logged = new Set<string>();
  return {
    isPiSubagents(sourcePath) {
      const known = answers.get(sourcePath);
      if (known !== undefined) {
        return known;
      }

      const answer = sourceVerdict(sourcePath, readHead).then((verdict) => {
        if (verdict === "package.json read failed") {
          answers.delete(sourcePath);
        }

        return answerOf(sourcePath, verdict, logged);
      });
      answers.set(sourcePath, answer);
      return answer;
    },
  };
}
