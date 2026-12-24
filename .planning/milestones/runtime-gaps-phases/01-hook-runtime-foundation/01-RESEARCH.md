# Phase 1: Hook Runtime Foundation - Research

**Researched:** 2026-12-14
**Domain:** Claude Code hook handler types, hook dispatch and environment in the Pi hooks bridge
**Confidence:** HIGH for the code map and the variables; MEDIUM for the upstream behavior read from binary strings

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

(Copied verbatim from `01-CONTEXT.md`, section "Implementation Decisions".)

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision below that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md` for the maintainer's review.

#### Upstream evidence

Read on 2026-12-14 from the saved copy of `https://code.claude.com/docs/en/hooks` and from the strings of the installed Claude Code 2.1.346 binary (`/home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.346/claude`). The binary holds its code as bytecode, so only its strings can be read.

- Which events take which handler type. Documents, section "Prompt-based hooks", confidence high. All five types (`command`, `http`, `mcp_tool`, `prompt`, `agent`): `PermissionDenied`, `PostToolBatch`, `PostToolUse`, `PostToolUseFailure`, `PreToolUse`, `Stop`, `SubagentStop`, `TaskCompleted`, `TaskCreated`, `TeammateIdle`, `UserPromptExpansion`, `UserPromptSubmit`. `command`, `http`, `mcp_tool`, and `prompt`, but not `agent`: `PermissionRequest`. `command`, `http`, and `mcp_tool` only: `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `Elicitation`, `ElicitationResult`, `FileChanged`, `InstructionsLoaded`, `Interrupt`, `MessageDisplay`, `Notification`, `PostCompact`, `PostModelSwitch`, `PreCompact`, `PreModelSwitch`, `PreSkillShellCommand`, `SessionEnd`, `StopFailure`, `SubagentStart`, `WorktreeCreate`, `WorktreeRemove`. `command` and `mcp_tool` only: `SessionStart`. `command` only: `Setup`.
- What Claude Code does with a type that an event does not take. It loads the hook and does not run it. Binary strings, confidence medium: `Hook failed to run (prompt-type hooks are not supported for <event> events (no conversation context is available). Use a command-type hook instead.`, `agent-type hooks are not supported for PermissionRequest events (...)`, and `mcp_tool hooks are not available for the '<event>' hook event (no MCP client context)`. The documents say of an `agent` hook on `PermissionRequest`: "Claude Code skips it and the permission flow proceeds unchanged". Not verified: whether the user sees the "Hook failed to run" line in a normal session or only in the debug log.
- Default timeouts. Documents, section "Timeouts", confidence high: `command`, `http`, and `mcp_tool` 600 seconds, `prompt` 30, `agent` 60. Events with their own default: `UserPromptSubmit`, `Interrupt`, `PreModelSwitch`, and `PostModelSwitch` 30 seconds, `MessageDisplay` 10 seconds, `SessionEnd` one shared budget of 1.5 seconds. Not verified: which default a `prompt` or `agent` hook gets on an event that has its own default.
- Concurrency. Documents, confidence high: the matching hooks of an event run in parallel. When more than 12 of them are `prompt` or `agent` hooks, 12 run at once, and the timeout of a waiting hook starts when the hook starts. This phase builds no cap. Phases 12 and 13 need it.
- The variables. Documents (`env-vars`), confidence high: `CLAUDE_CODE_CHILD_SESSION` is `1` in the commands of the Bash, PowerShell, and Monitor tools, in hook commands, and in status line commands, and it is not set for stdio MCP servers. `CLAUDE_PID` is Claude Code's own process id, in Bash and PowerShell tool commands and in hook commands. `CLAUDE_EFFORT` is the effort level (`low`, `medium`, `high`, `xhigh`, or `max`) in Bash tool commands and hook commands, it matches the `effort.level` field of the hook's stdin, and it is "only set when the current model supports the effort parameter". `CLAUDE_CODE_SESSION_ATTENDED` is in no document. The binary holds the name once, in a list of variable names, with no text around it.
- Not verified, for the phase research: what Claude Code does with a handler whose `type` is none of the five, the required fields of each type in its hook schema (the binary's schema strings can show them), and its dedupe key for the types other than `command`.

#### Handler type admission

- One closed table in `domain/components/hooks/` lists, for each admitted event, the handler types that Claude Code 2.1.346 runs on it. The table names all five types, so it can classify a `prompt` hook on `SessionStart` before this extension runs any `prompt` hook. A second closed set lists the types that this extension runs. After this phase it holds `command` only. Phases 11 to 14 each add one type to it.
- A handler has one of three results. First: Claude Code runs the type on the event and this extension runs the type, so the hook runs. Second: Claude Code runs the type on the event and this extension does not run the type yet, so the handler is dropped as today, and the plugin is `partially-available` with `{unsupported hooks}`. Third: Claude Code does not run the type on the event, so the hook never runs here either.
- The third result is not an unsupported feature, because Claude Code does not run that hook either. The plugin stays installable without `--partial`, as in Claude Code. The install row carries one new closed-set reason, `{hook type mismatch}`, the way `{orphan rewake}` works today (one reason for each plugin, severity `info`), and `info` names each such hook with its event, its matcher, its type, and the cause. The decision gets the ID D-RG1-02 in `.planning/PROJECT.md`. The wording of the reason and of the `info` line is the maintainer's to change.
- A hook of the third result is not put in the routing table. No message appears each time its event runs. The debug log gets one line when the plugin's hooks load.
- A handler whose `type` is none of the five stays a dropped handler with `{unsupported hooks}`, as today, unless the phase research finds a different Claude Code behavior. If it does, the plan stops at that point and records the finding for the maintainer.
- The hook schema requires the fields that Claude Code requires for each type: `url` for `http`, `prompt` for `prompt` and for `agent`, `server` and `tool` for `mcp_tool`. The phase research confirms the list from the binary's schema strings first. A handler of a known type that lacks a required field makes the hooks file malformed, so the plugin is `unavailable`, as a `command` handler with no `command` is today.

#### Decision model and timeouts

- Every executor returns the existing `HookExecResult`. The fold, the notices, the context cap, and `onFailure` stay as they are and read nothing that is specific to a type. `command` hooks block a call, add context, change tool input, and fail exactly as before. This phase changes no `command` behavior.
- The router is the default `HookExecutor`. It switches over the closed set of types that this extension runs, and the switch is exhaustive, so a new member of the set is a compile error until its executor exists. The router checks the type before the `async` and `asyncRewake` branch, because only `command` hooks run in the background in Claude Code.
- The default timeout of a hook is its declared `timeout`, else the default of its event when Claude Code gives the event one (`UserPromptSubmit` 30 seconds, `SessionEnd` the shared 1.5 seconds), else the default of its type: 600 seconds for `command`, `http`, and `mcp_tool`, 30 for `prompt`, 60 for `agent`. The type table holds all five defaults, so HTYP-02 is true in code before the other types run.
- The dedupe key (D-CF5-10) is built for each type by the type's own function. After this phase only `command` has one, and it gives the same key as today. Each later phase adds the key of its type with its executor, from upstream evidence.

#### One payload builder

- One module builds the stdin payload from the Claude event name, the Pi event, and the translation context. Both lanes call it. The second `TRANSLATORS` table in `bridges/hooks/async-rewake/registry.ts` goes. The payload of each event stays the same, byte for byte.

#### Hook variables

- `prepareHookEnv` sets `CLAUDE_CODE_CHILD_SESSION` to `1` and `CLAUDE_PID` to the id of the Pi process that runs the hook, for every hook command, in both lanes. In a pi-subagents child, `CLAUDE_PID` is the id of the child's own Pi process. Neither variable is put on `process.env` (HVAR-01).
- `prepareHookEnv` sets `CLAUDE_EFFORT` from the same value that the stdin builder uses for `effort.level` (D-PG6-10: Pi's `low`, `medium`, `high`, `xhigh`, and `max` as themselves, and nothing for `off` and `minimal`). It sets the variable on every event, also on the events whose stdin has no `effort` field. When the session has no such level, the hook environment has no `CLAUDE_EFFORT`, and a value that Pi inherited from its own parent is removed from it, so the variable never differs from the stdin.
- The three variables come after the `process.env` spread, so a value that Pi inherited never wins over them.
- `CLAUDE_CODE_SESSION_ATTENDED`: the extension never sets it, because Claude Code 2.1.346 documents no contract for it. The decision gets the ID D-RG1-01 in `.planning/PROJECT.md`. A value that Pi inherited from its own parent is not removed, as for every other inherited `CLAUDE_CODE_*` variable (`docs/env-vars.md`, "Inherited `CLAUDE_CODE_*` / `ANTHROPIC_*` vars are not scrubbed"). Success criterion 4 of the roadmap is reworded to say this.
- The three variables do not reach Bash tool commands, where Claude Code also sets them. Pi's bash tool takes its environment from `process.env`, which MCP servers and every other child process also get, and Claude Code does not give `CLAUDE_CODE_CHILD_SESSION` to stdio MCP servers. Pi gives an extension no environment for one call of its built-in bash tool, and a bash tool of our own is out of this milestone. `docs/env-vars.md` names this as a Pi gap, with no request to Pi (D-RG-02), under the ID D-RG1-03, and Phase 17 lists it in the milestone summary. D-RG1-03 also amends D-CF5-16, which deferred the four variables.

#### Documents

- `docs/env-vars.md`: the Hooks table and the overview matrix get a row for each of the four variables, with its delivery or its reason. The "Not delivered" list loses `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_EFFORT` for hooks and says what Bash tool commands still lack.
- `docs/hooks-compatibility.md`: the "Handler types" section says which events take which type in Claude Code, and what the user sees for each of the three results.
- `docs/output-catalog.md`: an entry for the install row with `{hook type mismatch}` and for the `info` line.
- An evidence file, `docs/research/claude-hook-handler-types.md`, pins the (event, type) table, the default timeout of each type and event, the required fields of each type, and the strings that support them, with the Claude Code version and the date.
- BACKLOG `HOOKENV-01` says what this phase delivered and what stays open.

#### Decided autonomously

- [Admission] Q: "Where does the (event, type) table live?" → Selected: "A new module under domain/components/hooks/, beside partition.ts, which reads it" — one file, and only the partition and the timeout module read it.
- [Admission] Q: "What happens each time the event of a hook of the third result runs?" → Selected: "Nothing for the user, and one debug line when the hooks load" — a notice can be added later in one place, and the install report and info already name the hook.
- [Decision model] Q: "Does this phase build the reader for an {ok, reason} answer?" → Selected: "No. It lands with the first executor that reads such an answer (Phase 12 or 13)" — a reader with no caller fails the dead-code gate, and both phases wait for a maintainer decision.
- [Decision model] Q: "Does this phase build the shared abort helper (one AbortController for each run, bound to ctx.signal)?" → Selected: "No. The first phase that adds an executor that is not a process builds it in bridges/hooks/, and the later ones use it" — no caller exists in this phase, and the command lane keeps its own SIGTERM and SIGKILL timers, which already call unref().
- [Decision model] Q: "Is the JSON answer reader of command hooks exported for later executors now?" → Selected: "No. The phase that first needs it exports it" — an export without a second caller fails the dead-code gate.
- [Timeouts] Q: "Which default does a prompt or agent hook get on an event that has its own default?" → Selected: "The default of the event, as for command hooks. Phases 12 and 13 check this before they ship" — one line in the timeout module, and no such hook runs before those phases.
- [Variables] Q: "Which process id does CLAUDE_PID hold in a pi-subagents child?" → Selected: "The id of the child's own Pi process, which runs the hook" — HVAR-01 says so, and it is one expression.
- [Documents] Q: "Do the compatibility rows for Interrupt, PreSkillShellCommand, PreModelSwitch, and the other Notification types land in this phase?" → Selected: "No. Phase 17 writes them with the BACKLOG entries of GAPS-04" — they are document rows that no code of this phase touches.
- [Documents] Q: "Where is the evidence file?" → Selected: "docs/research/claude-hook-handler-types.md" — the folder already holds the hook research that the code cites.

### Claude's Discretion

- The names of the new modules, types, and functions, and how the router, the type table, and the timeout module are split into files, within the fallow zones and the complexity gates.
- Whether the handler type table is one record of specifications (default timeout, dedupe key, executor) or separate tables, as long as a type that this extension runs cannot lack any of the three at compile time.
- The exact text of the `info` line for a hook of the third result, within the grammar of `docs/output-catalog.md`.

### Deferred Ideas (OUT OF SCOPE)

- The reader for an `{ok, reason}` answer and the cap of 12 running `prompt` or `agent` hooks: Phases 12 and 13.
- The shared abort helper for executors that are not a process: the first of Phases 11 to 14 that ships.
- `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` for Bash tool commands: a named Pi gap (D-RG1-03) that Phase 17 lists.
- The compatibility rows and BACKLOG entries for `Interrupt`, `PreSkillShellCommand`, `PreModelSwitch`, and the other `Notification` types: Phase 17 (GAPS-04).
- A notice each time the event of a hook of the third result runs, as Claude Code's "Hook failed to run" line may be: open until someone verifies that Claude Code shows that line to the user.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| HTYP-01 | One router over handler types; admission by the closed (event, type) table of Claude Code 2.1.346 | Q1, Q2, Q3, Q5, Q6, Q9 below; table in "The (event, type) table"; router in Pattern 2 |
| HTYP-02 | A default timeout per handler type beside the event defaults | Q8; Pattern 3 |
| HVAR-01 | `CLAUDE_CODE_CHILD_SESSION=1` and `CLAUDE_PID` in every hook command, both lanes, never on `process.env` | Q10; Pattern 5 |
| HVAR-02 | `CLAUDE_EFFORT` equal to the stdin `effort.level` | Q10; Pattern 5 |
| HVAR-03 | `CLAUDE_CODE_SESSION_ATTENDED` stays unset (D-RG1-01), documented | Q10, Q11, Q12 |
</phase_requirements>

## Summary

The bridge already has every seam this phase needs. `HookExecutor` is the one per-entry executor seam, and `dispatchHookExec` is its default in three places in `bridges/hooks/dispatch.ts`. `prepareHookEnv` is the one environment builder for both lanes, and `buildTranslationContext` already computes the `effort` value for every dispatch in both lanes. The handler admission is one literal, `handler.type === "command"`, in `partitionHandlers`. So the phase is mostly a set of small, local changes: a new domain table, a router module, a moved `TRANSLATORS` table, a type-default fallback in `resolveTimeoutSeconds`, three lines in `prepareHookEnv`, and a schema change.

The two costly parts are not in the hooks bridge. First, the new reason `{hook type mismatch}` must travel the same way `{orphan rewake}` does today: about 20 production sites in the resolver, install, update, enable, import, and reconcile rows, plus the closed-set tests, `docs/json-output.md`, and the output catalog with its byte counters. Second, `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID` appear in every hook run. The cucumber runs step compares the whole record, and it adds every `CLAUDE_*` variable that a table leaves out as an extra column. So every existing whole-runs table (221 header rows in 22 feature files) must gain two columns, and the harness needs a token for the Pi process id, because it changes on every run.

Two upstream findings change what the plan can promise. Claude Code 2.1.346 appears to ignore a hook entry whose `type` is unknown, with a warning, and keep the rest of the file (MEDIUM). CONTEXT says the plan stops at that point and records the finding. And the installed-plugin `info` arm reads only the record (RMV-04, INFO-11), which holds no dropped or mismatched hooks, so the `info` line for a third-result hook on an installed plugin needs a source that is not the record. Persisting it would touch the state generation (GEN-01, GEN-05), so the plan should avoid that.

**Primary recommendation:** Build `domain/components/hooks/handler-types.ts` (table, type defaults, runnable set, classifier), a `bridges/hooks/handler-router.ts` default executor keyed by a total `Record<RunnableHandlerType, …>`, and a `bridges/hooks/hook-payload.ts` payload module. Leave third-result hooks out of the staged file. Copy the `orphanRewake` path for the new reason. Plan the cucumber table update as its own wave with a `{pi pid}` token.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| (event, type) table, type defaults, runnable set | domain (`domain/components/hooks/`) | -- | Pure data; partition (domain) and timeout (bridges-hooks) read it; bridges-hooks may import domain |
| Three-result partition and schema | domain (`partition.ts`, `schema.ts`, `hooks.ts`) | -- | Parsing is domain today |
| Resolver field for the new reason | domain (`hooks-resolution.ts`, `resolver-types.ts`) | orchestrators (row builders) | Same as `orphanRewake` |
| Install/update/enable/import/reconcile row reason | orchestrators | shared (notification types, wire, reasons) | Rows are built in orchestrators; vocabulary in shared |
| `info` line per mismatched hook | orchestrators (`plugin/info.ts`) | shared (`concerns/hooks.ts` summary entry) | Info composes rows |
| Router (default executor), dedupe key per type | bridges-hooks | -- | The runtime dispatch lives there |
| Payload builder | bridges-hooks (`hook-payload.ts`) | -- | Both lanes are bridges-hooks |
| Timeout precedence | bridges-hooks (`timeout.ts`) | domain (type defaults) | Existing owner |
| Hook variables | bridges-hooks (`hook-env.ts`) | bridges-hooks (`translation-context.ts`) | Existing one builder for both lanes |
| Decision rows, docs | `.planning/PROJECT.md`, `docs/` | -- | Documents |

## Answers to the 14 questions

### Q1. Upstream handler types

**(a) Required and optional fields.** The hooks document, section "Hook handler fields", lists them [CITED: code.claude.com/docs/en/hooks, saved copy `scratchpad/docs/hooks.md` ~lines 423-620]:

| Type | Required | Optional |
|------|----------|----------|
| all | `type` | `if`, `timeout`, `statusMessage`, `once` |
| `command` | `command` | `args`, `shell`, `async`, `asyncRewake`, `rewakeMessage`, `rewakeSummary`, `onFailure` (and the others in the existing schema) |
| `http` | `url` | `headers`, `allowedEnvVars`, `onFailure` |
| `mcp_tool` | `server`, `tool` | `input` |
| `prompt` | `prompt` | `model` |
| `agent` | `prompt` | `model` |

The binary's schema strings name the same fields with descriptions: `"Shell command hook type"`, `"HTTP hook type"`, `"MCP tool hook type"`, `"LLM prompt hook type"`, `"Agentic verifier hook type"`, `"URL to POST the hook input JSON to"`, `"Name of an already-configured MCP server to invoke"`, `"Name of the tool on that server to call"`, `"Arguments passed to the MCP tool. String values support ${path} interpolation…"`, `"Prompt to evaluate with LLM. Use $ARGUMENTS…"`, `"Prompt describing what to verify…"`, `"Model to use for this agent hook… If not specified, uses Haiku."`, `"Timeout in seconds for agent execution (default 60)"`. Requiredness is not visible in strings: a zod `.optional()` leaves no string. So the required list rests on the document (HIGH), and the binary corroborates the field names only (MEDIUM). This matches CONTEXT's list exactly: `url` for `http`, `prompt` for `prompt` and `agent`, `server` and `tool` for `mcp_tool`.

**(b) Unknown `type`.** The binary holds these strings [VERIFIED: strings of the 2.1.346 binary, `scratchpad/cc-strings.txt`, read this session]: `Hook entry must be an object; received `, `Hook entry "type" must be a string; received `, `Unknown hook type "`, `Hook entry has no "type"`, `Hook event "`, `; entry ignored. Valid types: `, `. This entry was ignored.`, and the plugin context `: unknown hook event; entry ignored`. The changelog says: "Fixed a malformed hooks entry in `settings.json` no longer invalidating the entire file" (line 10084) and "an unrecognized hook event name in `settings.json` no longer causes the entire file to be ignored" (line 10513) [CITED: saved `changelog.md`]. **Finding (MEDIUM):** Claude Code skips the one entry with an unknown type, warns, and loads the rest. It is not a whole-file failure. Which loader uses these strings for a plugin's `hooks.json` (as against `settings.json`) is not proven from strings.

What this means for the plan: today an unknown type is a dropped handler, so the plugin needs `--partial` (`{unsupported hooks}`). Claude Code also never runs such a hook, and it does not reject the plugin. Under D-RG-01 ("parity means parity with what Claude Code can do"), asking for `--partial` here is the same divergence that D-RG1-02 removes for the third result. **CONTEXT says: "If it does, the plan stops at that point and records the finding for the maintainer."** The plan must put this item behind a maintainer checkpoint and keep today's behavior until it is answered. The rest of the phase does not depend on it. The cheap answer, if the maintainer agrees, is to classify an unknown type as a fourth outcome that is reported like the third (installable, a reason, an info line), or to fold it into the third result with the cause "unknown type".

**(c) Is "Hook failed to run (…)" shown to the user?** No string evidence either way (LOW). The prefix reads like a non-blocking hook error. The hooks document says non-blocking errors show a "`<hook name> hook failed`" notice for some events, but no string ties this text to that notice. It stays open, as CONTEXT already defers.

**(d) Dedupe key.** PROJECT.md D-CF5-10 records the probed key for `command`: type, shell, command, args, if, rooted at the plugin's resolved source; first position, last fields [VERIFIED: `.planning/PROJECT.md` line 2512, read this session]. The hooks document says: "If you define the same handler in more than one settings file, it runs once. A plugin's or skill's copy of the same handler stays separate." [CITED: saved `hooks.md`]. No string evidence was found for the key of `http`, `mcp_tool`, `prompt`, or `agent` (search not exhaustive). Later phases need it; this phase builds only the `command` key.

### Q2. The (event, type) table for the 11 admitted events

From `hooks.md`, section "Prompt-based hooks" [CITED: saved `hooks.md` ~lines 4198-4245; same list in CONTEXT]:

| Event | `command` | `http` | `mcp_tool` | `prompt` | `agent` |
|-------|-----------|--------|-----------|----------|---------|
| `SessionStart` | ✓ | -- | ✓ | -- | -- |
| `UserPromptSubmit` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `PreToolUse` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `PostToolUse` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `PostToolUseFailure` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `PreCompact` | ✓ | ✓ | ✓ | -- | -- |
| `PostCompact` | ✓ | ✓ | ✓ | -- | -- |
| `SessionEnd` | ✓ | ✓ | ✓ | -- | -- |
| `Stop` | ✓ | ✓ | ✓ | ✓ | ✓ |
| `StopFailure` | ✓ | ✓ | ✓ | -- | -- |
| `UserPromptExpansion` | ✓ | ✓ | ✓ | ✓ | ✓ |

A "--" cell is the third result. Note that `http` on `SessionStart` is a third result too, not only `prompt` and `agent`. The `mcp_tool` cell of `SessionStart` is ✓: Claude Code skips it only at launch, with the debug line `mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)`, and runs it on the other sources. That nuance belongs to Phase 14; this phase classifies `mcp_tool` on `SessionStart` as the second result (dropped, `{unsupported hooks}`).

**Coverage-proof pattern to copy.** `extensions/pi-claude-marketplace/domain/components/hook-events.ts` line 75: `type _BucketAEventsCoverageProof = _AssertNever<_UnregisteredHookEvent>;` [VERIFIED: grep of hook-events.ts this session]. The simpler pattern that the code also uses is a total record keyed by `BucketAEvent`, as `BLOCKING_EVENT_DEFAULT_SECONDS: Record<BucketAEvent, number | undefined>` in `bridges/hooks/timeout.ts` [VERIFIED: timeout.ts lines 70, 76: `UserPromptSubmit: 30,` and `SessionEnd: SESSION_END_BUDGET_SECONDS,`]. A `Readonly<Record<BucketAEvent, readonly ClaudeHandlerType[]>>` is a compile error when an admitted event is missing, which is the proof the table needs. Its unit test pins the table whole against the rows above.

### Q3. The partition today, and every site a new reason touches

**Partition.** `domain/components/hooks/partition.ts` [VERIFIED: partition.ts lines 15-23, 80-96, read this session]:

```ts
export type DroppedHook =
  | { kind: "event"; event: string }
  | { kind: "group"; event: BucketAEvent; matcher: string; cond: "regex" | "unmapped-tool" | "no-matcher-support" | "closed-set"; }
  | { kind: "handler"; event: BucketAEvent; matcher: string; handlerType: string };
```

`partitionHandlers` does `if (handler.type === "command") supportedHandlers.push(handler); else dropped.push({ kind: "handler", event, matcher, handlerType: handler.type });`. `parseHooksConfig` (`domain/components/hooks.ts`) returns `{ok: true; value: HooksConfig; dropped: readonly DroppedHook[]; ifPredicates; declaresModule} | {ok: false; reason}`, and keys `ifPredicates` by `${event}|${groupIndex}|${handlerIndex}` over the filtered supported config. `recordHooksConfig` (`domain/hooks-resolution.ts`) pushes `"hooks"` into `unsupported` when `dropped` is not empty, sets `droppedHooks`, and sets `orphanRewake` from `hasOrphanRewake(hooks.value)`. `domain/resolver-types.ts` holds `DroppedHookSchema` (lines 43-67) with `DroppedHookDriftCheck` and `DroppedHookArmKeysMatch/Drift/Check` (70-97), and the materializable fields `orphanRewake: TOptional<TBoolean>` (178) and `droppedHooks` (179-185) [VERIFIED: resolver-types.ts, read this session].

**Recommended shape:** keep `DroppedHook` unchanged. Add a separate list beside it, for example `mismatched: readonly MismatchedHook[]` with `{ event: BucketAEvent; matcher: string; handlerType: ClaudeHandlerType }`, returned by `partitionHooks` and `parseHooksConfig`. A separate list keeps every `droppedHooks` consumer and its drift checks as they are. Add one resolver field, `hookTypeMismatches?: MismatchedHook[]` (or a boolean `hookTypeMismatch` plus the list), with a TypeBox schema and the same drift-check pattern as `DroppedHookSchema`.

**Consumers of `dropped` / `DroppedHook`:** `partition.ts`, `hooks.ts`, `hooks-resolution.ts`, `plugin-resolver.ts`, `resolver-types.ts`, `orchestrators/plugin/info.ts` (`projectDroppedHookEntries`, line 742) [VERIFIED: grep this session].

**Consumers of `orphanRewake`** (the model for the new reason) [VERIFIED: grep this session, `extensions/`]:

| File | Line(s) | Role |
|------|---------|------|
| `domain/plugin-resolver.ts` | 192 | resolver field copy |
| `orchestrators/import/execute.ts` | 1321 | import row |
| `orchestrators/plugin/enable-disable.ts` | 518, 2976, 3266 | enable rows |
| `orchestrators/plugin/install-cascade.ts` | 431 | cascade member |
| `orchestrators/plugin/install-cascade.messaging.ts` | 136, 250-251 | cascade row reason |
| `orchestrators/plugin/install-flow-ledger.ts` | 480-484 | `reasons.push("orphan rewake")` |
| `orchestrators/plugin/install-flow-dependency-ledger.ts` | 167 | dependency install |
| `orchestrators/plugin/install-outcome.ts` | 1855-1860 | ledger summary |
| `orchestrators/plugin/shared.ts` | 118, 167 | `LedgerDegradationSignals.orphanRewake`, `degradationFromEnable` |
| `orchestrators/plugin/update-row.ts` | 145 | update row |
| `orchestrators/plugin/update-swap.ts` | 1741 | update swap |
| `orchestrators/reconcile/apply-outcomes.ts` | 156, 216 | apply rows |
| `orchestrators/reconcile/apply.ts` | 991-994 | apply |
| `orchestrators/reconcile/notify.ts` | 998, 1051, 1125 | reconcile rows |
| `orchestrators/types.ts` | 392 | `PluginUpdateUpdatedOutcome extends LedgerDegradationSignals` |
| `shared/notification-types.ts` | 49 | `Reason` union |
| `shared/notification-wire.ts` | 117 | wire table |
| `shared/notify-reasons.ts` | 294, 398 | reason severity/wording |

Adding the new signal to `LedgerDegradationSignals` (`plugin/shared.ts`) and `degradationFromEnable` carries it to most rows through the type checker. A field that is optional there will compile without reaching every row, which is the "optional-field silent-omission" class this project has met before; make it required (`boolean`) in `LedgerDegradationSignals` so every producer must set it.

`shared/probe-classifiers.ts` maps resolver notes and kinds to reasons (`"unsupported hooks"` at lines 78, 233, 335) [VERIFIED: grep this session]. The new reason does not come from notes, so it needs no classifier change unless the plan routes it through notes (not recommended).

**Tests and documents that pin the closed set** (all must change, additions at the end only):

- `test/architecture/notify-closed-set-locks.test.ts`: `REASON_ENROLLMENT: Record<Reason, true>` and the test titled `"OUT-08: Reason is the closed 82-entry reason set"` (line 233); the count becomes 83.
- `test/architecture/compat-01-no-expansion.test.ts`: the `EXPECTED_REASONS` literal list ("orphan rewake" at line 220); append the new reason at the tail with its comment, as the earlier additions are.
- `docs/json-output.md` line 959 lists the `Reason` values.
- `docs/output-catalog.md` and `test/architecture/catalog-uat/catalog-contract.test.ts`, which pins `EXPECTED_MODULE_COUNT = 24`, `EXPECTED_SECTION_COUNT = 25`, `EXPECTED_STATE_COUNT = 346`, `EXPECTED_UTF8_BYTES = 63_726`. A new catalog state (as `<!-- catalog-state: success-with-orphan-rewake -->` near line 672) needs a fixture in `test/architecture/catalog-uat/fixtures/plugin-install.ts` and new counter values [VERIFIED: read this session].
- Unit tests that name `orphan rewake` and will want a sibling case: `test/domain/{hooks-resolution,plugin-resolver}.test.ts`; `test/orchestrators/import/execute(.messaging).test.ts`; `test/orchestrators/marketplace/update.messaging.test.ts`; `test/orchestrators/plugin/{enable-disable,install-cascade,install-cascade.messaging,install-flow-ledger,install.messaging,install-outcome,shared,update-flow,update.messaging,update-row}.test.ts`; `test/orchestrators/reconcile/{apply-outcomes,apply,notify,reconcile.messaging}.test.ts`; `test/orchestrators/types.test.ts`; `test/shared/{notification-dispatch,notification-grammar,notification-resolve,notification-types}.test.ts`.

### Q4. Persistence

`state.json` persists nothing about dropped hooks or orphan rewake. `PERSISTED_HOOK_ENTRY_SCHEMA` is `{event: String, matcher?: String}`, and a record's `hookEntries` is required (GEN-05) and holds the supported subset only (D-100-02). The record's `compatibility` is `{installable, notes: string[], supported, unsupported}` [VERIFIED: `persistence/state-io.ts` lines 160-175, read this session]. `STATE_SCHEMA_VERSION` is 4.

What `info` reads for an installed plugin: `composeRecordComponents` (`orchestrators/plugin/info.ts` ~line 2043) takes hooks from `record.hookEntries` only ("no hooks file is opened", INFO-11, RMV-04). The not-installed (catalog) arm re-parses `<pluginRoot>/<hooksConfigPath>` and appends `projectDroppedHookEntries(dropped)` as `{kind: "lenient", event, supported: false, matcher?}`. The installed arm also builds `facts` through `installedPathFacts`, which reads the current catalog files for advisories (`advisoryFields([...facts.notes, ...inventory.notes])`, line 1980) [VERIFIED: info.ts lines 1960-1990, read this session]. `list` reads the record and the catalog verdict, not the hooks file [ASSUMED from the architecture doc; not re-read].

**So:** the third result can be derived at read time with no new persisted field for the catalog arm (re-parse, as `dropped` is today). For the installed arm, three options exist:

1. Derive it from the catalog read that `installedPathFacts` already does. No generation change. It shows the current catalog's hooks, which can differ from what was installed (same caveat as WR-09 advisories). **Recommended.** [ASSUMED: that `installedPathFacts` resolves the plugin's hooks; the planner must confirm by reading it.]
2. Write a note into the existing `compatibility.notes` array. No schema change, but `notes` feed `narrowResolverNotes` and the probe classifiers by prefix, so a new note text can change a reason by accident. Not recommended.
3. A new persisted field. Needs a generation bump (GEN-01, D-NBC-09) and `reset`. Rejected.

### Q5. The staged hooks file

Install stages the parsed supported subset: `hooksPhase` (`orchestrators/plugin/install-outcome.ts` ~1453-1490) re-reads the source `hooks.json`, runs `parseHooksConfig`, calls `writeHookConfig({hooksValue: parsed.value})`, and sets `installCtx.hookEntries = projectHookSummaryEntries(parsed.value)`; `update-swap.ts` ~1151-1175 does the same [VERIFIED: read this session]. The hydrate (`readAndCachePluginHooksWith`, `bridges/hooks/event-router.ts` 262-305) re-parses the staged file and caches it [VERIFIED: read this session].

**Recommendation: leave third-result hooks out of the staged file.** If `partitionHooks` puts them in `mismatched` and not in `supported`, then `parsed.value` already lacks them, the staged file lacks them, the hydrate never sees them, and the routing table never holds them. No bridge change is needed, and the `ifPredicates` keys stay correct because they are built over the filtered config. The "one debug line when the plugin's hooks load" then comes from where the mismatch is found: write it in `recordHooksConfig` or the resolver, once per plugin, or in `hooksPhase` at install. Keeping them in the staged file would need a skip in the hydrate and would make `hookEntries` disagree with the staged file. The cost of leaving them out: after install, only the catalog read (Q4 option 1) can name them.

One detail: CONTEXT says "the debug log gets one line when the plugin's hooks load". With the recommendation, the hydrate at `/reload` loads only the staged file, which no longer holds those hooks, so a debug line "at load" must come from the parse at install, update, or the resolver read. The plan should state which, and the debug line should go through `hookDebugLog` (`shared/debug-log.ts`).

### Q6. The router

Today [VERIFIED: dispatch.ts lines 72, 144, 315, 1034, 1325; dispatch-exec.ts; read this session]:

- `HookExecutor = (entry, event, ctx, pi: ExtensionAPI | undefined, runtime: HooksRuntime) => Promise<HookExecResult>` (dispatch.ts line 144).
- `import { dispatchHookExec } from "./dispatch-exec.ts";` (line 72), and `executor: HookExecutor = dispatchHookExec,` at lines 315 (`collectBucketOutcomes`), 1034, and 1325. `settle.ts` threads `executor?: HookExecutor` into `collectBucketOutcomes`; `RegisterHooksBridgeOptions.executor?` (event-router.ts line 811) forwards it.
- The first branch of `dispatchHookExec` is `if (entry.handlerDecl.asyncRewake === true || entry.handlerDecl.async === true)`, which spawns and registers the background process and returns a no-op result. The synchronous path follows.

**Smallest change:**

1. New module `bridges/hooks/handler-router.ts` that exports one function, the default executor (for example `routeHookHandler`), with the `HookExecutor` signature written out. It must not import the `HookExecutor` type from `dispatch.ts`, because `dispatch.ts` imports the router and a type import back would make a cycle that `fallow dead-code --circular-deps` reports [ASSUMED: fallow counts type-only imports in cycles; declare the signature locally or move the `HookExecutor` type into a leaf such as `routing-state.ts` to be safe].
2. In the router, a total `Record<RunnableHandlerType, HandlerSpec>` with one entry, `command: { execute: dispatchHookExec, dedupeKey: commandDedupeKey }`. A one-case `switch` fails ESLint: `sonarjs/no-small-switch` is `"error"` in the recommended preset that the production block spreads [VERIFIED: `node -e` over `eslint-plugin-sonarjs` this session printed `error`]. A total record gives the same compile-time guarantee CONTEXT asks for ("a new member of the set is a compile error until its executor exists").
3. The router reads `entry.handlerDecl.type`, checks it with a guard over the runnable set (`Object.hasOwn`, per `prefer-object-has-own`), and calls the spec's `execute`. An entry whose type is not runnable cannot reach the router after the partition; the guard's else branch writes one `hookDebugLog` line and returns the no-op result. A unit test covers that branch with a hand-built entry, so the pair keeps 100% direct coverage.
4. "Check the type first" means: the router decides the executor before `dispatchHookExec` runs, so the `async`/`asyncRewake` branch, which stays inside `dispatchHookExec`, is reached only for `command` hooks. Nothing moves out of `dispatchHookExec`.
5. In `dispatch.ts`, the three defaults become the router, and the `dispatchHookExec` import moves to the router. `dispatchHookExec` stays exported: the router imports it, and the tests (`test/bridges/hooks/dispatch-exec.test.ts`, `test/architecture/hooks-async-rewake.test.ts` lines 292, 352) call it directly.

No duplicate code: the router has no body that copies another module.

### Q7. One payload builder

Today `TRANSLATORS: Record<DispatchableEvent, (event: never, ctx: TranslationContext) => unknown>` exists twice, identical, at `dispatch-exec.ts` line 144 and `async-rewake/registry.ts` line 153. The synchronous lane calls `buildPayload(claudeEvent, event, transCtx)` (with `REQUIRED_EVENT_FIELDS` and the WR-03 debug probe); the async lane calls `TRANSLATORS[entry.claudeEvent](event as never, transCtx)` at line 373 with no probe [VERIFIED: read this session].

**Owner:** a new leaf `bridges/hooks/hook-payload.ts` holding `TRANSLATORS`, `REQUIRED_EVENT_FIELDS`, and `buildPayload`. It imports only `payloads/*`, `translation-context.ts` types, `domain/components/hook-events.ts`, and `shared/debug-log.ts`. That keeps it inside the bridges-hooks zone, and it imports none of the modules that `routing-state.ts`'s invariant names, so no cycle can form. Both lanes import it.

**Keep the function name `buildPayload`.** `test/bridges/hooks/dispatch-exec.test.ts` lines 1276-1403 pin the debug text `[hooks] buildPayload: <event> event missing required field …`. Keeping the name keeps that text; the tests move to `test/bridges/hooks/hook-payload.test.ts` with the function. The async lane gains the WR-03 probe; that changes only a debug line, not the payload bytes.

**Tests that pin the current shape:**

- `test/bridges/hooks/index.test.ts` lines 93-94: `// @ts-expect-error the barrel keeps TRANSLATORS internal` and `void ("TRANSLATORS" satisfies Public<"TRANSLATORS">);`. The new module must not be re-exported from `bridges/hooks/index.ts`.
- `test/architecture/hooks-translators.test.ts` reads `bridges/hooks/payloads/<kebab>.ts` and pins each `translate*` export; it does not name `dispatch-exec.ts` or `registry.ts`, so it does not change.
- `test/architecture/gate-targets.ts` lines 219-220 list `dispatch-exec.ts` and `async-rewake/registry.ts` as the shell-out exemptions (`SHELL_OUT_EXEMPT_TARGETS`). Neither new module spawns, so this does not change. The rule pack `child-process-chokepoint` also stays.
- `test/architecture/hooks-async-rewake.test.ts` line 278, `"keeps PreToolUse hook environments equal across sync and async lanes except the marker"`, is the HENV-02 drift guard; see Q10.

**fallow dupes:** removing the second table removes a duplicated block. The `fallow-ignore-next-line code-duplication` marker at `registry.ts` line ~512 (stdin wiring) is not in the table. After the move, run `npx fallow dupes` and check that every marker still spans a reported group; a marker over a line that is no longer in a group is not reported as stale, so delete and re-add only if needed.

### Q8. Timeouts

`bridges/hooks/timeout.ts` [VERIFIED: read this session]: `const COMMAND_DEFAULT_SECONDS = 600;` (line 38), `const SESSION_END_BUDGET_SECONDS = 1.5;` (line 44), `BLOCKING_EVENT_DEFAULT_SECONDS: Record<BucketAEvent, number | undefined>` with `UserPromptSubmit: 30,` and `SessionEnd: SESSION_END_BUDGET_SECONDS,`; `export function resolveTimeoutSeconds(opts: { raw; event; pluginId; lane: "blocking" | "background" }): number` (line 131). A declared positive finite value wins (capped on `SessionEnd`), else the fallback is `lane === "blocking" ? (BLOCKING_EVENT_DEFAULT_SECONDS[event] ?? COMMAND_DEFAULT_SECONDS) : COMMAND_DEFAULT_SECONDS` (line 143). Callers: `spawnAndCollect` in `dispatch-exec.ts` (lane `"blocking"`) and `ladderFor` in `async-rewake/registry.ts` lines 255-280 (lane `"background"`; a plain `async` hook gets no timer, D-PG5-17).

**Change:** add `handlerType: ClaudeHandlerType` to the options. Replace `COMMAND_DEFAULT_SECONDS` with `HANDLER_TYPE_DEFAULT_SECONDS[handlerType]` from the domain table, in both arms of the fallback. Both callers pass `"command"` (the background lane only ever runs `command` hooks). For `command` every result is identical: 600 stays 600, and the event defaults still come first. Update the comment at lines 31-37, which says the bridge supports no other types.

**Timeout scenario (success criterion 2).** `features/hook/failures.feature` lines 7-33, the outline "A failing prompt hook with onFailure block stops the prompt", has the row `timeout 1, sleep 3`, notice `…: timed out; blocking because onFailure is "block"` [VERIFIED: read this session]. `features/hook/compaction.feature` line 131 covers a failing `PostCompact` hook with a timeout, and `features/hook/async.feature` lines 294 and 508 cover the background lane. No scenario found shows a synchronous turn-event hook without `onFailure` that hangs, ends at its timeout, and lets the turn go on. **Such a scenario cannot fail without this phase's change**, because this phase changes no `command` behavior. It is a regression guard. The plan should either add it as a guard and say so, or point SC2 at the existing outline row; it should not claim it fails without the change.

### Q9. Dedupe key

`hookIdentity` (`bridges/hooks/dispatch.ts` lines 230-240) [VERIFIED: read this session]:

```ts
function hookIdentity(entry: RoutingEntry): string {
  const decl = entry.handlerDecl;
  return JSON.stringify([entry.resolvedSource, decl.type, decl.shell ?? "bash", decl.command, decl.args ?? null, decl.if ?? ""]);
}
```

`dedupeHooks` (line 247) keeps the first position and the last fields in a `Map`. **Change:** move the body into the router's `command` spec as `dedupeKey(entry)`, and make `hookIdentity` call `handlerSpecFor(entry).dedupeKey(entry)`. To avoid a cycle, `dispatch.ts` imports the router (it already will, for the default executor), and the router does not import `dispatch.ts`. The key string stays byte-identical, so the existing `dedupeHooks` tests pass unchanged. The comment "A command hook always has a command" moves with it.

### Q10. Variables

`prepareHookEnv` (`bridges/hooks/hook-env.ts` lines 87-119) [VERIFIED: read this session] builds:

```ts
const env: NodeJS.ProcessEnv = {
  ...process.env,
  CLAUDE_PROJECT_DIR: vars.projectDir,
  CLAUDE_PLUGIN_ROOT: vars.pluginRoot,
  CLAUDE_PLUGIN_DATA: vars.pluginData,
  ...Object.fromEntries(
    Array.from(entry.options.values, ([key, value]) => [hookOptionVariableName(key), value]),
  ),
  ...extra,
  // D-91-02: the session env spreads LAST so the authoritative per-dispatch
  // snapshot wins over both the live `process.env` and any per-lane `extra`.
  ...claudeSessionEnvFor(transCtx.sessionId),
};
```

then sets `CLAUDE_ENV_FILE` on `SessionStart`. `HookEnvContext` has `cwd`, `sessionId`, `ownSessionId` (lines 23-28). `TranslationContext` has `readonly effort?: { readonly level: ClaudeEffort };` (translation-context.ts line 67), and `buildTranslationContext` sets it from `dispatchEffort(ctx)` for every dispatch (lines 139, 150), in both lanes. The stdin sends `effort` only on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `Stop`, and `StopFailure` (D-PG6-10), but the value is computed for every event.

**Change:**

1. Add `readonly effort?: { readonly level: ClaudeEffort }` to `HookEnvContext`. Both callers already pass a `HookDispatchContext`, which has it, so no call site changes.
2. After the session spread: `CLAUDE_CODE_CHILD_SESSION: "1"`, `CLAUDE_PID: String(process.pid)`. Then `if (transCtx.effort === undefined) { delete env.CLAUDE_EFFORT; } else { env.CLAUDE_EFFORT = transCtx.effort.level; }`. The values come from the same object as the stdin, so they cannot differ.
3. Do not put these in `shared/session-env.ts` `claudeSessionEnvFor`: that producer also writes `process.env` (Pitfall 13 of the milestone research), which HVAR-01 forbids.
4. `CLAUDE_CODE_SESSION_ATTENDED`: no code. An inherited value rides the `process.env` spread, as every other inherited `CLAUDE_CODE_*` variable does.

`process.pid` in a pi-subagents child is the child Pi's own pid, because the extension runs inside that process. That is CONTEXT's choice.

**Unit tests that pin the whole environment and must change:** `test/bridges/hooks/hook-env.test.ts` (the first test, `"applies every SessionStart environment precedence layer"`, uses `assert.deepStrictEqual(environment, expectedEnvironment)` and saves and restores a `mutatedKeys` list; add the three names there and add cases for an inherited `CLAUDE_EFFORT` that is replaced and one that is removed); `test/bridges/hooks/dispatch-exec.test.ts` ~line 240; `test/bridges/hooks/async-rewake/registry.test.ts` ~line 2764; the HENV-02 drift guard `test/architecture/hooks-async-rewake.test.ts` line 278 (it compares the two lanes, so it passes as long as both lanes use `prepareHookEnv`) [VERIFIED: read and grep this session].

**Cucumber: reading a hook's environment and stdin.** The recorder writes every `CLAUDE_*` variable and `CLAUDECODE` with the stdin: `function isClaudeVariable(name: string): boolean { return name.startsWith("CLAUDE_") || name === "CLAUDECODE"; }` [VERIFIED: `features/lib/hook-recorder.ts` lines 72-75]. The step `Then the hooks record these runs:` (`features/step_definitions/hook/runs.steps.ts` line 164) turns each run into a record of stdin fields, `arguments`, and one column per variable (lines 103-124), and `recordTable` puts "the stated columns the records have, then the ones the table leaves out" (`features/lib/field-rows.ts` lines 88-99) [VERIFIED: read this session]. So the new variables show up automatically, in both lanes: the async-rewake and plain-async scenarios in `features/hook/async.feature` (lines 62-86, 208-232) already state whole runs of background hooks.

**Thinking level:** `Given pi runs with a scripted model that reasons` and `Given the user has set the thinking level "<level>"` (`features/step_definitions/model.steps.ts` lines 71-89). The outline "A tool hook receives the effort level <level> of the session" (`features/hook/tool-use.feature` ~line 1912) already states `effort` per run, and the next scenario, "under the thinking level minimal receives no effort", covers the absent case [VERIFIED: read this session]. A scenario with the plain scripted model has no effort (those tables have no `effort` column), so `CLAUDE_EFFORT` is absent there.

**Inherited values:** `Given pi runs with the scripted model, pi's built-in mcp, and the environment variable {string} set to {string}` (`features/step_definitions/mcp-server/configuration.steps.ts` lines 247-262) uses `writeLaunchEnvironment` and the extension `features/lib/pi-launch-environment.ts`, which copies variables into Pi's `process.env` before any session starts [VERIFIED: read this session]. A hooks topic step built the same way can start Pi with `CLAUDE_EFFORT=max` and `CLAUDE_CODE_SESSION_ATTENDED=1` inherited, and show that the hook gets no `CLAUDE_EFFORT` at level `off` and does get the inherited `CLAUDE_CODE_SESSION_ATTENDED`. The existing step loads Pi's built-in MCP; a hooks scenario needs its own step text (or a generalized one).

**CLAUDE_PID:** the harness does not expose Pi's pid today. `PiProcess` keeps `private readonly child: PiChild;` (`features/lib/pi-process.ts` line 133), and `spawnPi` in `features/lib/pi-rpc.ts` (lines 411-425) returns the child [VERIFIED: read this session]. The runs step needs a token, for example `{pi pid}`, for a `CLAUDE_PID` equal to the pid of a Pi the scenario started. That needs a `pid` getter on `PiProcess`, a record of started pids on the world, and a projection in `runRecord` (or in `hook-run-tokens.ts`). TUI-driven Pi runs (`When the user reloads pi in the terminal …`) need the same pid [ASSUMED: the TUI driver's child is the Pi node process]. A value that equals no started Pi stays raw, so a wrong pid fails the table.

### Q11. Documents

- `docs/env-vars.md` [VERIFIED: read this session]: the "Overview matrix" (lines 15-45) gets rows for `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, `CLAUDE_EFFORT` (Hooks `E`, Bash `✗` with a footnote to D-RG1-03), and `CLAUDE_CODE_SESSION_ATTENDED` (Hooks `✗`). The "Hooks" table (lines 111-133) gets four rows; its intro says "the remaining keys are hand-mirrored between the lanes", which is no longer true since both lanes call `prepareHookEnv` (fix if the plan touches the paragraph). "Not delivered" (lines 321-331) holds "**`CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_CODE_ENTRYPOINT`** -- identity and entrypoint semantics of a different host; Pi is not Claude Code and sets no host-identity var." and "**`CLAUDE_EFFORT`** (the environment variable) -- not set for Bash children, hooks, or MCP servers; deferred (EFRT-01, D-CF5-16)." Both lines change: `CLAUDE_CODE_ENTRYPOINT` stays not delivered; the Bash gap moves to a D-RG1-03 entry. "Skills content" (line 83) and "Commands content" (line 98) describe the `${CLAUDE_EFFORT}` token, which maps `off` and `minimal` to `low` (D-CF1-01). That is a different mapping from the stdin and variable (nothing for `off`/`minimal`, D-PG6-10); the new row must say so to avoid a reader thinking they match.
- `docs/hooks-compatibility.md` "Handler types" (lines 365-373) is a five-row table that marks `http`, `mcp_tool`, `prompt`, `agent` as ✗ "unsupported". It gains the (event, type) table or a link to the evidence file, and the three results. "Install-time disposition" (lines 605-631) has the bullet "any handler `type` other than `"command"`" under the partial drop; it needs the third result as a separate disposition (installable, `{hook type mismatch}`). The "Handler fields" row for `timeout` (line ~382) says "default 600 s"; add the type defaults. "Environment variables" (line 550) may also list variables [ASSUMED: not read].
- `docs/output-catalog.md`: a new catalog state for the install row with `{hook type mismatch}` and one for the `info` line, with the fixture and counter changes in Q3.
- `.planning/BACKLOG.md` `HOOKENV-01` (line 4862) [VERIFIED: read this session]: add an update line that names what shipped and what stays open (Bash tool commands, D-RG1-03; `CLAUDE_CODE_SESSION_ATTENDED`, D-RG1-01).
- READMEs: `grep` for `CLAUDE_EFFORT`, `CLAUDE_PID`, `CHILD_SESSION`, `handler type`, `http hook`, `prompt hook` in `README*.md` found nothing [VERIFIED: grep this session]. No README change.
- `docs/research/claude-hook-handler-types.md`: the evidence file (new).

### Q12. Decision rows

Key Decisions table, `.planning/PROJECT.md` (header at line 2126). Row shape, as D-RG-01 (line 2822), D-RG-02 (2823), and D-PG6-10 (2721) [VERIFIED: read this session]:

```markdown
| **D-ID (milestone, phase, how settled, date): title**: detail | rationale and evidence | -- Locked (...) |
```

New rows: D-RG1-01 (`CLAUDE_CODE_SESSION_ATTENDED` never set; inherited value not removed), D-RG1-02 (third result: installable, `{hook type mismatch}`, info line, not routed, one debug line), D-RG1-03 (the three variables do not reach Bash tool commands; named Pi gap; amends D-CF5-16). D-CF5-16 (line 2518) ends "-- Deferred"; per the AGENTS.md rule, add "amended by D-RG1-03" to that row. The "Upstream parity" constraint (PROJECT.md line 2112, and the AGENTS.md "Constraints" copy) already cites D-RG-01; D-RG1-02 applies D-RG-01 and does not amend a constraint, so no constraint line needs a new ID. If the maintainer changes the unknown-type behavior (Q1b), that decision is a new row too.

### Q13. Validation Architecture

See the `## Validation Architecture` section below.

### Q14. Pitfalls

See `## Common Pitfalls`.

## Standard Stack

No new packages. The phase uses what the project already has.

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `typebox` | project devDependency (Pi aliases 1.3.27 at runtime) | `HOOK_HANDLER_SCHEMA` with `if`/`then` (and `allOf`) | Existing schema module |
| `node:test` | Node built-in | unit tests | Project standard |
| `@cucumber/cucumber` | project devDependency | behavioral scenarios | Project standard |

**Installation:** none.

## Package Legitimacy Audit

None -- this phase installs no external package.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
hooks.json (plugin source)
   │ parseHooksConfig ── HOOKS_VALIDATOR (per-type required fields) ── malformed → unavailable
   ▼
partitionHooks ── reads EVENT_HANDLER_TYPES + RUNNABLE_HANDLER_TYPES
   ├─ runs        → supported (staged hooks.json, hookEntries, routing table)
   ├─ not yet     → dropped (kind handler) → {unsupported hooks}, partially-available
   ├─ mismatch    → mismatched → resolver field → {hook type mismatch} (info) on rows; info lines; one debug line
   └─ unknown type→ dropped today (maintainer checkpoint, Q1b)
   ▼
/reload: hydrate staged file → RoutingEntry per handler
   ▼
Pi event → dispatch.ts matchingHooks → dedupeHooks (key from router spec) → executor (default: handler-router)
   ▼
handler-router: spec = SPECS[type] (Record<RunnableHandlerType, …>) → command: dispatchHookExec
   ├─ async/asyncRewake → registry.spawnAndRegister → buildPayload (hook-payload.ts) → prepareHookEnv
   └─ sync → buildPayload (hook-payload.ts) → prepareHookEnv → spawnAndCollect (resolveTimeoutSeconds with handlerType)
   ▼
HookExecResult → existing fold, notices, onFailure
```

### Recommended Project Structure

```
extensions/pi-claude-marketplace/
├── domain/components/hooks/handler-types.ts   # NEW: table, type defaults, runnable set, classifier
├── domain/components/hooks/partition.ts       # three results + unknown
├── domain/components/hooks/schema.ts          # allOf of per-type if/then
├── bridges/hooks/handler-router.ts            # NEW: default executor, per-type spec (execute, dedupeKey)
├── bridges/hooks/hook-payload.ts              # NEW: TRANSLATORS, REQUIRED_EVENT_FIELDS, buildPayload
├── bridges/hooks/timeout.ts                   # handlerType parameter
└── bridges/hooks/hook-env.ts                  # three variables
test/ mirrors each path (source-test pairing)
```

### Pattern 1: Domain handler-type table

```ts
// Source: pattern of hook-events.ts / timeout.ts total records (read this session)
export const CLAUDE_HANDLER_TYPES = ["command", "http", "mcp_tool", "prompt", "agent"] as const;
export type ClaudeHandlerType = (typeof CLAUDE_HANDLER_TYPES)[number];

const EVERY: readonly ClaudeHandlerType[] = CLAUDE_HANDLER_TYPES;
const NO_MODEL: readonly ClaudeHandlerType[] = ["command", "http", "mcp_tool"];

const EVENT_HANDLER_TYPES: Readonly<Record<BucketAEvent, readonly ClaudeHandlerType[]>> = {
  SessionStart: ["command", "mcp_tool"],
  UserPromptSubmit: EVERY,
  PreToolUse: EVERY,
  PostToolUse: EVERY,
  PostToolUseFailure: EVERY,
  PreCompact: NO_MODEL,
  PostCompact: NO_MODEL,
  SessionEnd: NO_MODEL,
  Stop: EVERY,
  StopFailure: NO_MODEL,
  UserPromptExpansion: EVERY,
};

export const HANDLER_TYPE_DEFAULT_SECONDS: Readonly<Record<ClaudeHandlerType, number>> = {
  command: 600, http: 600, mcp_tool: 600, prompt: 30, agent: 60,
};

export const RUNNABLE_HANDLER_TYPES = ["command"] as const;
export type RunnableHandlerType = (typeof RUNNABLE_HANDLER_TYPES)[number];

export type HandlerAdmission = "runs" | "not-yet" | "type-mismatch" | "unknown-type";
export function classifyHandler(event: BucketAEvent, type: string): HandlerAdmission { /* … */ }
```

Export only what has a production reader (fallow dead-code): `classifyHandler` (partition), `HANDLER_TYPE_DEFAULT_SECONDS` (timeout), `RUNNABLE_HANDLER_TYPES`/`RunnableHandlerType` (router), `ClaudeHandlerType` (schema of the mismatched list). `CLAUDE_HANDLER_TYPES` can stay module-private unless the schema reads it.

### Pattern 2: Router as default executor

```ts
// bridges/hooks/handler-router.ts (sketch)
interface HandlerSpec {
  readonly execute: typeof dispatchHookExec;
  readonly dedupeKey: (entry: RoutingEntry) => string;
}
const SPECS: Readonly<Record<RunnableHandlerType, HandlerSpec>> = {
  command: { execute: dispatchHookExec, dedupeKey: commandDedupeKey },
};
export function routeHookHandler(entry, event, ctx, pi, runtime): Promise<HookExecResult> {
  const type = entry.handlerDecl.type;
  if (!isRunnable(type)) { hookDebugLog(/* … */); return Promise.resolve(NOOP_RESULT); }
  return SPECS[type].execute(entry, event, ctx, pi, runtime);
}
export function hookDedupeKey(entry: RoutingEntry): string { /* SPECS[type].dedupeKey */ }
```

The no-op result must be the same value `dispatchHookExec` returns for a background hook (find it in `dispatch-exec.ts`; do not invent a new one).

### Pattern 3: Timeout precedence

```ts
const typeDefault = HANDLER_TYPE_DEFAULT_SECONDS[opts.handlerType];
const fallback = opts.lane === "blocking" ? (BLOCKING_EVENT_DEFAULT_SECONDS[opts.event] ?? typeDefault) : typeDefault;
```

### Pattern 4: Schema with per-type required fields

`HOOK_HANDLER_SCHEMA` today is `Type.Unsafe<HookHandlerEntry>({ type: "object", required: ["type"], properties: {…}, if: {type: "object", properties: {type: {const: "command"}}, required: ["type"]}, then: {type: "object", required: ["type", "command"], properties: {command: {type: "string"}}} })` [VERIFIED: schema.ts, read this session]. Replace the single `if`/`then` with `allOf: [ {if: command, then: command string}, {if: http, then: url string}, {if: mcp_tool, then: server and tool strings}, {if: prompt, then: prompt string}, {if: agent, then: prompt string} ]`. Do not add `additionalProperties: false`: an architecture gate reads the hooks schema targets (`HOOKS_SCHEMA_TARGETS`), and the handler entry keeps its open index signature. Add the new optional fields to `HookHandlerEntry` only if a reader needs them (the partition does not).

### Pattern 5: Variables after the spreads

```ts
const env: NodeJS.ProcessEnv = {
  ...process.env,
  /* existing keys */,
  ...extra,
  ...claudeSessionEnvFor(transCtx.sessionId),
  CLAUDE_CODE_CHILD_SESSION: "1",
  CLAUDE_PID: String(process.pid),
};
if (transCtx.effort === undefined) {
  delete env.CLAUDE_EFFORT;
} else {
  env.CLAUDE_EFFORT = transCtx.effort.level;
}
```

`delete` on a computed env object: use `Reflect.deleteProperty(env, "CLAUDE_EFFORT")` if `@typescript-eslint/no-dynamic-delete` objects [ASSUMED: lint behavior; `delete env.CLAUDE_EFFORT` with a literal key normally passes].

### Anti-Patterns to Avoid

- **A branch per type in `dispatch.ts`:** the router owns the choice; dispatch stays type-free.
- **Admission by type alone:** the table is per (event, type). `http` on `SessionStart` is a mismatch, not "not yet".
- **Variables in `claudeSessionEnvFor`:** that producer writes `process.env`.
- **A one-case `switch`:** fails `sonarjs/no-small-switch`.
- **Exports with no production reader:** fails `fallow dead-code`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Effort level for the variable | A second thinking-level mapping | `transCtx.effort` from `buildTranslationContext` | Same object as the stdin, so they cannot differ |
| Env building | A per-lane env | `prepareHookEnv` | HENV-02 drift guard |
| Debug output | `console.*` | `hookDebugLog` | Rule pack `no-console` |
| Reason plumbing | A new signal path | `LedgerDegradationSignals` like `orphanRewake` | Type checker carries it |
| Schema conditionals | Hand-written field checks | TypeBox `allOf` + `if`/`then` | Existing validator compiles once |

## Common Pitfalls

### Pitfall 1: Every whole-runs cucumber table changes
**What goes wrong:** `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID` appear on every hook run. The runs step appends every unstated `CLAUDE_*` column, so 221 header rows in 22 feature files fail (`hook/tool-use.feature` 61, `hook/session.feature` 26, `hook/tool-failure.feature` 14, `hook/async.feature` 13, `hook/messages.feature` 12, `hook/failures.feature` 11, `hook/mcp-tool-names.feature` 10, `plugin/subagent-child.feature` 10, and 14 more) [VERIFIED: count of rows holding both `CLAUDECODE` and `CLAUDE_PLUGIN_ROOT`, python this session]. Reasoning-model scenarios also gain `CLAUDE_EFFORT` on every row, including `UserPromptSubmit`.
**How to avoid:** one plan for the harness token (`{pi pid}`) and a scripted mechanical edit that appends `CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID` with `1 | {pi pid}`; run `npm run check:features`. The real pi-subagents steps project fixed columns (`REAL_CHILD_COLUMNS`) and do not change.
**Warning signs:** a cucumber diff with two extra columns on every hook scenario.

### Pitfall 2: Existing records of affected plugins stay partially installed
**What goes wrong:** a plugin installed with `--partial` because of a `prompt` hook on `SessionStart` keeps `unsupported: ["hooks"]` in its record. `planConvergence` moves only when the supported set grows (`supportedSetGrew`, `orchestrators/reconcile/convergence.ts` ~line 500) [VERIFIED: read this session]; a shrink of `unsupported` alone triggers nothing. The record stays `partially-installed` until update or reinstall.
**How to avoid:** document it in the CHANGELOG line, or ask the maintainer whether a shrink should also converge. Do not widen convergence in this phase without a decision.

### Pitfall 3: Optional signal silently dropped
**What goes wrong:** an optional `hookTypeMismatch?` compiles at every row without reaching it.
**How to avoid:** a required boolean in `LedgerDegradationSignals`.

### Pitfall 4: Complexity gates on the partition
**What goes wrong:** a three-way (four-way) branch in `partitionHandlers` raises cognitive complexity; both `sonarjs/cognitive-complexity` 15 and `fallow health` `maxCognitive` 15 / `maxCyclomatic` 20 apply, with different algorithms.
**How to avoid:** put the decision in `classifyHandler` (a table lookup) and dispatch on its result with a `Record<HandlerAdmission, (…) => void>` or early returns.

### Pitfall 5: Type cycle between dispatch and router
**What goes wrong:** the router imports `HookExecutor` from `dispatch.ts`; `dispatch.ts` imports the router.
**How to avoid:** declare the signature in the router, or move `HookExecutor` into a leaf.

### Pitfall 6: Code that assumes `command`
`timeout.ts` comment lines 31-37; `on-failure.ts` line 140 (`` `[${entry.handlerDecl.command ?? ""}]: …` ``) and its header (lines 3-14) describe command hooks; `hookIdentity`'s comment. After this phase only `command` reaches them, so no behavior change, but the comments should say "command hook" plainly, and later phases revisit `on-failure.ts`.

### Pitfall 7: Async lane gains the WR-03 debug probe
The async lane now calls `buildPayload`, so a missing required field writes a debug line there too. Payload bytes do not change. Tests that read the debug log of the async lane may see one more line.

### Pitfall 8: Inherited `CLAUDE_EFFORT` in unit tests
`hook-env.test.ts` saves and restores named `process.env` keys. A test that sets `CLAUDE_EFFORT` on `process.env` must add it to `mutatedKeys`, or it leaks into other tests.

### Pitfall 9: Third-result scenario needs a valid hook file
A `prompt` hook on `SessionStart` must carry `prompt` after the schema change, or the plugin becomes `unavailable` (malformed). The fixture writer `features/lib/hook-files.ts` writes command hooks; it needs a form or a column for a non-command handler with its required field.

### Pitfall 10: Catalog counters
`EXPECTED_STATE_COUNT` and `EXPECTED_UTF8_BYTES` must be recomputed after the catalog entry is written; additions go at the end of the closed sets.

## Code Examples

See Patterns 1-5. Existing anchors (read this session): `hookIdentity` (dispatch.ts 230-240), `prepareHookEnv` (hook-env.ts 87-119), `resolveTimeoutSeconds` (timeout.ts 131-155), `DroppedHook` (partition.ts 15-23).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Claude Code ran only `command` hooks from plugins | Plugins may declare `prompt` and `agent` hooks | Claude Code changelog line 12177 | Plugins in the wild can carry these types |
| A malformed or unknown hook entry voided `settings.json` | Entry ignored, rest loads | Claude Code 2.1.101 / 2.1.122 (changelog lines 10513, 10084) | Supports the Q1b finding |
| `CLAUDE_EFFORT` deferred (D-CF5-16) | Set in hooks | this phase | Docs and BACKLOG change |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The unknown-type strings apply to plugin `hooks.json` loading, not only `settings.json` | Q1b | The maintainer decision rests on it |
| A2 | `installedPathFacts` resolves the plugin's current hooks, so the installed `info` arm can name mismatched hooks without a persisted field | Q4 | Installed `info` cannot show the lines; needs another source |
| A3 | fallow counts a type-only import in a cycle | Q6 | Only a safer layout than needed |
| A4 | The TUI-driven Pi's pid is reachable the same way as the RPC Pi's | Q10 | The `{pi pid}` token misses TUI scenarios |
| A5 | `list` reads no hooks file for an installed plugin | Q4 | Possibly another reader to update |
| A6 | `docs/hooks-compatibility.md` "Environment variables" section lists hook variables | Q11 | A missed doc row |
| A7 | `delete env.CLAUDE_EFFORT` passes lint | Pattern 5 | Use `Reflect.deleteProperty` |

## Open Questions (RESOLVED)

Each question is settled in `01-CONTEXT.md`, section "Settled after the phase research".

1. **Unknown `type` (Q1b).** Claude Code skips the entry and keeps the plugin (MEDIUM). RESOLVED: an unknown type stays `{unsupported hooks}`, as today, with no maintainer checkpoint. A type that the 2.1.346 table does not know may be one that a newer Claude Code runs.
2. **Installed `info` source for third-result hooks (Q4).** RESOLVED: `info` reads the plugin's current hooks file, and `state.json` gains no field (GEN-01). Assumption A2 is confirmed: in `orchestrators/plugin/info.ts`, `installableFacts` and `nonInstallablePathFacts` both pass the resolved plugin to `previewFileAdvisories`, so a path-source plugin gets its notes. One corner stays: `buildInstalledGitRow` returns `recorded` unless the state is `installable`, so an installed git-source plugin whose current files resolve `partially-available` gets no note.
3. **Where the one debug line is written (Q5).** RESOLVED: at the install, update, and enable parse, through `hookDebugLog`, and not at `/reload`.
4. **Existing partial records (Pitfall 2).** RESOLVED: a plugin that is already `--partial` stays partial until an update or a reinstall. `docs/hooks-compatibility.md` says so, and `apply` is not widened.
5. **SC2 timeout scenario (Q8).** RESOLVED: the existing row in `features/hook/failures.feature` and the unit tests guard success criterion 2. No new scenario.

## Environment Availability

Step 2.6: SKIPPED (no external dependencies identified). The phase is code, tests, and documents. The cucumber suite already runs in this worktree's toolchain.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, architecture), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| Config file | `package.json` scripts; `cucumber` profiles in the repo config |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| Direct coverage of one pair | `npm run test:coverage:direct -- <test path>` |
| One scenario | `npx cucumber-js --profile <adapter\|builtin> --name '<title>'` |
| A feature set | `npm run test:cucumber:profile -- --profile <adapter\|builtin> <paths>` |
| Feature lint | `npm run check:features` |
| Full suite (gate) | `npm run check` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HTYP-01 | Table pinned whole; `classifyHandler` for each (event, type) cell and an unknown type | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/handler-types.test.ts` | ❌ Wave 0 |
| HTYP-01 | Partition: runs / not yet / mismatch lists | unit | `… --test test/domain/components/hooks/partition.test.ts` | ✅ (extend) |
| HTYP-01 | Schema: missing `url`/`prompt`/`server`/`tool` is malformed | unit | `… --test test/domain/components/hooks/schema.test.ts` and `test/domain/components/hooks.test.ts` | ✅ (extend) [ASSUMED paths] |
| HTYP-01 | Resolver field, installable without `--partial` | unit | `… --test test/domain/hooks-resolution.test.ts test/domain/plugin-resolver.test.ts` | ✅ (extend) |
| HTYP-01 | Router: command goes to `dispatchHookExec`; non-runnable entry → debug line, no-op | unit | `… --test test/bridges/hooks/handler-router.test.ts` | ❌ Wave 0 |
| HTYP-01 | Dedupe key byte-identical for command | unit | `… --test test/bridges/hooks/dispatch.test.ts` | ✅ |
| HTYP-01 | One payload builder; payload bytes unchanged in both lanes | unit | `… --test test/bridges/hooks/hook-payload.test.ts test/bridges/hooks/async-rewake/registry.test.ts` | ❌ Wave 0 (hook-payload) |
| HTYP-01 | Reason closed set and catalog | architecture | `… --test test/architecture/notify-closed-set-locks.test.ts test/architecture/compat-01-no-expansion.test.ts test/architecture/catalog-uat/catalog-contract.test.ts` | ✅ (extend) |
| HTYP-01 | Install row `{hook type mismatch}` and `info` line for a `prompt` hook on `SessionStart`; no `--partial` needed | cucumber | `npx cucumber-js --profile adapter --name '<title>'` in `features/hook/configuration.feature` | ✅ file (new scenarios) |
| HTYP-02 | Type default when no event default; event default first; declared value first | unit | `… --test test/bridges/hooks/timeout.test.ts` | ✅ (extend) |
| HTYP-02 / SC2 | Command hook ends at timeout (regression guard) | cucumber | existing `features/hook/failures.feature` outline row (timeout 1, sleep 3) | ✅ |
| HVAR-01 | `CLAUDE_CODE_CHILD_SESSION=1`, `CLAUDE_PID=process.pid`, not on `process.env` | unit | `… --test test/bridges/hooks/hook-env.test.ts test/bridges/hooks/dispatch-exec.test.ts test/bridges/hooks/async-rewake/registry.test.ts test/architecture/hooks-async-rewake.test.ts` | ✅ (extend) |
| HVAR-01 | Both lanes in a real hook process | cucumber | every whole-runs table (sync) plus `features/hook/async.feature` rewake scenario (async) | ✅ (tables updated) |
| HVAR-02 | `CLAUDE_EFFORT` equals stdin level; absent at `off`/`minimal`; inherited value replaced or removed | unit | `… --test test/bridges/hooks/hook-env.test.ts` | ✅ (extend) |
| HVAR-02 | Level visible on every event | cucumber | `features/hook/tool-use.feature` effort outline and the minimal scenario | ✅ (extend) |
| HVAR-02 / HVAR-03 | Inherited `CLAUDE_EFFORT` removed; inherited `CLAUDE_CODE_SESSION_ATTENDED` kept | cucumber | new scenario with a launch-environment step | ❌ Wave 0 (step) |
| HVAR-03 | Never set by the extension | unit | `hook-env.test.ts` (absent when not inherited) | ✅ (extend) |

### Sampling Rate
- **Per task commit:** the owner test of each changed source file with the quick command, then `npm run test:coverage:direct -- <test path>`; for cucumber tasks, the one scenario by `--name` under both profiles when the scenario is profile-neutral.
- **Per wave merge:** `npm run check` on the combined tree (local-verification skill: the post-merge gate of each wave).
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/domain/components/hooks/handler-types.test.ts` — HTYP-01, HTYP-02
- [ ] `test/bridges/hooks/handler-router.test.ts` — HTYP-01
- [ ] `test/bridges/hooks/hook-payload.test.ts` — HTYP-01 (moves the `buildPayload` cases from `dispatch-exec.test.ts`)
- [ ] Harness: `{pi pid}` token (`PiProcess` pid, world record, projection in `runs.steps.ts` or `hook-run-tokens.ts`) and its architecture test beside `test/architecture/run-tokens.test.ts`
- [ ] Harness: a hooks launch-environment `Given` step; a non-command handler form in `features/lib/hook-files.ts`

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | no | -- |
| V4 Access Control | no | -- |
| V5 Input Validation | yes | TypeBox schema per handler type; malformed file → `unavailable` |
| V6 Cryptography | no | -- |
| V8 Data Protection | yes | Only the documented variables are added; no secret enters the hook env |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Inherited `CLAUDE_EFFORT` / `CLAUDE_PID` from a parent overriding the true value | Spoofing | Set after the `process.env` spread; remove `CLAUDE_EFFORT` when absent |
| Variables leaking to MCP servers or Bash through `process.env` | Information disclosure | Never write `process.env` (HVAR-01); keep out of `claudeSessionEnvFor` |
| Non-command handler executed by mistake | Elevation | Router admits only `RUNNABLE_HANDLER_TYPES`; partition keeps others out of the staged file |
| Hook text in debug lines | Information disclosure | `hookDebugLog` redacts through `redactShownText` |

## Project Constraints (from CLAUDE.md)

- Do not commit to `main`; branch `features/runtime-gaps`; no rebase; squash merges.
- Upstream parity is the default; a divergence needs a recorded decision ID or a Pi capability gap (D-RG-01, D-RG-02: never propose a change to Pi).
- A user-visible change ships a cucumber scenario under `features/` that fails without it.
- `npm run check` green (NFR-6): typecheck, ESLint (`--max-warnings 0`, sonarjs recommended, cognitive complexity 15), fallow (dead code, cycles, health `maxCognitive` 15 / `maxCyclomatic` 20, dupes, rule packs), Prettier, source-test pairing, unit, integration, cucumber both profiles, 100% direct coverage per pair.
- No `console.*` except `shared/debug-log.ts`; no `process.stdout`/`stderr`; output only through `shared/notification-dispatch.ts`.
- `child_process` only in the sanctioned files (`bridges/hooks/dispatch-exec.ts`, `bridges/hooks/async-rewake/registry.ts` among them).
- Exported functions declare return types; named exports; no test-only seams (dependencies are parameters).
- Comments cite durable IDs, not phases or plans.
- State generation (GEN-01, GEN-05): avoid a new persisted field.
- Closed sets are extended only at the end (`Reason`, wire table, reason table, json-output, catalog counters).
- Decision rows go in `.planning/PROJECT.md`; an amended constraint carries the ID.
- Never touch the real `~/.pi/agent`; tests use the hermetic home.

## Sources

### Primary (HIGH confidence)
- Codebase files read this session: `partition.ts`, `schema.ts`, `hooks.ts`, `hooks-resolution.ts`, `resolver-types.ts`, `state-io.ts`, `info.ts`, `install-outcome.ts`, `update-swap.ts`, `convergence.ts`, `dispatch.ts`, `dispatch-exec.ts`, `async-rewake/registry.ts`, `event-router.ts`, `routing-state.ts`, `timeout.ts`, `hook-env.ts`, `translation-context.ts`, `docs/env-vars.md`, `docs/hooks-compatibility.md`, `.planning/PROJECT.md`, `.planning/BACKLOG.md`, the cucumber harness files named above.
- Saved Claude Code documents (2026-12-14): `hooks.md` (handler fields, prompt-based hooks, timeouts), `env-vars.md` (lines 198, 233, 469, 475), `changelog.md`.

### Secondary (MEDIUM confidence)
- Strings of the Claude Code 2.1.346 binary (`cc-strings.txt`): schema descriptions, unknown-type and mismatch messages.

### Tertiary (LOW confidence)
- Whether "Hook failed to run" reaches the user; non-command dedupe keys.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new packages.
- Architecture: HIGH -- every seam read in source.
- Pitfalls: HIGH for the cucumber table impact (counted) and the closed sets; MEDIUM for the installed-info source.
- Upstream: HIGH for the table, timeouts, variables (documents); MEDIUM for unknown-type handling (strings).

**Research date:** 2026-12-14
**Valid until:** 2027-01-13 (upstream evidence pinned to Claude Code 2.1.346)
