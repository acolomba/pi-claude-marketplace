// bridges/hooks/on-failure.ts
//
// D-CF5-18 (FG-22): the `onFailure` field of a hook. HTTP and MCP tool hooks use
// the field too, with failures of their own. Claude Code treats
// a command hook as failed if it cannot start, it exits with
// a code other than 0 and 2, its timeout kills it, it prints an invalid answer, or it
// exits 2 because its script is missing (D-PG5-09). The wire protocol decides
// the last one and marks it with a `missing-script` failure on its noop, which
// this module reads, so one rule decides both. Broken JSON is trimmed stdout
// that starts with `{`, ends with `}`, does not parse, and is not a list of plain JSON lines.
// Stdout that starts with `{` and ends with anything else is plain text, which
// is a success. With `onFailure: "block"` a failure does what exit code 2 does
// on the event, and the reason is
//
//   [<name>]: failed; blocking because onFailure is "block"
//   <stderr>
//
// with `timed out` in place of `failed` after a timeout. `hookDisplayName`
// gives the name, which is the command of a command hook. Upstream leaves the
// original prompt out of such a block's notice (D-PG6-20). The default,
// `"continue"`, lets the failure pass, which the wire protocol already does.
// Upstream ignores the field on Stop hooks, because a Stop block sends the
// model back to work and the model cannot repair a hook that will not run,
// and on background hooks (`async`, `asyncRewake`), whose outcome arrives
// after the event. A JSON block or deny that a failed hook prints still
// applies with its own reason, as upstream keeps a deny and drops the rest of
// the JSON. The reader marks an invalid answer as a failure.

import { isHookAnswerLine } from "../../domain/components/hooks/hook-output.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { hookDisplayName, redactHttpHookText } from "./hook-labels.ts";

import type { HookHandlerEntry } from "../../domain/components/hooks.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { RoutingEntry } from "./routing-state.ts";

/** How a hook process ended, as the dispatch lane observed it. */
export interface HookExitFacts {
  /** The shell ran without Git Bash on a Windows tool guard. */
  readonly blockWithoutBash?: boolean | undefined;
  /** The process never started (a spawn `error`). */
  readonly startFailed: boolean;
  /** The timeout ladder signalled the process at its deadline. */
  readonly timedOut: boolean;
  /** The exit code, or `null` when a signal ended the process or it never started. */
  readonly exitCode: number | null;
  readonly stdout: string;
  readonly stderr: string;
  /**
   * D-RG14-05: the text of the block of a hook that is no process. `tail` ends
   * its first line, and `detail` stands for the hook's output.
   */
  readonly strict?: { readonly tail: string; readonly detail: string };
}

function parses(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** Several JSON lines are plain text only when none gives a hook answer. */
export function isPlainJsonLines(trimmed: string): boolean {
  const lines = trimmed
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
  try {
    return lines.length > 1 && lines.every((line) => !isHookAnswerLine(JSON.parse(line)));
  } catch {
    return false;
  }
}

/**
 * Whether Claude Code reads `stdout` as a JSON object and it does not parse.
 * Only trimmed text that starts with `{` and ends with `}` is read as JSON. Any
 * other text is plain text, which is not a failure.
 */
export function isBrokenJson(stdout: string): boolean {
  const trimmed = stdout.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return false;
  }

  return !parses(trimmed) && !isPlainJsonLines(trimmed);
}

function isFailure(facts: HookExitFacts, answer: HookExecResult): boolean {
  if (facts.startFailed || facts.timedOut) {
    return true;
  }

  if (facts.exitCode === 2) {
    return answer.kind === "noop" && answer.failure?.kind === "missing-script";
  }

  if (facts.exitCode !== 0) {
    return true;
  }

  return answer.kind === "noop" && answer.failure !== undefined;
}

// Why upstream ignores `onFailure` on this entry, or `undefined` when it applies.
// SubagentStop shares Stop's rule (HEVT-06).
function ignoredLane(entry: RoutingEntry): string | undefined {
  if (entry.claudeEvent === "Stop" || entry.claudeEvent === "SubagentStop") {
    return entry.claudeEvent;
  }

  if (entry.handlerDecl.type !== "command") {
    return undefined;
  }

  const { async: background, asyncRewake } = entry.handlerDecl;
  return background === true || asyncRewake === true ? "an async hook" : undefined;
}

/**
 * Whether `onFailure` asks for a block: each value but `"continue"` does, so a
 * misspelled guard still guards. Claude Code reads an MCP tool hook the same
 * way (D-RG14-05) and refuses a command or HTTP hook with such a value
 * (D-RG17-13).
 */
export function blocksOnFailure({ onFailure }: HookHandlerEntry): boolean {
  return onFailure !== undefined && onFailure !== "continue";
}

function failureCause(facts: HookExitFacts): string {
  if (!facts.blockWithoutBash) {
    return 'onFailure is "block"';
  }

  const cause = "Git Bash wasn't found, so only exit code 0 or 2 counts as this hook's verdict.";

  return facts.exitCode === 127
    ? cause +
        " The hook ended with exit code 127. If its command is only quoted strings, PowerShell started no program."
    : cause;
}

/**
 * The block a failed hook with `onFailure: "block"` turns into (D-CF5-18), or
 * `undefined` when the hook did not fail, sets no such `onFailure`, runs where
 * upstream ignores the field, or printed a JSON block or deny. `answer` is
 * what the wire protocol read from the hook's output; when it is a block, the
 * caller applies it with its own reason. The reason names the hook by
 * `hookDisplayName`, which for a command hook is the declared `command` text,
 * placeholders included. It ends with the trimmed stderr when the hook printed
 * any, or with the text of `facts.strict`.
 */
export function onFailureBlock(
  entry: RoutingEntry,
  facts: HookExitFacts,
  answer: HookExecResult,
): HookExecResult | undefined {
  if (!facts.blockWithoutBash && !blocksOnFailure(entry.handlerDecl)) {
    return undefined;
  }

  const ignored = ignoredLane(entry);
  if (ignored !== undefined) {
    hookDebugLog(
      `on-failure: onFailure "block" ignored on ${ignored} (${entry.pluginId}/${entry.claudeEvent})`,
    );
    return undefined;
  }

  if (!isFailure(facts, answer)) {
    return undefined;
  }

  if (answer.kind === "block" && !facts.timedOut) {
    hookDebugLog(
      `on-failure: the JSON block of a failed hook applies (${entry.pluginId}/${entry.claudeEvent})`,
    );
    return undefined;
  }

  const outcome = facts.timedOut ? "timed out" : "failed";
  const decl = entry.handlerDecl;
  const { tail, detail } = facts.strict ?? {
    tail: "",
    detail: (decl.type === "http"
      ? redactHttpHookText(facts.stderr, decl.url)
      : facts.stderr
    ).trim(),
  };
  const head = `[${hookDisplayName(decl)}]: ${outcome}; blocking because ${failureCause(facts)}${tail}`;
  return {
    kind: "block",
    reason: detail === "" ? head : `${head}\n${detail}`,
    suppressOriginalPrompt: true,
  };
}
