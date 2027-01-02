// bridges/hooks/exec-result.ts
//
// HookExecResult discriminated-union outcome type for the hooks bridge
// (D-60-01).
//
// The wire-protocol parser (`./wire-protocol.ts`) maps a child process's
// exit code + stdout + stderr to one of four arms; the dispatch fold
// (`./dispatch.ts`) combines the arms of every matching hook and calls a
// per-Pi-event adapter (D-60-03). The four-arm union expresses
// outcome-as-data: an entry that blocks cannot ALSO mutate; an entry that
// mutates cannot ALSO stop.
//
//   - `noop`   -- entry ran, no structural effect on the Pi event surface.
//                 `suppressOutput` is the upstream Claude-shaped opt-out
//                 from echoing the hook's stdout to the user.
//   - `block`  -- entry refuses the operation. `reason` is a parsed
//                 `decision: "block"` / `permissionDecision: "deny"`
//                 reason, or the trimmed stderr of an exit 2. A deny applies
//                 at any exit code (D-CF5-11). `fromStderr` marks a stderr
//                 reason, which Claude Code shows after the hook's bracketed
//                 command (`[<command>]: <stderr>`); a JSON reason and an
//                 onFailure block carry no marker.
//   - `mutate` -- entry transforms the input/output. The wide field set
//                 covers every per-event mutate shape Claude documents
//                 (PreToolUse permission + input, PostToolUse output,
//                 UserPromptSubmit additionalContext); the per-event
//                 adapter narrows to the right Pi-side mutation.
//   - `stop`   -- entry signals end-of-chain via Claude's
//                 `continue: false` body.
//
// Every arm may also carry the hook's outputs, whatever it decided: its
// `additionalContext` (D-CF5-13) and its `systemMessage` (D-CF5-14). Claude
// Code keeps both on a block too, so a denied tool call still sends its
// context. The fold in `./dispatch.ts` joins every hook's context in routing
// order and keeps each hook's outcome, with its `systemMessage`, for the
// output carriers.
//
// A PostCompact result also carries `postCompactRun`, how the hook ended
// (D-BG-503). Only the exec layer sets it, and only the PostCompact notice
// reads it; no other event's result has it.
//
// A `noop` may also carry `failure`, the non-blocking error of a synchronous
// hook (D-PG5-10): an exit other than 0 and 2 with no JSON object on stdout,
// the exit 2 of a missing script (D-PG5-08), a command that cannot be
// spawned, or an exception in the runner. Only the
// exec layer and the wire protocol set it, and only the failure notices read
// it. A block, a mutation, and a stop decide something, so they carry none.
//
// A `noop` or a `mutate` of a skill's hook may also carry `succeeded`: the
// run counts as the success that removes a `once` hook (D-RG10-03). A `stop`
// carries it when a prompt hook finds its stop condition impossible
// (D-RG17-07). Only the exec layer sets it. Its absence means no success, so
// a writer that forgets it keeps the hook.
//
// The union is a pure leaf -- no imports, no module-level state. NFR-7
// (discriminated unions + exhaustive `kind` switches with no default arm)
// drives the shape: any future arm requires updating every `kind`-switch
// consumer.

/**
 * D-BG-503: how one PostCompact hook ended, as Claude Code reports it
 * after `/compact`: whether it succeeded (exit 0), and its output, untrimmed.
 * The line that shows it trims the output.
 */
export interface PostCompactRun {
  readonly succeeded: boolean;
  readonly output: string;
}

/** D-RG12-04: a prompt failure identifies the cause without exposing provider text. */
export type PromptFailureCause =
  | "unavailable-model"
  | "provider-error"
  | "aborted"
  | "timeout"
  | "capacity"
  | "missing-text"
  | "incomplete-text"
  | "invalid-json"
  | "invalid-fields"
  | "unavailable-input";

/** D-RG13-03: only the failure category can cross the child boundary. */
export type AgentFailureCause =
  | "unavailable-input"
  | "unavailable-model"
  | "registration"
  | "guard"
  | "delegate"
  | "timeout"
  | "capacity"
  | "tool-budget"
  | "missing-usage"
  | "invalid-fields"
  | "missing-result";

/**
 * D-PG5-10: why a synchronous hook failed. `exit` holds the stderr of a
 * nonzero exit as the hook wrote it. Only WorktreeCreate includes exit 2.
 * `missing-script` holds the stderr of an exit 2 that names a missing script
 * file (D-PG5-08); `spawn` and `run` hold the error text, with absolute paths
 * redacted, of a command that cannot be spawned and of an exception in the
 * runner. An HTTP failure holds the error text for the request. An MCP tool
 * failure holds a sentence of this extension, which can name the declared
 * server and tool but never quotes the server's answer (D-RG14-03).
 */
export type HookFailure =
  | { readonly kind: "timeout"; readonly seconds: number }
  | { readonly kind: "exit"; readonly stderr: string }
  | { readonly kind: "missing-script"; readonly stderr: string }
  | { readonly kind: "spawn"; readonly error: string }
  | { readonly kind: "output"; readonly error: string }
  | { readonly kind: "run"; readonly error: string }
  | { readonly kind: "http"; readonly error: string }
  | { readonly kind: "mcp"; readonly error: string }
  | { readonly kind: "prompt"; readonly cause: PromptFailureCause }
  | { readonly kind: "agent"; readonly cause: AgentFailureCause };

/**
 * D-60-01: four-arm discriminated outcome type. Every wire-protocol parse
 * and every dispatch fold resolves to exactly one of these arms; the
 * `kind` discriminator drives per-event adapter dispatch downstream.
 */
export type HookExecResult = {
  readonly terminalSequence?: string;
  readonly sessionTitle?: string;
  readonly initialUserMessage?: string;
  readonly reloadSkills?: boolean;
  readonly watchPaths?: readonly string[];
  readonly compactionInstructions?: string;
  readonly worktreePath?: string;
} & (
  | {
      kind: "noop";
      /** D-CPL7-06: the first line of stdout asked to run in the background. */
      readonly asyncOnStdout?: true;
      suppressOutput?: boolean;
      additionalContext?: string;
      systemMessage?: string;
      readonly postCompactRun?: PostCompactRun;
      readonly failure?: HookFailure;
      /** D-RG10-03: the run is a success that removes a skill's `once` hook. */
      readonly succeeded?: true;
    }
  | {
      kind: "block";
      reason?: string;
      fromStderr?: true;
      /** Requests that Pi end the turn after denying this tool call. */
      readonly endsTurn?: true;
      /** D-PG6-20: the hook's `hookSpecificOutput.suppressOriginalPrompt: true`. */
      suppressOriginalPrompt?: true;
      additionalContext?: string;
      systemMessage?: string;
      readonly postCompactRun?: PostCompactRun;
    }
  | {
      kind: "mutate";
      updatedInput?: unknown;
      updatedToolOutput?: unknown;
      updatedMCPToolOutput?: unknown;
      additionalContext?: string;
      permissionDecision?: "allow" | "deny" | "ask" | "defer";
      permissionDecisionReason?: string;
      systemMessage?: string;
      readonly postCompactRun?: PostCompactRun;
      /** D-RG10-03: the run is a success that removes a skill's `once` hook. */
      readonly succeeded?: true;
    }
  | {
      kind: "stop";
      stopReason?: string;
      additionalContext?: string;
      systemMessage?: string;
      readonly postCompactRun?: PostCompactRun;
      /** D-RG10-03: the run is a success that removes a skill's `once` hook. */
      readonly succeeded?: true;
    }
);
