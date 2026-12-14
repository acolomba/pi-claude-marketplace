# Phase 1: Hook Runtime Foundation - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 1 gives the hooks bridge one router for hook handler types, and it gives every hook command three Claude Code variables.

In scope:

- One closed table of (event, handler type) pairs that follows Claude Code 2.1.346, with a compile-time proof that it covers every admitted event.
- A router that is the default hook executor. It chooses the executor of a hook by the hook's type. `command` is the only type that runs after this phase.
- One default timeout per handler type, beside the per-event defaults that exist today.
- One payload builder for the synchronous lane and the async-rewake lane.
- The required fields of each Claude Code handler type in the hook schema.
- `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` in the environment of every hook command, through `prepareHookEnv` only.
- A recorded decision that `CLAUDE_CODE_SESSION_ATTENDED` stays unset.
- The documents and the cucumber scenarios for each change that a user can see.

Out of scope: any executor for `http`, `prompt`, `agent`, or `mcp_tool` hooks (Phases 11 to 14), hooks from `plugin.json` or the marketplace entry (Phase 2), any new hook event (Phases 3, 4, 9, 16), and the three variables for Bash tool commands.

Requirements: HTYP-01, HTYP-02, HVAR-01, HVAR-02, HVAR-03.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision below that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md` for the maintainer's review.

### Upstream evidence

Read on 2026-12-14 from the saved copy of `https://code.claude.com/docs/en/hooks` and from the strings of the installed Claude Code 2.1.346 binary (`/home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.346/claude`). The binary holds its code as bytecode, so only its strings can be read.

- Which events take which handler type. Documents, section "Prompt-based hooks", confidence high. All five types (`command`, `http`, `mcp_tool`, `prompt`, `agent`): `PermissionDenied`, `PostToolBatch`, `PostToolUse`, `PostToolUseFailure`, `PreToolUse`, `Stop`, `SubagentStop`, `TaskCompleted`, `TaskCreated`, `TeammateIdle`, `UserPromptExpansion`, `UserPromptSubmit`. `command`, `http`, `mcp_tool`, and `prompt`, but not `agent`: `PermissionRequest`. `command`, `http`, and `mcp_tool` only: `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `Elicitation`, `ElicitationResult`, `FileChanged`, `InstructionsLoaded`, `Interrupt`, `MessageDisplay`, `Notification`, `PostCompact`, `PostModelSwitch`, `PreCompact`, `PreModelSwitch`, `PreSkillShellCommand`, `SessionEnd`, `StopFailure`, `SubagentStart`, `WorktreeCreate`, `WorktreeRemove`. `command` and `mcp_tool` only: `SessionStart`. `command` only: `Setup`.
- What Claude Code does with a type that an event does not take. It loads the hook and does not run it. Binary strings, confidence medium: `Hook failed to run (prompt-type hooks are not supported for <event> events (no conversation context is available). Use a command-type hook instead.`, `agent-type hooks are not supported for PermissionRequest events (...)`, and `mcp_tool hooks are not available for the '<event>' hook event (no MCP client context)`. The documents say of an `agent` hook on `PermissionRequest`: "Claude Code skips it and the permission flow proceeds unchanged". Not verified: whether the user sees the "Hook failed to run" line in a normal session or only in the debug log.
- Default timeouts. Documents, section "Timeouts", confidence high: `command`, `http`, and `mcp_tool` 600 seconds, `prompt` 30, `agent` 60. Events with their own default: `UserPromptSubmit`, `Interrupt`, `PreModelSwitch`, and `PostModelSwitch` 30 seconds, `MessageDisplay` 10 seconds, `SessionEnd` one shared budget of 1.5 seconds. Not verified: which default a `prompt` or `agent` hook gets on an event that has its own default.
- Concurrency. Documents, confidence high: the matching hooks of an event run in parallel. When more than 12 of them are `prompt` or `agent` hooks, 12 run at once, and the timeout of a waiting hook starts when the hook starts. This phase builds no cap. Phases 12 and 13 need it.
- The variables. Documents (`env-vars`), confidence high: `CLAUDE_CODE_CHILD_SESSION` is `1` in the commands of the Bash, PowerShell, and Monitor tools, in hook commands, and in status line commands, and it is not set for stdio MCP servers. `CLAUDE_PID` is Claude Code's own process id, in Bash and PowerShell tool commands and in hook commands. `CLAUDE_EFFORT` is the effort level (`low`, `medium`, `high`, `xhigh`, or `max`) in Bash tool commands and hook commands, it matches the `effort.level` field of the hook's stdin, and it is "only set when the current model supports the effort parameter". `CLAUDE_CODE_SESSION_ATTENDED` is in no document. The binary holds the name once, in a list of variable names, with no text around it.
- Not verified, for the phase research: what Claude Code does with a handler whose `type` is none of the five, the required fields of each type in its hook schema (the binary's schema strings can show them), and its dedupe key for the types other than `command`.

### Handler type admission

- One closed table in `domain/components/hooks/` lists, for each admitted event, the handler types that Claude Code 2.1.346 runs on it. The table names all five types, so it can classify a `prompt` hook on `SessionStart` before this extension runs any `prompt` hook. A second closed set lists the types that this extension runs. After this phase it holds `command` only. Phases 11 to 14 each add one type to it.
- A handler has one of three results. First: Claude Code runs the type on the event and this extension runs the type, so the hook runs. Second: Claude Code runs the type on the event and this extension does not run the type yet, so the handler is dropped as today, and the plugin is `partially-available` with `{unsupported hooks}`. Third: Claude Code does not run the type on the event, so the hook never runs here either.
- The third result is not an unsupported feature, because Claude Code does not run that hook either. The plugin stays installable without `--partial`, as in Claude Code. The install row carries one new closed-set reason, `{hook type mismatch}`, the way `{orphan rewake}` works today (one reason for each plugin, severity `info`), and `info` names each such hook with its event, its matcher, its type, and the cause. The decision gets the ID D-RG1-02 in `.planning/PROJECT.md`. The wording of the reason and of the `info` line is the maintainer's to change.
- A hook of the third result is not put in the routing table. No message appears each time its event runs. The debug log gets one line when the plugin's hooks load.
- A handler whose `type` is none of the five stays a dropped handler with `{unsupported hooks}`, as today, unless the phase research finds a different Claude Code behavior. If it does, the plan stops at that point and records the finding for the maintainer.
- The hook schema requires the fields that Claude Code requires for each type: `url` for `http`, `prompt` for `prompt` and for `agent`, `server` and `tool` for `mcp_tool`. The phase research confirms the list from the binary's schema strings first. A handler of a known type that lacks a required field makes the hooks file malformed, so the plugin is `unavailable`, as a `command` handler with no `command` is today.

### Decision model and timeouts

- Every executor returns the existing `HookExecResult`. The fold, the notices, the context cap, and `onFailure` stay as they are and read nothing that is specific to a type. `command` hooks block a call, add context, change tool input, and fail exactly as before. This phase changes no `command` behavior.
- The router is the default `HookExecutor`. It switches over the closed set of types that this extension runs, and the switch is exhaustive, so a new member of the set is a compile error until its executor exists. The router checks the type before the `async` and `asyncRewake` branch, because only `command` hooks run in the background in Claude Code.
- The default timeout of a hook is its declared `timeout`, else the default of its event when Claude Code gives the event one (`UserPromptSubmit` 30 seconds, `SessionEnd` the shared 1.5 seconds), else the default of its type: 600 seconds for `command`, `http`, and `mcp_tool`, 30 for `prompt`, 60 for `agent`. The type table holds all five defaults, so HTYP-02 is true in code before the other types run.
- The dedupe key (D-CF5-10) is built for each type by the type's own function. After this phase only `command` has one, and it gives the same key as today. Each later phase adds the key of its type with its executor, from upstream evidence.

### One payload builder

- One module builds the stdin payload from the Claude event name, the Pi event, and the translation context. Both lanes call it. The second `TRANSLATORS` table in `bridges/hooks/async-rewake/registry.ts` goes. The payload of each event stays the same, byte for byte.

### Hook variables

- `prepareHookEnv` sets `CLAUDE_CODE_CHILD_SESSION` to `1` and `CLAUDE_PID` to the id of the Pi process that runs the hook, for every hook command, in both lanes. In a pi-subagents child, `CLAUDE_PID` is the id of the child's own Pi process. Neither variable is put on `process.env` (HVAR-01).
- `prepareHookEnv` sets `CLAUDE_EFFORT` from the same value that the stdin builder uses for `effort.level` (D-PG6-10: Pi's `low`, `medium`, `high`, `xhigh`, and `max` as themselves, and nothing for `off` and `minimal`). It sets the variable on every event, also on the events whose stdin has no `effort` field. When the session has no such level, the hook environment has no `CLAUDE_EFFORT`, and a value that Pi inherited from its own parent is removed from it, so the variable never differs from the stdin.
- The three variables come after the `process.env` spread, so a value that Pi inherited never wins over them.
- `CLAUDE_CODE_SESSION_ATTENDED`: the extension never sets it, because Claude Code 2.1.346 documents no contract for it. The decision gets the ID D-RG1-01 in `.planning/PROJECT.md`. A value that Pi inherited from its own parent is not removed, as for every other inherited `CLAUDE_CODE_*` variable (`docs/env-vars.md`, "Inherited `CLAUDE_CODE_*` / `ANTHROPIC_*` vars are not scrubbed"). Success criterion 4 of the roadmap is reworded to say this.
- The three variables do not reach Bash tool commands, where Claude Code also sets them. Pi's bash tool takes its environment from `process.env`, which MCP servers and every other child process also get, and Claude Code does not give `CLAUDE_CODE_CHILD_SESSION` to stdio MCP servers. Pi gives an extension no environment for one call of its built-in bash tool, and a bash tool of our own is out of this milestone. `docs/env-vars.md` names this as a Pi gap, with no request to Pi (D-RG-02), under the ID D-RG1-03, and Phase 17 lists it in the milestone summary. D-RG1-03 also amends D-CF5-16, which deferred the four variables.

### Documents

- `docs/env-vars.md`: the Hooks table and the overview matrix get a row for each of the four variables, with its delivery or its reason. The "Not delivered" list loses `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_EFFORT` for hooks and says what Bash tool commands still lack.
- `docs/hooks-compatibility.md`: the "Handler types" section says which events take which type in Claude Code, and what the user sees for each of the three results.
- `docs/output-catalog.md`: an entry for the install row with `{hook type mismatch}` and for the `info` line.
- An evidence file, `docs/research/claude-hook-handler-types.md`, pins the (event, type) table, the default timeout of each type and event, the required fields of each type, and the strings that support them, with the Claude Code version and the date.
- BACKLOG `HOOKENV-01` says what this phase delivered and what stays open.

### Decisions with an ID

The sections above hold the detail of each decision. This list names them in one place.

- **D-RG1-01:** The extension never sets `CLAUDE_CODE_SESSION_ATTENDED`, and it keeps a value that Pi inherited.
- **D-RG1-02:** A hook whose type its event does not take leaves the plugin installable without `--partial`. The install row carries `{hook type mismatch}`, and `info` names the hook.
- **D-RG1-03:** `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` do not reach Bash tool commands. This is a named Pi gap, and it amends D-CF5-16.

### Decided autonomously

- [Admission] Q: "Where does the (event, type) table live?" → Selected: "A new module under domain/components/hooks/, beside partition.ts, which reads it" — one file, and only the partition and the timeout module read it.
- [Admission] Q: "What happens each time the event of a hook of the third result runs?" → Selected: "Nothing for the user, and one debug line when the hooks load" — a notice can be added later in one place, and the install report and info already name the hook.
- [Decision model] Q: "Does this phase build the reader for an {ok, reason} answer?" → Selected: "No. It lands with the first executor that reads such an answer (Phase 12 or 13)" — a reader with no caller fails the dead-code gate, and both phases wait for a maintainer decision.
- [Decision model] Q: "Does this phase build the shared abort helper (one AbortController for each run, bound to ctx.signal)?" → Selected: "No. The first phase that adds an executor that is not a process builds it in bridges/hooks/, and the later ones use it" — no caller exists in this phase, and the command lane keeps its own SIGTERM and SIGKILL timers, which already call unref().
- [Decision model] Q: "Is the JSON answer reader of command hooks exported for later executors now?" → Selected: "No. The phase that first needs it exports it" — an export without a second caller fails the dead-code gate.
- [Timeouts] Q: "Which default does a prompt or agent hook get on an event that has its own default?" → Selected: "The default of the event, as for command hooks. Phases 12 and 13 check this before they ship" — one line in the timeout module, and no such hook runs before those phases.
- [Variables] Q: "Which process id does CLAUDE_PID hold in a pi-subagents child?" → Selected: "The id of the child's own Pi process, which runs the hook" — HVAR-01 says so, and it is one expression.
- [Documents] Q: "Do the compatibility rows for Interrupt, PreSkillShellCommand, PreModelSwitch, and the other Notification types land in this phase?" → Selected: "No. Phase 17 writes them with the BACKLOG entries of GAPS-04" — they are document rows that no code of this phase touches.
- [Documents] Q: "Where is the evidence file?" → Selected: "docs/research/claude-hook-handler-types.md" — the folder already holds the hook research that the code cites.

### Settled after the phase research

The phase research (`01-RESEARCH.md`) answered the open points above. These lines replace the earlier wording where the two differ.

- Unknown `type`. The strings of the 2.1.346 binary suggest that Claude Code skips a hook entry whose `type` it does not know, warns, and loads the rest (confidence medium: the strings may belong to `settings.json` loading only). The run does not stop for this. A handler whose `type` is none of the five stays a dropped handler with `{unsupported hooks}`, as today. Reason: the table follows Claude Code 2.1.346, and a type that this table does not know can be a type that a newer Claude Code runs, so the plugin must not look fully installed. The evidence file records the finding, and the maintainer reviews it in `tmp/runtime-gaps-questionable-decisions.md`. The plan has no maintainer checkpoint for it.
- Required fields. The documents confirm the list: `url` for `http`, `prompt` for `prompt` and for `agent`, `server` and `tool` for `mcp_tool`. The schema requires them.
- A hook of the third result is left out of the staged hooks file, so the hooks loader, the routing table, and the `if` predicates never see it. No bridge code skips it at run time.
- The one debug line for a hook of the third result is written through `hookDebugLog` where the plugin's hooks file is parsed for an install, an update, or an enable, not at `/reload`, because the staged file no longer holds the hook.
- `info` for an installed plugin names the hooks of the third result from the plugin's current hooks file, which the installed arm already reads for its other advisories. No field is added to `state.json`, so the generation stays the same (GEN-01). The planner confirms that read before it plans the `info` task. If the installed arm cannot read the hooks file, the plan says so and shows the lines for a plugin that is not installed only.
- The router is one total lookup table from each type that this extension runs to its executor (`Record<RunnableHandlerType, ...>`), not a `switch`, because the lint preset rejects a `switch` with one case. A new member of the set is still a compile error until its executor exists.
- `http` on `SessionStart` is a hook of the third result, as `prompt` and `agent` are there. `mcp_tool` on `SessionStart` is a hook of the second result, because Claude Code's table takes it.
- A plugin that is already installed with `--partial` only because of a hook of the third result stays partially installed until the user updates or reinstalls it. `apply` moves a plugin only when its supported set grows. This phase does not widen `apply`. `docs/hooks-compatibility.md` says so.
- Success criterion 2 (a hook that hangs ends at its timeout) is already true for `command` hooks. The existing scenario in `features/hook/failures.feature` guards it, and unit tests pin the default of each type. No new scenario can fail without the change, so none is added for it.
- Cucumber tables. Every hook run now carries `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID`, and the runs step shows every `CLAUDE_*` variable that a table leaves out. The tables state the two new columns, as they state `CLAUDECODE` today: one scripted edit adds them to each whole-runs table (about 221 header rows in 22 feature files). The runs step is not changed to hide them. The harness gets a `{pi pid}` token for the process id of a Pi that the scenario started.
- `CLAUDE_EFFORT` for hooks has no value at the Pi levels `off` and `minimal`. The `${CLAUDE_EFFORT}` token of skills and commands maps those levels to `low`. `docs/env-vars.md` says that the two differ.

### Claude's Discretion

- The names of the new modules, types, and functions, and how the router, the type table, and the timeout module are split into files, within the fallow zones and the complexity gates.
- Whether the handler type table is one record of specifications (default timeout, dedupe key, executor) or separate tables, as long as a type that this extension runs cannot lack any of the three at compile time.
- The exact text of the `info` line for a hook of the third result, within the grammar of `docs/output-catalog.md`.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets

- `HookExecutor` in `bridges/hooks/dispatch.ts` is already the one seam for each routing entry. `compositeHandlerFor`, `toolResultCompositeHandler`, the settle handlers, and `RegisterHooksBridgeOptions.executor` take it as a parameter, with `dispatchHookExec` as the default.
- `prepareHookEnv` in `bridges/hooks/hook-env.ts` is the one environment builder for both lanes. `test/` holds a drift guard for the whole environment of the two lanes (HENV-02).
- `buildTranslationContext` in `bridges/hooks/translation-context.ts` already computes `effort` from Pi's thinking level (D-PG6-10). `HookEnvContext` is the part of that context that `prepareHookEnv` reads.
- `resolveTimeoutSeconds` in `bridges/hooks/timeout.ts` holds the per-event defaults in a total record (`BLOCKING_EVENT_DEFAULT_SECONDS`), and both lanes call it.
- `partitionHandlers` in `domain/components/hooks/partition.ts` admits a handler by the literal `handler.type === "command"` and records every other one as `DroppedHook` of kind `handler`.
- The `{orphan rewake}` path (`resolution.orphanRewake` in `domain/hooks-resolution.ts`, through the resolver, to the install, update, enable, reinstall, import, and reconcile rows) is the model for a reason on an install row that still succeeds.

### Established Patterns

- A closed set has a compile-time coverage proof (`_BucketAEventsCoverageProof` for `BUCKET_A_EVENTS`, the total records keyed by `BucketAEvent`).
- The closed `Reason` union in `shared/notification-types.ts` is pinned by `test/architecture/notify-closed-set-locks.test.ts` (its size) and `test/architecture/compat-01-no-expansion.test.ts` (its members). A new reason changes both.
- A dependency is a parameter, never a module-level test seam (`executor`, `tools`, `now` in `compositeHandlerFor`).
- An export that only a later phase uses fails `fallow dead-code`. The project then uses an `ignoreExports` entry in `.fallowrc.json`, and this phase avoids the need.
- Every `command` hook failure and block reason is redacted through the existing helpers. The router adds no output path of its own.

### Integration Points

- `domain/components/hooks/schema.ts` (`HOOK_HANDLER_SCHEMA`): the required fields of each type.
- `domain/components/hooks/partition.ts` and `domain/components/hooks.ts` (`parseHooksConfig`): the three results, and the list of hooks of the third result beside `dropped`.
- `domain/hooks-resolution.ts` and `domain/resolver-types.ts`: the resolver field for the new reason, as `orphanRewake` has.
- `bridges/hooks/dispatch-exec.ts` and `bridges/hooks/async-rewake/registry.ts`: the two `TRANSLATORS` tables that become one payload builder, and the router as the default executor.
- `bridges/hooks/dispatch.ts` (`hookIdentity`): the dedupe key of each type.
- `bridges/hooks/hook-env.ts`: the three variables.
- `orchestrators/plugin/info.ts` (`projectDroppedHookEntries`) and the row builders that read `orphanRewake`: the report of a hook of the third result.
- `features/`: the cucumber scenarios. The hooks features already run real hook commands that print their environment and their stdin.

</code_context>

<specifics>
## Specific Ideas

- The maintainer's rule for this milestone (D-RG-01): parity means parity with what Claude Code can do. A hook that Claude Code never runs is therefore not a reason to ask the user for `--partial`.
- The maintainer's rule D-RG-02: the project works within Pi's feature set. The Bash tool row for the three variables is a named Pi gap, with no request to Pi.
- Phases 11 to 14 each add one executor and one member of the set of types that this extension runs. A declined type leaves out only that member, and its hooks keep `{unsupported hooks}`.
- Each behavior that a user can see ships with a cucumber scenario that fails without the change: the install row and the `info` line for a `prompt` hook on `SessionStart`, a `command` hook that hangs and ends at its timeout while the turn goes on, and a hook command that prints `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` in both lanes.

</specifics>

<deferred>
## Deferred Ideas

- The reader for an `{ok, reason}` answer and the cap of 12 running `prompt` or `agent` hooks: Phases 12 and 13.
- The shared abort helper for executors that are not a process: the first of Phases 11 to 14 that ships.
- `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` for Bash tool commands: a named Pi gap (D-RG1-03) that Phase 17 lists.
- The compatibility rows and BACKLOG entries for `Interrupt`, `PreSkillShellCommand`, `PreModelSwitch`, and the other `Notification` types: Phase 17 (GAPS-04).
- A notice each time the event of a hook of the third result runs, as Claude Code's "Hook failed to run" line may be: open until someone verifies that Claude Code shows that line to the user.

</deferred>
