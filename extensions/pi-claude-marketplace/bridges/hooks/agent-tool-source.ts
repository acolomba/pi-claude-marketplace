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
// tool of a pi-subagents fan-out child. It is another package's when that
// `package.json` has another name. Any other source proves nothing: the
// hooks read it as foreign, with one debug line for each path and view, so
// its tool keeps its name, and the run's tool limits refuse its calls while
// an `Agent` limit is open (D-RG5-04). A path with an answer is read once for
// one view, which lives for one bridge load. An answer that proves nothing
// serves only the asks that shared its read, and the next ask reads again.

import path from "node:path";

import { hookDebugLog } from "../../shared/debug-log.ts";

import { readFileHead } from "./bounded-read.ts";

import type { FileHead } from "./bounded-read.ts";

/** What a tool source proves: pi-subagents' own, another package's, or nothing. */
export type AgentToolProof = "own" | "foreign" | "unknown";

/** Answers whether a tool source belongs to pi-subagents (D-RG4-01). */
export interface AgentToolSource {
  /** Whether `sourcePath`, a tool's `sourceInfo.path`, is pi-subagents' own. */
  isPiSubagents(sourcePath: string): Promise<boolean>;
  /** What `sourcePath`, a tool's `sourceInfo.path`, proves (D-RG5-04). */
  proofOf(sourcePath: string): Promise<AgentToolProof>;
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

function proofOf(verdict: Verdict): AgentToolProof {
  if (verdict === "own") {
    return "own";
  }

  return verdict === "other package" ? "foreign" : "unknown";
}

function answerOf(sourcePath: string, verdict: Verdict, logged: Set<string>): AgentToolProof {
  const proof = proofOf(verdict);
  if (proof === "unknown" && !logged.has(sourcePath)) {
    logged.add(sourcePath);
    hookDebugLog(`agent-tool-source: the tool source ${sourcePath} is foreign: ${verdict}`);
  }

  return proof;
}

/**
 * D-RG4-01: a source proof that keeps the answer for each path it proves own
 * or foreign. Creating it reads nothing. A nearest `package.json` with another
 * name proves the tool foreign. A relative path, a path with no `package.json`
 * above it, and a `package.json` that cannot be read, does not parse, or
 * holds more than 65,536 bytes prove nothing, with one debug line, and
 * `isPiSubagents` answers false for them. Asks of one path at the same time
 * share one read. A path whose answer proves nothing keeps no answer, so a
 * failure during a reinstall does not change the `Agent` guards or limits
 * until the next load (D-RG5-04). Each later ask reads again, and writes no
 * second debug line for the path (OBS-01).
 */
export function createAgentToolSource(
  readHead: (file: string, maxBytes: number) => Promise<FileHead> = readFileHead,
): AgentToolSource {
  const answers = new Map<string, Promise<AgentToolProof>>();
  const logged = new Set<string>();
  const proof = (sourcePath: string): Promise<AgentToolProof> => {
    const known = answers.get(sourcePath);
    if (known !== undefined) {
      return known;
    }

    const answer = sourceVerdict(sourcePath, readHead).then((verdict) => {
      const proved = answerOf(sourcePath, verdict, logged);
      if (proved === "unknown") {
        answers.delete(sourcePath);
      }

      return proved;
    });
    answers.set(sourcePath, answer);
    return answer;
  };

  return {
    isPiSubagents: async (sourcePath) => (await proof(sourcePath)) === "own",
    proofOf: proof,
  };
}
