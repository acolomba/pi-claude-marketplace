/**
 * @fileoverview The tokens that stand for the stdin values of hook runs that
 * differ on every run, shared by the steps that state whole payloads.
 *
 * A `tool_use_id` names one tool call, so each distinct id of a turn's runs
 * reads as `{tool use <n>}`, counted from 1 by the order it first appears in
 * across the runs, in the order the hook processes appended them. A table
 * then shows that the pre run and the result run of one call share an id and
 * that another call has another. A pair of a native edit carries its call's
 * id with `#<m>` after it, so it reads as the call's token followed by the
 * same `#<m>` (D-PG6-05). Only a string id gets a token; any other value is
 * the caller's to print as its JSON text, so a wrong type fails the table
 * (D-PG6-12). The tokens differ from the session ordinals `first` to
 * `fourth`.
 *
 * A `duration_ms` that is a non-negative integer reads as `{milliseconds}`,
 * so no table states a timing value; any other value gets no token
 * (D-PG6-06, D-PG6-12).
 *
 * A recorded `CLAUDE_PID` that names a Pi the scenario started reads as
 * `{pi pid}`; any other value stays raw, so a wrong pid fails the table
 * (HVAR-01).
 *
 * In the `tool_response` of an Agent call, a `totalDurationMs` that is a
 * non-negative integer reads as `{milliseconds}` too, and its `agentId`, the
 * session id of the foreground child, reads as a session ordinal like the
 * top-level session fields (HMAT-01).
 *
 * In an `error`, every lowercase UUID reads as `{uuid}` and the `uid-<n>` of
 * the user who runs the suite as `uid-{uid}`: pi-subagents names a failed
 * child's run and its output file by random ids, under a temporary directory
 * named by the user id (D-RG4-03).
 */

import type { HookRun } from "./hook-recorder.ts";

/** The `agentId` of a run's Agent `tool_response`, the child's session id (HMAT-01). */
export function agentResponseSession(stdin: Readonly<Record<string, unknown>>): string | undefined {
  const response = stdin.tool_response;
  if (response === null || typeof response !== "object" || !("agentId" in response)) {
    return undefined;
  }

  return typeof response.agentId === "string" ? response.agentId : undefined;
}

/** `text` with each non-negative integer `totalDurationMs` read as `{milliseconds}`. */
export function projectAgentTotals(text: string): string {
  return text
    .replace(/"outputFile":"[^"]+\/output-0\.log"/u, '"outputFile":"{async folder}/output-0.log"')
    .replaceAll(/"totalDurationMs":\d+(?![\d.eE])/gu, '"totalDurationMs":{milliseconds}');
}

/** The token of one stdin member, or `undefined` for a member that has none. */
export type HookRunTokenOf = (key: string, value: unknown) => string | undefined;

// A tool use id split into its call's id and the `#<m>` of an edit pair, if any.
function callAndPair(id: string): readonly [string, string] {
  const pair = /#\d+$/u.exec(id)?.[0] ?? "";
  return [id.slice(0, id.length - pair.length), pair];
}

/** Reads the tokens of `runs` and returns the lookup of one stdin member's token. */
export function hookRunTokens(runs: readonly HookRun[]): HookRunTokenOf {
  const toolUses = new Map<string, string>();
  for (const { stdin } of runs) {
    const id = stdin.tool_use_id;
    if (typeof id === "string") {
      const [call] = callAndPair(id);
      if (!toolUses.has(call)) {
        toolUses.set(call, `{tool use ${toolUses.size + 1}}`);
      }
    }
  }

  return (key, value) => {
    if (
      key === "seconds_since_last_response" &&
      typeof value === "number" &&
      Number.isSafeInteger(value) &&
      value >= 0
    ) {
      return "{seconds}";
    }

    if (key === "duration_ms") {
      return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
        ? "{milliseconds}"
        : undefined;
    }

    if (key !== "tool_use_id" || typeof value !== "string") {
      return undefined;
    }

    const [call, pair] = callAndPair(value);
    const token = toolUses.get(call);
    return token === undefined ? undefined : `${token}${pair}`;
  };
}

// A lowercase RFC 4122 UUID, which a file name can join to `_` with no word
// boundary.
const UUID_PATTERN =
  /(?<![0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/gu;

/** `error` with its UUIDs read as `{uuid}` and `uid-<uid>` read as `uid-{uid}`. */
export function projectHookError(error: string, uid: number): string {
  return error
    .replaceAll(UUID_PATTERN, "{uuid}")
    .replaceAll(new RegExp(`\\buid-${uid}(?!\\d)`, "gu"), "uid-{uid}");
}

/** `{pi pid}` for a `CLAUDE_PID` value that is the decimal pid of one of `pids`, else the value. */
export function projectPiPid(value: string, pids: ReadonlySet<number>): string {
  return /^[1-9]\d*$/u.test(value) && pids.has(Number(value)) ? "{pi pid}" : value;
}
