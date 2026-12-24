# Phase 3: Model Switch Hooks - Context

**Gathered:** 2026-12-15 (amended the same day, after the research)
**Status:** Ready for planning

<domain>
## Phase Boundary

A plugin's `PostModelSwitch` hook runs after the session model changes in Pi. Its stdin holds Claude Code's fields, its matcher is tested as Claude Code 2.1.346 tests it, and the text it returns reaches the model with the next request. A plugin that declares `PostModelSwitch` is no longer partial for it.

`PreModelSwitch` stays unsupported. Pi has no event before a model change that a handler can cancel, so it closes as a named Pi gap.

This phase also sets the event-admission path that Phases 4 and 9 copy: every place that a new hook event must touch fails to compile until the event is handled there.

Out of this phase:

- A model change that the extension itself makes for a skill or command whose frontmatter sets `model` (FMRUN-05, Phase 7). The probe shows that Claude Code runs neither model-switch event for it. Phase 7 uses that evidence.
- The `http` and `mcp_tool` executors (Phases 11 and 14). The (event, type) table admits both types on `PostModelSwitch` now, and the router of Phase 1 already decides what a type with no executor does.
- Any request to Pi, and any change to Pi (D-RG-02).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision below that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md` for the maintainer's review.

### Upstream evidence

- `03-UPSTREAM-PROBE.md` in this directory holds the probe of Claude Code 2.1.346 and of Pi 1.9.1 for this phase: the input fields, the matcher rule, the output rules, the delivery rules, every emitter of Pi's `model_select`, and the admission path in this codebase. The planner and the researcher read it first.
- One plan task copies it to `docs/research/claude-model-switch-hooks.md` as the evidence file that the code and the documents cite, with the Claude Code version and the date. BACKLOG `HKMS-01` was written against 2.1.251 and is stale: its claim that the output is ignored is wrong for 2.1.346.
- The file ends with a "Not verified" list. No scenario pins an item of that list. Where a decision below rests on one, it says so.

### The matcher (D-RG3-01)

- A `PostModelSwitch` matcher is tested against Claude Code's canonical name of the target model, never against the Pi model id as written. The canonical name comes from a closed table of Claude model names, pinned to Claude Code 2.1.346. The lookup is the fold that the research probed over 289 ids (`03-RESEARCH.md`, "The canonical fold"): it ignores case, reads `.` as `-` between digits, finds a known name inside the id, refuses a name that another digit follows, and, when an id holds two names, takes the first in a fixed family order. So `us.anthropic.claude-opus-4-6-v1`, `anthropic/claude-opus-4.6:batch`, and `claude-opus-4-6` all give `claude-opus-4-6`.
- A target with no canonical name runs every `PostModelSwitch` hook, whatever its matcher. That is every model that is not a Claude model, and a Claude model that the table does not hold. Claude Code does the same.
- `parseNameMatcher` reads the matcher. It already has Claude Code's rules: `""` and `*` match all; letters, digits, `_`, `-`, spaces, `,`, and `|` give an exact, case-sensitive list; anything else is an unanchored regular expression.
- The table holds the 28 names that the research found. Every row of the research appendix (289 ids, each with its name or with none) is a unit case of the fold. The code comment and the evidence file say that the table is pinned to 2.1.346. A Claude model newer than the table runs every hook, which is more than a later Claude Code would run for it.
- The hook's label follows Claude Code: `PostModelSwitch:<canonical name>`, or `PostModelSwitch` alone when the target has no canonical name.

### A matcher that can never match (D-RG3-02)

- A matcher that matches no name in the pinned table can run only for a target with no canonical name. Examples: an exact `opus`, `Claude-Opus-4-6`, or `us.anthropic.claude-opus-4-6-v1`, and a regular expression that matches no table name.
- Claude Code admits such a matcher and reports nothing. HEVT-02 asks for a report, so this project adds one and changes no behavior: the hook is staged and runs by the rule above.
- The report has the shape of `{hook type mismatch}` (D-RG1-02): the plugin installs without `--partial`, the row carries one reason at info severity, and `info` shows one note for each such matcher, however many handlers its group holds. The note names the matcher and says that it matches no Claude Code model name, so the hook runs only for a model that Claude Code has no name for.
- No existing member of the closed reason set fits, so this adds one: `hook matcher mismatch`. It follows `hook type mismatch` on a row. The plans add the catalog states and every surface that `hook type mismatch` reached in Phase 1.
- A regular expression that does not compile is treated as Claude Code 2.1.346 treats it (probed after this file was first written): the hook is staged, it runs only for a target with no canonical name, and it is reported as `{hook matcher mismatch}` with a note that names the invalid pattern. The plugin is not partial for it. `UserPromptExpansion` keeps its own rule.

### The input (D-RG3-03)

- The rule: a field gets the nearest Pi value that has Claude Code's type and meaning. A field with no such value is left out. A field is never `null` unless Claude Code's own `null` meaning holds.
- `to_model` is the Pi model id as Pi gives it. `from_model` is the id of the previous model, and it is left out when Pi reports no previous model.
- `requested_model` is the Pi model id. Pi resolves a request to one model before the event and does not keep what was typed. Claude Code sends the same value when the request named a full id.
- `context_tokens` comes from `ctx.getContextUsage()`. It is `0` before the first response, and it is left out when Pi reports the count as unknown (after a compaction). Pi's count adds an estimate of the messages after the last response, where Claude Code counts the last response only. `docs/hooks-compatibility.md` says so.
- The research proved Pi's units (US dollars for each million tokens; cache lifetimes in seconds), so three cost fields are supplied by the formulas of `03-RESEARCH.md`, answer Q2: `cache_ttl` (`"5m"` or `"1h"` from the target model's cache lifetime for Pi's retention setting, else left out), `prompt_cache_warm` (the previous model's last cache touch against its lifetime), and `estimated_cache_write_usd` (left out when `context_tokens` or `cache_ttl` is left out, or when the model has no price). `pricing` is left out: the extension cannot tell a list price from a price that the user configured. `docs/hooks-compatibility.md` names each field that can be absent.
- The common fields (`session_id`, `transcript_path`, `cwd`, `hook_event_name`) follow the payload builder of Phase 1. `prompt_id` is left out: the bridge has no prompt id for any event today. `permission_mode`, `effort`, `agent_id`, and `agent_type` are not in Claude Code's input for this event, so they are not sent.

### The source (D-RG3-04)

- Pi's `set` maps to `command`, and Pi's `cycle` maps to `picker`. Pi does not tell `/model <term>` from the model selector, so both read `command`.
- In RPC mode, both map to `sdk`: the only way to change the model there is the RPC request, which is what Claude Code calls `sdk`.
- `auto` is never sent. Pi 1.9.1 emits `model_select` only for `set` and `cycle`.
- `resume`: Pi emits no `model_select` when a session resumes. Claude Code runs the hook on a resume only when the restored model differs from the startup default. The bridge does the same after the `SessionStart` dispatch of a resumed session (an in-process `/resume`, or a process started with `--continue`, `--resume`, or `--session`): the restored model is the session branch's selection when it equals `ctx.model`, and the model before is the default that the settings name (or the scoped default). Pi reloads every extension at a session switch, so the bridge cannot remember the model of the session before; the `03-PATTERNS.md` idea of a "last seen model" cell does not work. The cases the bridge cannot see close as a named Pi gap, with no request to Pi: settings that name no default and no scoped models, a `--model` flag equal to the saved selection, and a fork.
- The source granularity that Pi cannot give (`picker` for the selector, `auto`) is a named Pi gap in `docs/hooks-compatibility.md`.
- Correction, 2026-12-15, from the code read for the documents: a `--model` flag equal to the saved selection is not a case with no run. Pi does not show the flag to an extension, so the bridge still runs the hooks with source `resume` when the fresh model differs from the current model. A `--model` flag that names another model runs no hook, because the current model is then not the branch's selection. A settings default counts as the fresh model only when Pi finds it and has credentials for its provider.

### Delivery of the hook's text (D-RG3-05)

- Plain stdout with exit 0, and `hookSpecificOutput.additionalContext`, reach the model with the next request, once. A top-level `additionalContext` is ignored, as in Claude Code.
- The text has a slot of its own. The prompt-context buffer is emptied at every `input`, so it cannot hold this text.
- Last switch wins: each model change replaces the slot, and a late result from an older switch is dropped. All hooks of the last switch join into one part, `PostModelSwitch hook additional context: <values joined by a newline>`.
- The hooks do not hold the model change: the `model_select` handler does not await them. At the next prompt, the bridge waits at most 5 seconds for the hooks of the last switch. If they have finished, the text goes with that request. If not, the request goes without it and the text goes with the request after that.
- The part travels in the hidden hook-context message with the other prompt contexts, after the prompt (D-CF5-13). Claude Code puts it before the prompt in the same message. That order is already a recorded difference.
- A bridge load (`/reload`) empties the slot, as it empties the other buffers.
- A switch while a run streams: the text waits for the request of the next prompt. Whether Claude Code adds it to the same run was not verified.
- `systemMessage` is shown to the user and not sent to the model. Exit 2 and other failures show stderr to the user only, and the model has already switched. `continue: false` and `decision: "block"` have no effect. Output over 10,000 characters takes the saved-output path that other events use.

### Admission

- `PostModelSwitch` joins `ClaudeHookEvent` and `BUCKET_A_EVENTS`, with a row in each table that the compiler forces: the matcher field, the handler types (`command`, `http`, `mcp_tool`; a `prompt` or `agent` hook is a `{hook type mismatch}`), the default timeout (30 seconds), the payload translator, the required fields, the rewake label, and the child policy.
- In a pi-subagents child the event is suppressed. Claude Code runs it for the session's model only, not for a subagent's model.
- The four places that are not forced today become forced in this phase: `routedMatcher`, `nonToolMatcherCondition`, `entryFires`, and `PLAIN_CONTEXT_EVENTS`. A new event must fail to compile until each handles it. Phases 4 and 9 depend on this.
- `PreModelSwitch` is not admitted. A plugin that declares it reads `partially-available {unsupported hooks}`, and `info` flags the event as unsupported, through the existing path for an event outside `BUCKET_A_EVENTS`.

### Documents and records

- `docs/hooks-compatibility.md`: the `PostModelSwitch` row (bridged, with the source map, the fields that are left out, and the delivery rules), the `PreModelSwitch` row (a named Pi gap: no cancellable event before a model change), and the removal of "not bridged yet (HKMS-01)".
- `docs/research/claude-hooks-vs-pi-events.md`: the `model_select` row no longer says "No analog".
- BACKLOG `HKMS-01` says what this phase closed and what stays (`PreModelSwitch`, the sources Pi never reports). A new entry records that the canonical-name table is pinned to 2.1.346 and needs a refresh when Claude Code adds a model name.
- `.planning/ROADMAP.md` said in the Phase 3 notes that the phase drafts a `model_before_select` request for Pi. That sentence contradicted D-RG-02 and HEVT-04 and is removed.
- PROJECT.md gets the rows D-RG3-01 to D-RG3-05, each marked as settled autonomously and pending the maintainer's review.

### Decisions with an ID

The sections above hold the detail. All five are settled autonomously and wait for the maintainer's review.

- **D-RG3-01:** A `PostModelSwitch` matcher is tested against Claude Code's canonical model name, from a table pinned to 2.1.346. A target with no canonical name runs every hook.
- **D-RG3-02:** A matcher that matches no name in that table is reported at install at info severity, with no `--partial`, and the hook still runs by D-RG3-01. Claude Code reports nothing here.
- **D-RG3-03:** An input field gets the nearest Pi value with Claude Code's type and meaning, and a field with none is left out, never `null`.
- **D-RG3-04:** `set` maps to `command` and `cycle` to `picker`; both map to `sdk` in RPC mode; `resume` is derived at `session_start` where the bridge knows both models; `auto` and the selector's `picker` are named Pi gaps.
- **D-RG3-05:** The hook's text has its own slot, the last switch wins, and the next prompt waits at most 5 seconds for it.

### Decided autonomously

- [Matcher] Q: "What is the matcher tested against?" → Selected: "Claude Code's canonical name" — a raw Pi id would never fire `claude-opus-4-6` on Bedrock or OpenRouter, the silent never-fire that D-58-06 refuses.
- [Matcher] Q: "What does a target with no canonical name do?" → Selected: "Every hook runs" — Claude Code does this, and most Pi models are not Claude models.
- [Matcher] Q: "What counts as never matching?" → Selected: "No name in the pinned table" — a rule from the user's own providers would change from machine to machine.
- [Input] Q: "Leave out, send null, or send the nearest value?" → Selected: "The nearest value with Claude Code's type, else leave out" — `null` has a meaning of its own in Claude Code.
- [Input] Q: "Are the cost fields estimated?" → Selected: "Only where the research proves the unit" — a wrong dollar figure is worse than none.
- [Source] Q: "Is `resume` a Pi gap?" → Selected: "No, where the bridge can see both models at `session_start`" — the capability can be had inside Pi's feature set (D-RG-01).
- [Delivery] Q: "Where does the text wait?" → Selected: "A slot of its own" — the prompt-context buffer is emptied at each `input`.
- [Delivery] Q: "From when do the 5 seconds count?" → Selected: "From the next prompt" — the documented wording; the probe could not tell it from the hook's start.
- [Admission] Q: "Are the four unforced places fixed here?" → Selected: "Yes" — the roadmap gives this phase the admission path.
- [Records] Q: "Where is the evidence file?" → Selected: "docs/research/claude-model-switch-hooks.md".

### Claude's Discretion

- The names of the new modules, types, and functions, and how the code splits into files, within the fallow zones and the complexity gates.
- The token of the new reason and the text of its note, within the grammar of `docs/output-catalog.md`.
- How the canonical-name table is stored and how the fold is written, as long as every row of the probe's table of observed names passes as a test case.
- Whether `PostModelSwitch` joins the composite dispatch or gets a handler of its own, as `Stop` has.
- How the slot, the generation counter, and the 5-second wait are built, as long as the three delivery rules each have a scenario.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets

- `parseNameMatcher` in `domain/components/hooks/matcher.ts`: Claude Code's matcher rules, already built for `UserPromptExpansion`.
- `EVENT_HANDLER_TYPES` and `NO_MODEL_TYPES` in `domain/components/hooks/handler-types.ts`, and the `{hook type mismatch}` report of Phase 1 (D-RG1-02): the shape for D-RG3-02.
- `hookContextPart` and the hidden hook-context message in `bridges/hooks/event-adapters.ts` and `event-router.ts`: the label and the transport of the text.
- The payload builder and the per-event translators under `bridges/hooks/payloads/`.
- The saved-output path for long hook output (D-PG5-15).

### Established Patterns

- `UserPromptExpansion` (D-PG6-18 to D-PG6-21) is the nearest admitted event. Section 8 of the probe lists every place it touched, with file and line, and says which the compiler forces.
- `Stop` and `StopFailure` have handlers of their own in `bridges/hooks/settle.ts`, outside the composite dispatch.
- A closed table pinned to an upstream version, with the version in its comment: `STOP_FAILURE_ERROR_TYPES` (D-BG-301).
- A dependency that a test must replace is a parameter, never a module-level seam.

### Integration Points

- `registerHooksBridgeWith` in `bridges/hooks/event-router.ts` gains `pi.on("model_select", ...)`. Pi awaits that handler inside `setModel`, so the handler starts the hooks and returns.
- `before_agent_start` (`startRun`) is where the prompt contexts join the request. The slot's text joins there, after the 5-second wait.
- `session_start` with reason `resume` is where the `resume` source is derived.
- `orchestrators/plugin/info.ts` reads `BUCKET_A_EVENTS` for the supported flag of each event, so `PostModelSwitch` turns supported with no change there.

</code_context>

<specifics>
## Specific Ideas

- Keep Claude Code's label word for word: `PostModelSwitch hook additional context:`.
- Every row of the probe's table of observed canonical names is a unit case of the fold, the rows with no name included.
- Do not report a project rule as "cannot". A field is a Pi gap only when Pi gives no value for it.
- Propose no change to Pi itself (D-RG-02).
- A cucumber scenario needs a way to change the model in a running Pi and a second model to change to. The researcher finds how the harness can do both before the planner writes a scenario.

</specifics>

<deferred>
## Deferred Ideas

- Whether the extension's own model switch for a skill or command runs `PostModelSwitch` (FMRUN-05, Phase 7). Claude Code runs neither event for it.
- `PreModelSwitch`, until Pi has an event before a model change that a handler can cancel.
- A refresh of the canonical-name table for a later Claude Code release (a new BACKLOG entry).
- The `picker` source for Pi's model selector, and the `auto` source.
- The same-run delivery of a switch made while a run streams, if Claude Code is found to do it.

</deferred>
