// bridges/hooks/call-runs.ts
//
// What the hooks gave for one call that asks a proxy tool of pi-mcp-adapter for a
// tool of a server in memory (D-PO5-04). One such call can run a hook more than
// once: for each server that the call can reach, and again on the nested call of a
// tool of another server. Each run can deny the call, but the rest of what a hook
// gives counts once for the call, as for a call that runs the hook once:
//
//   - its changed input. The hooks of each run see the arguments as the call gives
//     them, and a nested call starts from those arguments again.
//   - each question to the user, each added context, each message, and each failure
//     notice. The same text of the same hook is not given twice.
//   - a skill's `once` hook. The call uses it up, and it still runs on the nested
//     call.
//
// Only the nested call that the proxy makes for the same call is a repetition. A call
// of another tool under the proxy's call, such as one of a script, is not.

import { isDeepStrictEqual } from "node:util";

import type { HookExecResult } from "./exec-result.ts";
import type { RoutingEntry } from "./routing-state.ts";

/** What the hooks gave in all runs for one call (D-PO5-04). */
export interface CallRuns {
  /**
   * The part of `result` that the hook with the key `hook` did not give in an
   * earlier run of the call. A denial and a stop always count. `input` is what the
   * hook saw, and only another input is a change. An `ask` that the user answered
   * becomes an `allow`: the call ended if the answer was no.
   */
  firstGiven(hook: string, result: HookExecResult, input: unknown): HookExecResult;
  /** Keeps a skill's `once` hook that a run used up, for the call's nested call. */
  keepUsedUp(entry: RoutingEntry): void;
  /** The `once` hooks that the runs used up. */
  readonly usedUp: readonly RoutingEntry[];
  /** Keeps that the hooks left `changed` of the arguments `given` of the call. */
  keepChange(given: Record<string, unknown>, changed: Record<string, unknown>): void;
  /**
   * The arguments that the call gave, when `input`, the input of its nested call, is
   * what the hooks made of them. Each hook can then change them again.
   */
  takeGiven(input: Record<string, unknown>): Record<string, unknown> | undefined;
}

/** Creates the record of the runs for one call. */
export function createCallRuns(): CallRuns {
  const texts = new Set<string>();
  const changedBy = new Set<string>();
  const usedUp: RoutingEntry[] = [];
  let change:
    | { readonly given: Record<string, unknown>; readonly changed: Record<string, unknown> }
    | undefined;

  // Whether an earlier run gave `text` as the output `output` of the hook.
  function isRepeated(hook: string, output: string, text: unknown): boolean {
    const mark = JSON.stringify([hook, output, text]);
    const repeated = texts.has(mark);
    texts.add(mark);
    return repeated;
  }

  function withFirstTexts(hook: string, result: HookExecResult): HookExecResult {
    const first = { ...result };
    if (isRepeated(hook, "context", first.additionalContext)) {
      delete first.additionalContext;
    }

    if (isRepeated(hook, "message", first.systemMessage)) {
      delete first.systemMessage;
    }

    return first;
  }

  function withFirstChange(
    hook: string,
    result: Extract<HookExecResult, { kind: "mutate" }>,
    input: unknown,
  ): HookExecResult {
    const first = { ...result };
    if (first.updatedInput !== undefined && !isDeepStrictEqual(first.updatedInput, input)) {
      if (changedBy.has(hook)) {
        delete first.updatedInput;
      }

      changedBy.add(hook);
    }

    if (
      first.permissionDecision === "ask" &&
      isRepeated(hook, "ask", first.permissionDecisionReason)
    ) {
      first.permissionDecision = "allow";
      delete first.permissionDecisionReason;
    }

    return first;
  }

  return {
    usedUp,
    firstGiven(hook, result, input) {
      const first = withFirstTexts(hook, result);
      if (first.kind === "mutate") {
        return withFirstChange(hook, first, input);
      }

      if (first.kind === "noop" && isRepeated(hook, "failure", first.failure)) {
        const unfailed = { ...first };
        delete unfailed.failure;
        return unfailed;
      }

      return first;
    },
    keepUsedUp(entry) {
      usedUp.push(entry);
    },
    keepChange(given, changed) {
      change = { given, changed };
    },
    takeGiven(input) {
      if (change === undefined || !isDeepStrictEqual(input, change.changed)) {
        return undefined;
      }

      changedBy.clear();
      return change.given;
    },
  };
}
