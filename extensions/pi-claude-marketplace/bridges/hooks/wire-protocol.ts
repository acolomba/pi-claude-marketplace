// bridges/hooks/wire-protocol.ts
//
// Wire-protocol parser that maps a child hook process's exit code +
// stdout + stderr to a `HookExecResult` (D-60-01). The Claude-shaped
// stdout JSON contract lives at `docs/research/claude-hook-config-syntax.md
// § 4`. The command, HTTP and MCP readers share the hook output schema.
//
// EXEC-03: every diagnostic path here routes through `hookDebugLog`. The
// parser NEVER throws -- malformed JSON, unrecognized shapes, and
// signal-kill exit codes all map to a `noop` so the dispatch fold cannot
// crash on bad child output.
//
// WorktreeCreate needs a path on the last nonblank line and a zero exit code.
// The other events follow D-CF5-11:
//   - exit 2          -> block; the reason is the stdout JSON's block or
//                        deny reason when it prints one, else the trimmed
//                        stderr, marked `fromStderr`. On Stop and
//                        UserPromptSubmit, an exit 2 with a blank stdout and a
//                        stderr that names a missing file is a noop that
//                        carries a `missing-script` failure (D-PG5-08)
//   - exit non-zero   -> the stdout JSON object decides, as on exit 0, when
//                        stdout is one; else a noop that carries the stderr
//                        as an `exit` failure (debug-log; D-PG5-10)
//   - signal-kill     -> the same failure noop (debug-log; `exitCode === null`)
//   - exit 0 + empty  -> noop
//   - exit 0 + plain text -> on the events that `PLAIN_STDOUT_IS_CONTEXT`
//                        marks, a mutate whose `additionalContext` is the
//                        trimmed stdout, as Claude Code adds plain stdout as
//                        context on those events. PreCompact gives instructions
//                        for the summary. Other events give a noop (debug-log)
//                        (D-CF5-13)
//   - exit 0 + JSON  -> normalize per § 4 (block / mutate / stop / noop);
//                        stdout that starts with `{` and ends with `}` but
//                        does not parse fails unless it holds plain JSON lines.
//
// Claude Code reads stdout as JSON only when the trimmed text starts with
// `{` and ends with `}`; anything else, a JSON array or string included, is
// plain text.
//
// Whatever the decision, a JSON object's top-level `systemMessage` and its
// `hookSpecificOutput.additionalContext` ride the arm it gives (D-CF5-13,
// D-CF5-14), a block carries `hookSpecificOutput.suppressOriginalPrompt:
// true` (D-PG6-20). The tool adapter handles `defer` according to Pi's mode.

import { stripVTControlCharacters } from "node:util";

import { hookOutputStatus } from "../../domain/components/hooks/hook-output.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { capCompactionInstructions } from "./context-cap.ts";
import { isPlainJsonLines } from "./on-failure.ts";

import type { BucketAEvent } from "../../domain/components/hook-events.ts";
import type { HookExecResult } from "./exec-result.ts";

// D-CF5-13 / D-PG6-20: whether Claude Code adds plain stdout as context on
// each event.
const PLAIN_STDOUT_IS_CONTEXT = {
  SessionStart: true,
  UserPromptSubmit: true,
  PreToolUse: false,
  PostToolUse: false,
  PostToolUseFailure: false,
  PreCompact: false,
  PostCompact: false,
  SessionEnd: false,
  Stop: false,
  StopFailure: false,
  UserPromptExpansion: true,
  PreModelSwitch: false,
  PostModelSwitch: true,
  SubagentStart: false,
  SubagentStop: false,
  WorktreeCreate: false,
  PostToolBatch: false,
  Interrupt: false,
  PermissionRequest: false,
  Notification: false,
  FileChanged: false,
  InstructionsLoaded: false,
  PreSkillShellCommand: false,
} as const satisfies Readonly<Record<BucketAEvent, boolean>>;

// D-PG5-08: Claude Code reads an exit 2 of a hook on these events as
// a missing script, not a block, when stdout is blank and stderr matches
// `MISSING_SCRIPT_STDERR`, the interpreter's report of a file it cannot open.
// SubagentStop shares Stop's rule (HEVT-06).
const MISSING_SCRIPT_EVENTS: ReadonlySet<BucketAEvent> = new Set([
  "Stop",
  "SubagentStop",
  "UserPromptSubmit",
]);
const MISSING_SCRIPT_STDERR = /no such file|can't open/i;

function isMissingScriptExit(claudeEvent: BucketAEvent, stdout: string, stderr: string): boolean {
  return (
    MISSING_SCRIPT_EVENTS.has(claudeEvent) &&
    stdout.trim() === "" &&
    MISSING_SCRIPT_STDERR.test(stderr)
  );
}

/**
 * D-60-01 wire-protocol parse. Maps child exit code + stdout + stderr, and
 * the Claude event the hook ran on, to a `HookExecResult`. Pure function --
 * no I/O, no side effects beyond `hookDebugLog` on each diagnostic arm.
 * Never throws.
 */
export function parseHookStdout(
  exitCode: number | null,
  stdout: string,
  stderr: string,
  claudeEvent: BucketAEvent,
): HookExecResult {
  if (claudeEvent === "WorktreeCreate") {
    return worktreeCommandResult(exitCode, stdout, stderr);
  }

  if (exitCode === 2) {
    return exitTwoResult(stdout, stderr, claudeEvent);
  }

  if (exitCode !== 0) {
    return nonZeroExitResult(exitCode, stdout, stderr, claudeEvent);
  }

  const trimmed = stdout.trim();
  if (trimmed === "") {
    return { kind: "noop" };
  }

  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return plainStdoutResult(trimmed, claudeEvent);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    if (isPlainJsonLines(trimmed)) {
      return plainStdoutResult(trimmed, claudeEvent);
    }

    hookDebugLog(
      `wire-protocol: JSON.parse failed (${err instanceof Error ? err.message : String(err)}); defaulting to noop`,
    );
    return { kind: "noop", failure: { kind: "output", error: "Invalid JSON hook output" } };
  }

  // A text that starts with `{`, ends with `}`, and parses is a JSON object.
  return normalizeClaudeStdout(parsed as object, claudeEvent);
}

function worktreeCommandResult(
  exitCode: number | null,
  stdout: string,
  stderr: string,
): HookExecResult {
  if (exitCode !== 0) {
    return { kind: "noop", failure: { kind: "exit", stderr } };
  }

  const text = stripVTControlCharacters(stdout).trim();
  const worktreePath = text.slice(text.lastIndexOf("\n") + 1).trim();
  return worktreePath === ""
    ? { kind: "noop", failure: { kind: "output", error: "WorktreeCreate returned no path" } }
    : { kind: "mutate", worktreePath };
}

// D-CF5-13: plain stdout on exit 0 can give context or guide a summary.
function plainStdoutResult(trimmed: string, claudeEvent: BucketAEvent): HookExecResult {
  if (claudeEvent === "PreCompact") {
    return { kind: "mutate", compactionInstructions: capCompactionInstructions(trimmed) };
  }

  if (PLAIN_STDOUT_IS_CONTEXT[claudeEvent]) {
    return { kind: "mutate", additionalContext: trimmed };
  }

  hookDebugLog(`wire-protocol: plain stdout ignored on ${claudeEvent}; defaulting to noop`);
  return { kind: "noop" };
}

// The stdout JSON object a hook printed, or `undefined` when stdout is empty,
// not JSON, or JSON that is not an object, an array included. Quiet: the
// callers log the outcome.
function stdoutObject(stdout: string): object | undefined {
  try {
    const parsed: unknown = JSON.parse(stdout.trim());
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : undefined;
  } catch {
    // Not JSON: the caller falls back to stderr or to noop.
    return undefined;
  }
}

/**
 * PermissionRequest leaves the question open on exit 2. For the other
 * events, exit 2 blocks (D-CF5-11). The reason is the block or deny reason of the
 * stdout JSON when the hook printed one, else the trimmed stderr, which the
 * `fromStderr` marker labels so the adapter can show it after the hook's
 * command, as Claude Code does. The exit 2 of a missing script decides
 * nothing and carries its stderr as written, for the notice (D-PG5-08).
 */
function exitTwoResult(stdout: string, stderr: string, claudeEvent: BucketAEvent): HookExecResult {
  if (claudeEvent === "PermissionRequest") {
    return { kind: "noop" };
  }

  if (claudeEvent === "FileChanged") {
    const message = stderr.trim();
    return message ? { kind: "block", fromStderr: true, reason: message } : { kind: "noop" };
  }

  if (isMissingScriptExit(claudeEvent, stdout, stderr)) {
    hookDebugLog(`wire-protocol: exit 2 of a missing script on ${claudeEvent}; defaulting to noop`);
    return { kind: "noop", failure: { kind: "missing-script", stderr } };
  }

  const parsed = stdoutObject(stdout);
  const decided = parsed === undefined ? undefined : normalizeClaudeStdout(parsed, claudeEvent);
  const outputs: { systemMessage?: string; additionalContext?: string } = {};
  if (decided?.systemMessage !== undefined) {
    outputs.systemMessage = decided.systemMessage;
  }

  if (decided?.additionalContext !== undefined) {
    outputs.additionalContext = decided.additionalContext;
  }

  if (decided?.kind === "block" && decided.reason !== undefined) {
    return { kind: "block", reason: decided.reason, ...outputs };
  }

  const reason = stderr.trim();
  return reason === ""
    ? { kind: "block", fromStderr: true, ...outputs }
    : { kind: "block", reason, fromStderr: true, ...outputs };
}

/**
 * D-CF5-11: on an exit other than 0 and 2, Claude Code ignores the exit
 * code when stdout is a JSON object, and its fields alone decide. A signal
 * kill, and plain or broken stdout, are a non-blocking error: a noop that
 * carries the stderr as written, for the failure notice (D-PG5-10).
 */
function nonZeroExitResult(
  exitCode: number | null,
  stdout: string,
  stderr: string,
  claudeEvent: BucketAEvent,
): HookExecResult {
  const exit = exitCode === null ? "signal-kill" : String(exitCode);
  const parsed = exitCode === null ? undefined : stdoutObject(stdout);
  if (parsed === undefined) {
    hookDebugLog(`wire-protocol: non-zero exit (${exit}); defaulting to noop`);
    return { kind: "noop", failure: { kind: "exit", stderr } };
  }

  hookDebugLog(`wire-protocol: non-zero exit (${exit}); applying its JSON output`);
  return normalizeClaudeStdout(parsed, claudeEvent);
}

/**
 * Map a parsed Claude-shaped stdout object to a `HookExecResult` per
 * `docs/research/claude-hook-config-syntax.md § 4`: the decision, with the
 * hook's outputs on whichever arm the decision gives.
 */
export function normalizeClaudeStdout(parsed: object, claudeEvent: BucketAEvent): HookExecResult {
  const status = hookOutputStatus(parsed, claudeEvent);
  if (status === "invalid") {
    return {
      kind: "noop",
      failure: { kind: "output", error: "Hook JSON output validation failed" },
    };
  }

  if (status === "wrong-event") {
    const { decision, reason, systemMessage } = parsed as Record<string, unknown>;
    if (decision === "block") {
      return normalizeClaudeStdout({ decision, reason, systemMessage }, claudeEvent);
    }

    return {
      kind: "noop",
      failure: { kind: "output", error: "Hook returned incorrect event name" },
    };
  }

  if (claudeEvent === "PreSkillShellCommand") {
    const { systemMessage } = hookOutputs(parsed);
    const answer = skillShellAnswer(parsed as Record<string, unknown>);
    return systemMessage === undefined ? answer : { ...answer, systemMessage };
  }

  if (claudeEvent === "PreModelSwitch") {
    return modelSwitchDecision(parsed);
  }

  const decided = decideClaudeStdout(
    claudeEvent === "WorktreeCreate" ? { ...parsed, continue: true } : parsed,
  );
  return decided.kind === "block" && suppressesOriginalPrompt(parsed, claudeEvent)
    ? { ...decided, suppressOriginalPrompt: true, ...hookOutputs(parsed) }
    : { ...decided, ...hookOutputs(parsed) };
}

// Decide before the executor spends a skill's once hook. A rejected change
// or approval request must leave the guard in place for the next command.
function skillShellAnswer(obj: Record<string, unknown>): HookExecResult {
  const topLevel = matchTopLevelStopOrBlock(obj);
  if (topLevel) {
    return topLevel;
  }

  const output = obj.hookSpecificOutput as Record<string, unknown> | undefined;
  if (output?.updatedInput !== undefined) {
    return { kind: "block", reason: "the hook changed the command, which isn't supported here" };
  }

  switch (output?.permissionDecision) {
    case "defer":
      return { kind: "block", reason: "the hook asked for approval, which a skill can't wait for" };
    case "ask":
    case "deny":
      return typeof output.permissionDecisionReason === "string"
        ? { kind: "block", reason: output.permissionDecisionReason }
        : { kind: "block" };
    default:
      return { kind: "noop" };
  }
}

// D-PG6-20: Claude Code leaves the original prompt out of a JSON
// block's notice when `hookSpecificOutput.suppressOriginalPrompt` is true and
// its `hookEventName` names the event the hook ran for, one of the two prompt
// events that read the field. Claude Code also reads the field on an exit 2.
// Here an exit 2 reads no such field from stdout.
function suppressesOriginalPrompt(parsed: object, claudeEvent: BucketAEvent): boolean {
  const hso = (parsed as Record<string, unknown>).hookSpecificOutput;
  if (hso === null || typeof hso !== "object") {
    return false;
  }

  const { hookEventName, suppressOriginalPrompt } = hso as Record<string, unknown>;
  return (
    hookEventName === claudeEvent &&
    (claudeEvent === "UserPromptSubmit" || claudeEvent === "UserPromptExpansion") &&
    suppressOriginalPrompt === true
  );
}

/**
 * D-CF5-13 / D-CF5-14: the outputs a hook prints whatever it decides, a
 * top-level string `systemMessage` and a string
 * `hookSpecificOutput.additionalContext`. The caller validates the object first.
 */
interface HookOutputs {
  additionalContext?: string;
  systemMessage?: string;
  terminalSequence?: string;
  sessionTitle?: string;
  initialUserMessage?: string;
  reloadSkills?: boolean;
  watchPaths?: readonly string[];
}

function hookOutputs(parsed: object): HookOutputs {
  const outputs: HookOutputs = {};
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.systemMessage === "string") {
    outputs.systemMessage = obj.systemMessage;
  }

  if (typeof obj.terminalSequence === "string") {
    outputs.terminalSequence = obj.terminalSequence;
  }

  // The event validator checked these fields only on the events that own them.
  const hso = obj.hookSpecificOutput as (HookOutputs & { hookEventName: string }) | undefined;
  if (hso?.additionalContext !== undefined) {
    outputs.additionalContext = hso.additionalContext;
  }

  if (
    (hso?.hookEventName === "SessionStart" || hso?.hookEventName === "FileChanged") &&
    hso.watchPaths !== undefined
  ) {
    outputs.watchPaths = hso.watchPaths;
  }

  if (hso?.hookEventName === "SessionStart") {
    if (hso.initialUserMessage !== undefined) {
      outputs.initialUserMessage = hso.initialUserMessage;
    }

    if (hso.reloadSkills !== undefined) {
      outputs.reloadSkills = hso.reloadSkills;
    }
  }

  if (
    (hso?.hookEventName === "SessionStart" || hso?.hookEventName === "UserPromptSubmit") &&
    hso.sessionTitle !== undefined
  ) {
    outputs.sessionTitle = hso.sessionTitle;
  }

  return outputs;
}

/**
 * The decision of a validated Claude-shaped stdout object (D-60-01).
 */
function decideClaudeStdout(parsed: object): HookExecResult {
  const obj = parsed as Record<string, unknown>;

  const topLevel = matchTopLevelStopOrBlock(obj);
  if (topLevel !== null) {
    return topLevel;
  }

  const hso = obj.hookSpecificOutput;
  if (hso !== null && typeof hso === "object") {
    const nested = matchHookSpecificOutput(hso as Record<string, unknown>);
    if (nested !== null) {
      return nested;
    }
  }

  if (obj.suppressOutput === true) {
    return { kind: "noop", suppressOutput: true };
  }

  return { kind: "noop" };
}

/**
 * Top-level `continue: false` -> stop; top-level `decision: "block"` ->
 * block. Returns `null` when neither matches.
 */
function matchTopLevelStopOrBlock(obj: Record<string, unknown>): HookExecResult | null {
  if (obj.continue === false) {
    const stopReason = typeof obj.stopReason === "string" ? obj.stopReason : undefined;
    return stopReason === undefined ? { kind: "stop" } : { kind: "stop", stopReason };
  }

  if (obj.decision === "block") {
    const reason = typeof obj.reason === "string" ? obj.reason : undefined;
    return reason === undefined ? { kind: "block" } : { kind: "block", reason };
  }

  return null;
}

// The caller has validated the answer. A model selection has no turn to stop,
// so continue:false leaves the permission decision in force.
function modelSwitchDecision(answer: {
  decision?: string;
  reason?: string;
  hookSpecificOutput?: {
    permissionDecision?: "allow" | "ask" | "deny";
    permissionDecisionReason?: string;
  };
}): HookExecResult {
  const { hookSpecificOutput, ...general } = answer;
  const outputs = hookOutputs(general);
  const decision = hookSpecificOutput?.permissionDecision;
  const reason = hookSpecificOutput?.permissionDecisionReason;
  if (decision === "deny" || answer.decision === "block") {
    const denial = decision === "deny" ? reason : undefined;
    const message = [denial, answer.reason].find(Boolean);
    return message === undefined
      ? { kind: "block", ...outputs }
      : { kind: "block", reason: message, ...outputs };
  }

  if (decision === undefined) {
    return { ...decideClaudeStdout({ ...general, continue: true }), ...outputs };
  }

  return reason === undefined
    ? { kind: "mutate", permissionDecision: decision, ...outputs }
    : {
        kind: "mutate",
        permissionDecision: decision,
        permissionDecisionReason: reason,
        ...outputs,
      };
}

/**
 * `hookSpecificOutput.permissionDecision: "deny"` -> block; otherwise
 * accumulate mutate-shaped fields (`updatedInput`, `updatedToolOutput`,
 * `additionalContext`, `permissionDecision: "allow" | "ask" | "defer"`). Returns
 * `null` when no mutate shape is present so the caller can fall through
 * to the `suppressOutput` / default-noop arms.
 */
function matchHookSpecificOutput(hso: Record<string, unknown>): HookExecResult | null {
  if (hso.hookEventName === "WorktreeCreate" && typeof hso.worktreePath === "string") {
    return { kind: "mutate", worktreePath: hso.worktreePath };
  }

  if (hso.hookEventName === "PermissionRequest") {
    const { behavior, updatedInput, interrupt, message } = hso.decision as {
      behavior: "allow" | "deny";
      updatedInput?: object;
      interrupt?: boolean;
      message?: string;
    };
    return behavior === "allow"
      ? {
          kind: "mutate",
          permissionDecision: "allow",
          ...(updatedInput !== undefined && { updatedInput }),
        }
      : {
          kind: "block",
          ...(message !== undefined && { reason: message }),
          ...(interrupt === true && { endsTurn: true }),
        };
  }

  if (hso.hookEventName !== "PreToolUse") {
    return buildMutateFromHso(hso);
  }

  if (hso.permissionDecision === "defer") {
    // A deferred call ignores updatedInput. Its reason stays out of the tool result.
    return { kind: "mutate", permissionDecision: "defer" };
  }

  if (hso.permissionDecision === "deny") {
    const reason =
      typeof hso.permissionDecisionReason === "string" ? hso.permissionDecisionReason : undefined;
    return reason === undefined ? { kind: "block" } : { kind: "block", reason };
  }

  return buildMutateFromHso(hso);
}

/**
 * Collect the four mutate-shaped fields from `hookSpecificOutput` into
 * a `mutate` arm. Returns `null` when no field is present so the caller
 * falls through to the noop arms.
 */
function buildMutateFromHso(hso: Record<string, unknown>): HookExecResult | null {
  const mutate: Extract<HookExecResult, { kind: "mutate" }> = { kind: "mutate" };
  let hasMutate = false;

  if (hso.hookEventName === "PreToolUse" && hso.updatedInput !== undefined) {
    mutate.updatedInput = hso.updatedInput;
    hasMutate = true;
  }

  if (hso.hookEventName === "PostToolUse" && hso.updatedToolOutput !== undefined) {
    mutate.updatedToolOutput = hso.updatedToolOutput;
    hasMutate = true;
  }

  if (hso.hookEventName === "PostToolUse" && hso.updatedMCPToolOutput !== undefined) {
    mutate.updatedMCPToolOutput = hso.updatedMCPToolOutput;
    hasMutate = true;
  }

  if (typeof hso.additionalContext === "string") {
    mutate.additionalContext = hso.additionalContext;
    hasMutate = true;
  }

  if (
    hso.hookEventName === "PreToolUse" &&
    (hso.permissionDecision === "allow" || hso.permissionDecision === "ask")
  ) {
    mutate.permissionDecision = hso.permissionDecision;
    if (typeof hso.permissionDecisionReason === "string") {
      mutate.permissionDecisionReason = hso.permissionDecisionReason;
    }

    hasMutate = true;
  }

  return hasMutate ? mutate : null;
}
