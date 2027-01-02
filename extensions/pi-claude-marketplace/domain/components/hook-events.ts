// domain/components/hook-events.ts
//
// TOOL-02 bucket-A event closed-set + non-tool-event matcher target tables.
//
// This module is the source of truth `checkMatcherSupportability` reads at
// parse time to trip TOOL-02 when a plugin's `hooks.json` declares hooks
// under any non-bucket-A event key, or carries a non-tool matcher value
// that has no Pi peer-dep analog.
//
// D-58-06 strict-supportability stance: a non-tool matcher value with no
// Pi peer-dep field or no admissible Pi-side counterpart trips TOOL-02
// (the matcher group drops and the plugin reads `(partially-available)
// {unsupported hooks}`, D-CF5-19) rather than silently translating to a
// no-op filter. A tool-name matcher's pipe-OR
// alternatives are classified independently (#217): an alternative with
// no Pi tool mapping is dropped from the alternative list and logged via
// `hookDebugLog`; only a matcher left with no supported alternative trips
// TOOL-02. Silent never-fires and silent over-fires are both failure
// modes -- strict trip is the load-bearing design choice.
//
// Two-tier shape: the `BUCKET_A_EVENTS` / `TOOL_EVENTS` tuples lock the
// event closed set + tool-event subset; the parallel `MATCHER_RULES` /
// `NON_TOOL_EVENT_CLOSED_SETS` Records map each bucket-A event to (a) the
// rule its matcher is read by, with the Claude-side field each rule compares,
// and (b) the closed set of Claude-side matcher values that have a Pi
// peer-dep analog.

import { Script } from "node:vm";

import type { ClaudeHookEvent } from "../../shared/concerns/hooks.ts";

/**
 * The supported Claude hook events (bucket A). A plugin declaring hooks
 * under any other event key (an inapplicable event or
 * `DirectoryAdded`, which Pi has no event for) trips
 * TOOL-02(c): the hooks of that event drop, the plugin reads
 * `(partially-available) {unsupported hooks}`, and info lists the event as
 * `<event> (unsupported)`, never silently (D-CF5-19).
 *
 * Order is a deterministic registration order for downstream consumers.
 * `Stop` and `StopFailure` are appended after `SessionEnd` as the
 * turn-boundary lifecycle tail (ADMIT-01) -- they close a turn where the
 * other events open/advance one. Both are admitted at the resolver layer
 * here; their matcher dispositions live in the tables below (`Stop`: the
 * `none` rule like `UserPromptSubmit`; `StopFailure`: the closed error-type
 * set like `SessionStart`). `UserPromptExpansion` comes
 * next (D-PG6-21): its matcher selects on `command_name` by the rules
 * of a tool matcher, with no tool name map (D-PG6-19). Both model switch
 * hooks select on the canonical model name (D-RG3-01).
 * `SubagentStart` and `SubagentStop` match the child's agent type (D-RG4-04).
 * `Notification` selects on `notification_type` (D-RG9-03).
 * `FileChanged` matches the basename of the changed file.
 * `InstructionsLoaded` matches the reason Pi loaded the file.
 * `PreSkillShellCommand` matches the shell name before a plugin runs a command.
 * Each dispatch owner uses an exhaustive record keyed by `DispatchableEvent`
 * so that every admitted event has a translator.
 */
const ADMITTED_EVENT_NAMES = [
  "SessionStart",
  "UserPromptSubmit",
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PreCompact",
  "PostCompact",
  "SessionEnd",
  "Stop",
  "StopFailure",
  "UserPromptExpansion",
  "PreModelSwitch",
  "PostModelSwitch",
  "WorktreeCreate",
  "SubagentStart",
  "SubagentStop",
  "PostToolBatch",
  "Interrupt",
  "PermissionRequest",
  "Notification",
  "FileChanged",
  "InstructionsLoaded",
  "PreSkillShellCommand",
] as const satisfies readonly ClaudeHookEvent[];

/**
 * SCN-F025 / GGAT-04 completeness proof for the reverse direction described
 * on `BucketAEvent` below. `Exclude<ClaudeHookEvent, BucketAEvent>` is `never` only
 * when the tuple registers the whole union; an unregistered member leaves a
 * non-`never` type, which violates `_AssertNever`'s constraint and is a
 * TS2344 build failure. The public registration tuple consumes the private
 * proof in its actual satisfies contract, with no runtime footprint.
 */
type _AssertNever<T extends never> = T;
type _UnregisteredHookEvent = Exclude<ClaudeHookEvent, (typeof ADMITTED_EVENT_NAMES)[number]>;
type _BucketAEventsCoverageProof = _AssertNever<_UnregisteredHookEvent>;

/** Complete admitted event tuple, checked against the shared event vocabulary. */
export const BUCKET_A_EVENTS = ADMITTED_EVENT_NAMES satisfies readonly Exclude<
  ClaudeHookEvent,
  _BucketAEventsCoverageProof
>[];

/**
 * Literal union of bucket-A event names. Derived from the tuple above so
 * the source of truth lives in exactly one place.
 *
 * SURF-02 / D-63-06: `BucketAEvent` is a structural duplicate of the
 * `ClaudeHookEvent` literal-union declared in `shared/concerns/hooks.ts`. The
 * two declarations sit on opposite sides of the `shared/` <- `domain/`
 * import-direction fence (`import-x/no-restricted-paths`), and holding them
 * in step takes one mechanism per direction:
 *
 *   - The `as const satisfies readonly ClaudeHookEvent[]` assertion above
 *     proves every `BUCKET_A_EVENTS` member is a `ClaudeHookEvent`. A tuple
 *     entry outside the union fails at that assertion site.
 *   - `_BucketAEventsCoverageProof` above proves every `ClaudeHookEvent` is
 *     a `BUCKET_A_EVENTS` member. A union member left unregistered fails
 *     there.
 *
 * SCN-F025 / GGAT-04: `satisfies readonly T[]` constrains the tuple against
 * the union and not the union against the tuple, so the reverse proof is what
 * makes an unregistered event a compile error rather than an event the
 * resolver admits and no dispatch translator routes.
 */
export type BucketAEvent = (typeof BUCKET_A_EVENTS)[number];

/**
 * The bucket-A events whose matcher targets a Claude tool name
 * (translated to Pi form at parse time via the TOOL-01 reverse map in
 * `hook-tool-names.ts`). Every other bucket-A event is a non-tool event
 * whose matcher targets a `source` / `reason` / `trigger` field on the
 * Pi-side payload (or has no matcher support at all).
 */
export const TOOL_EVENTS = [
  "PreToolUse",
  "PostToolUse",
  "PostToolUseFailure",
  "PermissionRequest",
] as const satisfies readonly BucketAEvent[];

/**
 * Literal union of tool-event names. Subset of `BucketAEvent`.
 */
export type ToolEvent = (typeof TOOL_EVENTS)[number];

/**
 * How a matcher of an event is read: as a tool name (`tool`), as a value of a
 * closed set (`closed-set`), as an open name (`name`), as a model name
 * (`model-name`), as a notification type (`notification-type`), or not at all
 * (`none`).
 */
type MatcherRule = "tool" | "closed-set" | "name" | "model-name" | "notification-type" | "none";

/**
 * The matcher rule of each admitted event. Every reader of a matcher switches
 * on this table, with no `default` arm: a new event fails to compile here
 * until it has a rule, and a new rule fails to compile in every switch until
 * the switch handles it.
 *
 * A `tool` matcher compares a tool name, which the TOOL-01 reverse map in
 * `hook-tool-names.ts` translates. Every other matcher compares one field of
 * Claude Code's payload, or none:
 *
 * | Claude event     | Claude field   | Pi peer-dep field, mapped to the Claude values               |
 * | ---------------- | -------------- | ------------------------------------------------------------ |
 * | SessionStart     | `source`       | `SessionStartEvent.reason`: `startup` -> `startup`,          |
 * |                  |                | `new` -> `clear`, `resume` -> `resume`, `fork` -> `fork`,    |
 * |                  |                | `reload` -> no run; `compact` from `session_compact`         |
 * | SessionEnd       | `reason`       | `SessionShutdownEvent.reason`: `new` -> `clear`,             |
 * |                  |                | `resume` / `fork` -> `resume`, `quit` -> `prompt_input_exit` |
 * |                  |                | in the terminal, `other` elsewhere, `reload` -> no run       |
 * | PreCompact       | `trigger`      | `SessionBeforeCompactEvent.reason`: `manual` -> `manual`,    |
 * |                  |                | `threshold` / `overflow` -> `auto`                           |
 * | PostCompact      | `trigger`      | `SessionCompactEvent.reason`: `manual` -> `manual`,          |
 * |                  |                | `threshold` / `overflow` -> `auto`                           |
 * | UserPromptSubmit | (none)         | (none -- no upstream matcher support)                        |
 * | Stop             | (none)         | (none -- no upstream matcher support)                        |
 * | StopFailure      | `error`        | `stopReason` error-type classification                       |
 * | UserPromptExpansion | `command_name` | the Claude-form name of the typed command (D-PG6-19)      |
 * | PreModelSwitch   | `to_model`     | the canonical Claude Code name of the target model (D-RG3-01) |
 * | PostModelSwitch  | `to_model`     | the canonical Claude Code name of the target model (D-RG3-01) |
 * | SubagentStart    | `agent_type`   | the child's agent name (D-RG4-04)                            |
 * | SubagentStop     | `agent_type`   | the child's agent name (D-RG4-04)                            |
 * | Notification     | `notification_type` | the fixed idle_prompt of the idle clock (D-RG9-03) |
 * | FileChanged      | `file_path`    | basename of the watched file                                 |
 * | InstructionsLoaded | `load_reason` | first prompt or successful compaction                       |
 *
 * D-CF5-01, D-CF5-02, D-CF5-03, D-CF5-04, D-CF5-21: dispatch compares a
 * matcher with the mapped value, never with Pi's own value.
 *
 * A `closed-set` matcher lists values of the event's set in
 * `NON_TOOL_EVENT_CLOSED_SETS`; a matcher that lists none trips TOOL-02
 * (D-58-06). `StopFailure` (ADMIT-01, SFAIL-03) reads its list as
 * `closedSetMatcherValues` does (D-BG-302, CLOSEDLIST-01).
 *
 * A `none` event (`UserPromptSubmit`, and `Stop`, ADMIT-01) has no upstream
 * matcher support: its hooks run whatever their matcher says.
 *
 * A `name` matcher (`UserPromptExpansion`, D-PG6-19, D-PG6-21;
 * `SubagentStart` and `SubagentStop`, D-RG4-04) is an exact list of names or a
 * regular expression, which `parseNameMatcher` reads. Only an expression that
 * does not compile drops its group.
 *
 * A `model-name` matcher (either model switch event) is read as a `name` matcher and
 * tested against the canonical name of the target model (D-RG3-01). No group
 * drops for its matcher, an invalid pattern included: Claude Code stages such
 * a hook and runs it only for a model it has no name for (D-RG3-02).
 *
 * A `notification-type` matcher (`Notification`) is read as a `name` matcher
 * and tested against `notification_type`. No group drops for its matcher, an
 * invalid pattern included, because Claude Code stages such a hook (D-RG9-03).
 */
export const MATCHER_RULES = {
  SessionStart: "closed-set",
  UserPromptSubmit: "none",
  PreToolUse: "tool",
  PostToolUse: "tool",
  PostToolUseFailure: "tool",
  PreCompact: "closed-set",
  PostCompact: "closed-set",
  SessionEnd: "closed-set",
  Stop: "none",
  StopFailure: "closed-set",
  UserPromptExpansion: "name",
  PreModelSwitch: "model-name",
  PostModelSwitch: "model-name",
  WorktreeCreate: "none",
  SubagentStart: "name",
  SubagentStop: "name",
  PostToolBatch: "none",
  Interrupt: "name",
  PermissionRequest: "tool",
  Notification: "notification-type",
  FileChanged: "name",
  InstructionsLoaded: "closed-set",
  PreSkillShellCommand: "name",
} as const satisfies Readonly<Record<BucketAEvent, MatcherRule>>;

/**
 * The notification types used to test a Notification matcher at install time.
 */
export const IDLE_NOTIFICATION_TYPE = "idle_prompt";
export const PERMISSION_NOTIFICATION_TYPE = "permission_prompt";

/**
 * Compatibility name for the exact admitted event union and the key domain
 * for the dispatch/rewake/translator tables (D-87-04). Both dispatch owners
 * accept the admitted union directly and index exhaustive records without a
 * runtime membership guard. `Stop` runs on `agent_before_settle` and
 * `StopFailure` on `agent_settled` (D-PG5-01), rather than through a
 * per-Pi-event composite.
 */
// D-87-04: the alias is structurally equal to `BucketAEvent` today but names a
// different concept -- the key domain of the dispatch/rewake/translator tables.
// `Record<DispatchableEvent, ...>` at three table literals states which set the table
// must be total over; collapsing it to `BucketAEvent` would erase that at 24 call
// sites to satisfy a structural rule.
// eslint-disable-next-line sonarjs/redundant-type-aliases -- see the note above
export type DispatchableEvent = BucketAEvent;

/**
 * The bucket-A events whose matcher rule is `closed-set`. Keying
 * `NON_TOOL_EVENT_CLOSED_SETS` on this makes the table total over exactly
 * those events: an event whose rule is `closed-set` is a compile error at the
 * table literal until it has a closed set, and an event with another rule
 * cannot have one.
 */
export type ClosedSetEvent = {
  [E in BucketAEvent]: (typeof MATCHER_RULES)[E] extends "closed-set" ? E : never;
}[BucketAEvent];

/**
 * The closed StopFailure error-type vocabulary (SFAIL-03, D-88-02). Single
 * source of truth: the matcher closed set below is built from this tuple,
 * and the settle-time classifier (`classifyStopFailure` in
 * `bridges/hooks/payloads/stop-failure.ts`) returns `StopFailureErrorType`,
 * so classifier output and matcher vocabulary cannot drift apart without a
 * compile error.
 *
 * These are Claude Code's error types (its payload schema and its
 * matcher list), with the newer types at the end (D-BG-301).
 * `classifyStopFailure` does not look for `oauth_org_not_allowed` or the last
 * three types in Pi's error text, so it never returns them. A hook that names
 * only them never runs, while its plugin still installs available, as Claude
 * Code admits the matcher (D-88-02).
 */
const STOP_FAILURE_ERROR_TYPES = [
  "rate_limit",
  "overloaded",
  "authentication_failed",
  "oauth_org_not_allowed",
  "billing_error",
  "invalid_request",
  "model_not_found",
  "server_error",
  "max_output_tokens",
  "unknown",
  "account_on_hold",
  "verification_required",
  "cloud_credential_error",
] as const;

/**
 * Literal union of StopFailure error-type names. Derived from the tuple
 * above so the vocabulary lives in exactly one place.
 */
export type StopFailureErrorType = (typeof STOP_FAILURE_ERROR_TYPES)[number];

/**
 * The SessionStart `source` vocabulary of Claude Code (D-CF5-01, D-CF1-10,
 * D-CF1-11, D-CF1-12). Single source of truth: the matcher closed set below is
 * built from this tuple, and the bridge's one mapping site
 * (`claudeSessionStartSource` in `bridges/hooks/payloads/session-start.ts`)
 * returns `SessionStartSource`, so the value a hook receives and the value its
 * matcher is compared with cannot drift apart without a compile error.
 */
const SESSION_START_SOURCES = ["startup", "resume", "clear", "compact", "fork"] as const;

/** Literal union of SessionStart `source` values, derived from the tuple above. */
export type SessionStartSource = (typeof SESSION_START_SOURCES)[number];

/**
 * The SessionEnd `reason` vocabulary of Claude Code (D-CF5-02, D-CF1-10).
 * Single source of truth, as for SessionStart: the matcher closed set below
 * is built from it, and `claudeSessionEndReason` in
 * `bridges/hooks/payloads/session-end.ts` returns `SessionEndReason`.
 * `logout` is admitted, as upstream admits it, though no Pi event maps to it:
 * Pi's `/logout` removes a sign-in, and the session goes on.
 */
const SESSION_END_REASONS = ["clear", "resume", "logout", "prompt_input_exit", "other"] as const;

/** Literal union of SessionEnd `reason` values, derived from the tuple above. */
export type SessionEndReason = (typeof SESSION_END_REASONS)[number];

const INSTRUCTION_LOAD_REASONS = ["session_start", "compact"] as const;

/** Reasons Pi can report for loading an instruction file. */
export type InstructionLoadReason = (typeof INSTRUCTION_LOAD_REASONS)[number];

/**
 * Closed set of Claude-side matcher values admissible per non-tool
 * bucket-A event. A matcher is a list of values (`closedSetMatcherValues`,
 * D-BG-302, CLOSEDLIST-01), and a matcher that lists no value of the set (or
 * an event not present here at all) trips TOOL-02 at parse time per D-58-06.
 *
 * Per-event derivation:
 *
 *   - **SessionStart** (D-CF5-01, D-CF1-10..12): Claude values `startup |
 *     resume | clear | compact | fork`, all admitted. The bridge maps Pi's
 *     `SessionStartEvent.reason` once: `startup` and `resume` keep their
 *     name, `new` is `clear`, `fork` is `fork`, and Pi `reload` runs no
 *     SessionStart (D-CF5-03). `compact` comes from the compaction handler
 *     (D-CF5-04). Dispatch compares a matcher with the mapped value.
 *
 *   - **SessionEnd** (D-CF5-02, D-CF1-10): Claude values `clear | resume |
 *     logout | prompt_input_exit | other`, all admitted. The bridge maps Pi's
 *     `SessionShutdownEvent.reason` once, with the session's mode: `new` is
 *     `clear`, `resume` and `fork` are `resume`, `quit` is
 *     `prompt_input_exit` in the terminal and `other` elsewhere, and Pi
 *     `reload` runs no SessionEnd (D-CF5-03). `logout` never fires,
 *     because Pi's `/logout` does not end the session. Dispatch compares a
 *     matcher with the mapped value.
 *
 *   - **PreCompact** / **PostCompact** (D-CF5-04, PDEF-08): Claude values
 *     `manual | auto`, both admitted. Pi `SessionBeforeCompactEvent` and
 *     `SessionCompactEvent` carry a `reason` of `manual`, `threshold`, or
 *     `overflow`; `compactTrigger` in `bridges/hooks/payloads/compact-trigger.ts`
 *     maps `manual` to `manual` and the other two to `auto`. Dispatch
 *     compares a matcher with the mapped trigger.
 *
 *   - **UserPromptSubmit**: omitted entirely. Claude has no upstream
 *     matcher support for this event (a plugin author may write a matcher
 *     thinking it filters prompts); its `none` rule in `MATCHER_RULES`
 *     marks the no-matcher-support disposition, and the absence here
 *     confirms it.
 *
 *   - **Stop**: omitted entirely, same disposition as UserPromptSubmit.
 *     Claude's `Stop` event has no upstream matcher support; its `none`
 *     rule in `MATCHER_RULES` is the sole handler and the absence here
 *     confirms it (ADMIT-01).
 *
 *   - **UserPromptExpansion**: omitted entirely. Its matcher selects on an
 *     open command name (D-PG6-19), so no value set bounds it.
 *
 *   - **SubagentStart** and **SubagentStop**: omitted entirely. An agent type
 *     is an open name.
 *
 *   - **PreModelSwitch** and **PostModelSwitch** select on a model
 *     name (D-RG3-01), and a closed set would drop a matcher that names no
 *     model in it, which Claude Code keeps (D-RG3-02).
 *
 *   - **StopFailure** (ADMIT-01 / SFAIL-03): the upstream error-type
 *     vocabulary is a closed set. Membership is exact and case-sensitive.
 *     A `|` list matcher is admitted when at least one listed type is in the
 *     set (D-BG-302). A list or pattern matching no type trips TOOL-02
 *     as `closed-set` (D-58-06).
 */
export const NON_TOOL_EVENT_CLOSED_SETS = {
  // D-CF5-01 / D-CF1-10..12: Claude Code's whole SessionStart `source`
  // vocabulary, built from the `SESSION_START_SOURCES` single source of truth.
  SessionStart: new Set<string>(SESSION_START_SOURCES),
  // D-CF5-02 / D-CF1-10: Claude Code's whole SessionEnd `reason` vocabulary,
  // built from the `SESSION_END_REASONS` single source of truth.
  SessionEnd: new Set<string>(SESSION_END_REASONS),
  // D-CF5-04 / PDEF-08: Pi's compact `reason` projects onto Claude's complete
  // trigger vocabulary: `manual` remains manual, while `threshold` and
  // `overflow` both project to `auto`.
  PreCompact: new Set(["manual", "auto"]),
  PostCompact: new Set(["manual", "auto"]),
  InstructionsLoaded: new Set<string>(INSTRUCTION_LOAD_REASONS),
  // UserPromptSubmit and Stop intentionally omitted -- their `none` rule in
  // MATCHER_RULES is their no-matcher-support disposition.
  // UserPromptExpansion is omitted too: its command name has no closed set.
  // SubagentStart and SubagentStop are omitted too: an agent type is open.
  // Model names have no closed set for either model switch event.
  // Notification is omitted too: no group drops for its matcher (D-RG9-03).
  // SFAIL-03: the closed error-type vocabulary for StopFailure, built from
  // the `STOP_FAILURE_ERROR_TYPES` single source of truth above. Membership
  // is exact; a `|` list is admitted when one listed type is a member
  // (D-BG-302).
  StopFailure: new Set<string>(STOP_FAILURE_ERROR_TYPES),
} satisfies Readonly<Record<ClosedSetEvent, ReadonlySet<string>>>;

// Only the pattern and values are data. Keep the script fixed and bound the
// time spent testing a plugin's expression, as for model names.
const SELECT_VALUES = new Script(
  "const pattern = new RegExp(source); for (const value of values) { if (pattern.test(value)) matches.push(value); }",
);
const NARROW_LIST_MATCHER = /^[\w|]+$/;
const WIDE_LIST_MATCHER = /^[\w|, -]+$/;

/**
 * The values a closed-set matcher lists, read as Claude Code reads it. A
 * StopFailure matcher made only of letters, digits, `_`, and `|` is a `|` list
 * (D-BG-302). A matcher of the other events made only of letters, digits, `_`,
 * `-`, spaces, `,`, and `|` is a list separated by `|` or `,` (CLOSEDLIST-01).
 * Each value is trimmed and empty values are dropped. For a regular
 * expression, admission and dispatch use the same set of matching values.
 * Callers handle the empty matcher and `*` as match-all.
 */
export function closedSetMatcherValues(event: BucketAEvent, rawMatcher: string): readonly string[] {
  const shape = event === "StopFailure" ? NARROW_LIST_MATCHER : WIDE_LIST_MATCHER;
  if (rawMatcher !== "" && !shape.test(rawMatcher)) {
    const sets: Partial<Record<BucketAEvent, ReadonlySet<string>>> = NON_TOOL_EVENT_CLOSED_SETS;
    const matches: string[] = [];
    try {
      SELECT_VALUES.runInNewContext(
        { source: rawMatcher, values: sets[event] ?? [], matches },
        { timeout: 500 },
      );
      return matches;
    } catch {
      // An invalid or timed-out expression selects no value and drops only this group.
      return [];
    }
  }

  return rawMatcher
    .split(/[|,]/)
    .map((value) => value.trim())
    .filter((value) => value !== "");
}
