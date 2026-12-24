# Phase 3: Model Switch Hooks - Research

**Researched:** 2026-12-15
**Domain:** Pi extension hooks bridge: admitting Claude Code's `PostModelSwitch` hook event on Pi's `model_select`
**Confidence:** HIGH for the matcher table, the admission path, Pi's events, and the harness; MEDIUM for the cost fields and the `resume` derivation; LOW for the items under "Not verified"

Evidence tags, as in `03-UPSTREAM-PROBE.md`: `[probe]` a sandboxed run of Claude Code 2.1.346 this session (throwaway config dir, `unshare -rnm`, a local stub API server, no account, no network inference); `[docs]` code.claude.com hooks and prompt-caching pages, read this session; `[Pi 1.9.1 <file>:<lines>]` a file of the installed Pi peer, read this session; `[repo <file>:<lines>]` this worktree, read this session; `[git <sha>]` a commit of this branch; `[ASSUMED]` a conclusion not checked against a source.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

(Copied from `03-CONTEXT.md` `## Implementation Decisions`.)

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision below that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md` for the maintainer's review.

#### Upstream evidence

- `03-UPSTREAM-PROBE.md` in this directory holds the probe of Claude Code 2.1.346 and of Pi 1.9.1 for this phase: the input fields, the matcher rule, the output rules, the delivery rules, every emitter of Pi's `model_select`, and the admission path in this codebase. The planner and the researcher read it first.
- One plan task copies it to `docs/research/claude-model-switch-hooks.md` as the evidence file that the code and the documents cite, with the Claude Code version and the date. BACKLOG `HKMS-01` was written against 2.1.251 and is stale: its claim that the output is ignored is wrong for 2.1.346.
- The file ends with a "Not verified" list. No scenario pins an item of that list. Where a decision below rests on one, it says so.

#### The matcher (D-RG3-01)

- A `PostModelSwitch` matcher is tested against Claude Code's canonical name of the target model, never against the Pi model id as written. The canonical name comes from a closed table of Claude model names, pinned to Claude Code 2.1.346. The lookup ignores case, reads `.` as `-`, and finds a known name inside the id, with the longest known name winning. So `us.anthropic.claude-opus-4-6-v1`, `anthropic/claude-opus-4.6:batch`, and `claude-opus-4-6` all give `claude-opus-4-6`.
- A target with no canonical name runs every `PostModelSwitch` hook, whatever its matcher. That is every model that is not a Claude model, and a Claude model that the table does not hold. Claude Code does the same.
- `parseNameMatcher` reads the matcher. It already has Claude Code's rules: `""` and `*` match all; letters, digits, `_`, `-`, spaces, `,`, and `|` give an exact, case-sensitive list; anything else is an unanchored regular expression.
- The table is the names that the probe read from the binary and saw in its runs. The researcher extends it from the binary where it can. The code comment and the evidence file say that the table is pinned to 2.1.346 and can be incomplete. A Claude model that is missing from the table runs every hook, which is more than Claude Code would run for it.
- The hook's label follows Claude Code: `PostModelSwitch:<canonical name>`, or `PostModelSwitch` alone when the target has no canonical name.

#### A matcher that can never match (D-RG3-02)

- A matcher that matches no name in the pinned table can run only for a target with no canonical name. Examples: an exact `opus`, `Claude-Opus-4-6`, or `us.anthropic.claude-opus-4-6-v1`, and a regular expression that matches no table name.
- Claude Code admits such a matcher and reports nothing. HEVT-02 asks for a report, so this project adds one and changes no behavior: the hook is staged and runs by the rule above.
- The report has the shape of `{hook type mismatch}` (D-RG1-02): the plugin installs without `--partial`, the row carries one reason at info severity, and `info` shows one note for each such hook. The note names the matcher and says that it matches no Claude Code model name, so the hook runs only for a model that Claude Code has no name for.
- No existing member of the closed reason set fits, so this adds one. The recommended token is `hook matcher mismatch`. The planner confirms it against the grammar of `docs/output-catalog.md` and adds the catalog states.
- A regular expression that does not compile keeps the existing rule for a name matcher: the group is dropped as `regex`, and the plugin is `partially-available {unsupported hooks}`, as for `UserPromptExpansion`. What Claude Code does with it on this event was not probed.

#### The input (D-RG3-03)

- The rule: a field gets the nearest Pi value that has Claude Code's type and meaning. A field with no such value is left out. A field is never `null` unless Claude Code's own `null` meaning holds.
- `to_model` is the Pi model id as Pi gives it. `from_model` is the id of the previous model, and it is left out when Pi reports no previous model.
- `requested_model` is the Pi model id. Pi resolves a request to one model before the event and does not keep what was typed. Claude Code sends the same value when the request named a full id.
- `context_tokens` comes from `ctx.getContextUsage()`. It is `0` before the first response, and it is left out when Pi reports the count as unknown.
- `prompt_cache_warm`, `cache_ttl`, `estimated_cache_write_usd`, and `pricing` are supplied only where the plan-time research proves the Pi value's unit and meaning (the model's cost rates, the cache retention, the time of the last response). A field that stays an assumption is left out, and `docs/hooks-compatibility.md` names it.
- The common fields (`session_id`, `transcript_path`, `cwd`, `hook_event_name`, `prompt_id`) follow the payload builder of Phase 1. `permission_mode`, `effort`, `agent_id`, and `agent_type` are not in Claude Code's input for this event, so they are not sent.

#### The source (D-RG3-04)

- Pi's `set` maps to `command`, and Pi's `cycle` maps to `picker`. Pi does not tell `/model <term>` from the model selector, so both read `command`.
- In RPC mode, both map to `sdk`: the only way to change the model there is the RPC request, which is what Claude Code calls `sdk`.
- `auto` is never sent. Pi 1.9.1 emits `model_select` only for `set` and `cycle`.
- `resume`: Pi emits no `model_select` when a session resumes. Claude Code runs the hook on a resume only when the restored model differs from the model before it. The bridge does the same at a `session_start` whose reason is `resume`, when it knows both the model before and the restored model and they differ. The plan-time research checks that the bridge can read both. For a case where it cannot (a process that starts with a restored session, if Pi reports no usable reason or no model before it), the `resume` source closes as a named Pi gap for that case, with no request to Pi.
- The source granularity that Pi cannot give (`picker` for the selector, `auto`) is a named Pi gap in `docs/hooks-compatibility.md`.

#### Delivery of the hook's text (D-RG3-05)

- Plain stdout with exit 0, and `hookSpecificOutput.additionalContext`, reach the model with the next request, once. A top-level `additionalContext` is ignored, as in Claude Code.
- The text has a slot of its own. The prompt-context buffer is emptied at every `input`, so it cannot hold this text.
- Last switch wins: each model change replaces the slot, and a late result from an older switch is dropped. All hooks of the last switch join into one part, `PostModelSwitch hook additional context: <values joined by a newline>`.
- The hooks do not hold the model change: the `model_select` handler does not await them. At the next prompt, the bridge waits at most 5 seconds for the hooks of the last switch. If they have finished, the text goes with that request. If not, the request goes without it and the text goes with the request after that.
- The part travels in the hidden hook-context message with the other prompt contexts, after the prompt (D-CF5-13). Claude Code puts it before the prompt in the same message. That order is already a recorded difference.
- A bridge load (`/reload`) empties the slot, as it empties the other buffers.
- A switch while a run streams: the text waits for the request of the next prompt. Whether Claude Code adds it to the same run was not verified.
- `systemMessage` is shown to the user and not sent to the model. Exit 2 and other failures show stderr to the user only, and the model has already switched. `continue: false` and `decision: "block"` have no effect. Output over 10,000 characters takes the saved-output path that other events use.

#### Admission

- `PostModelSwitch` joins `ClaudeHookEvent` and `BUCKET_A_EVENTS`, with a row in each table that the compiler forces: the matcher field, the handler types (`command`, `http`, `mcp_tool`; a `prompt` or `agent` hook is a `{hook type mismatch}`), the default timeout (30 seconds), the payload translator, the required fields, the rewake label, and the child policy.
- In a pi-subagents child the event is suppressed. Claude Code runs it for the session's model only, not for a subagent's model.
- The four places that are not forced today become forced in this phase: `routedMatcher`, `nonToolMatcherCondition`, `entryFires`, and `PLAIN_CONTEXT_EVENTS`. A new event must fail to compile until each handles it. Phases 4 and 9 depend on this.
- `PreModelSwitch` is not admitted. A plugin that declares it reads `partially-available {unsupported hooks}`, and `info` flags the event as unsupported, through the existing path for an event outside `BUCKET_A_EVENTS`.

#### Documents and records

- `docs/hooks-compatibility.md`: the `PostModelSwitch` row (bridged, with the source map, the fields that are left out, and the delivery rules), the `PreModelSwitch` row (a named Pi gap: no cancellable event before a model change), and the removal of "not bridged yet (HKMS-01)".
- `docs/research/claude-hooks-vs-pi-events.md`: the `model_select` row no longer says "No analog".
- BACKLOG `HKMS-01` says what this phase closed and what stays (`PreModelSwitch`, the sources Pi never reports). A new entry records that the canonical-name table is pinned to 2.1.346 and needs a refresh when Claude Code adds a model name.
- `.planning/ROADMAP.md` said in the Phase 3 notes that the phase drafts a `model_before_select` request for Pi. That sentence contradicted D-RG-02 and HEVT-04 and is removed.
- PROJECT.md gets the rows D-RG3-01 to D-RG3-05, each marked as settled autonomously and pending the maintainer's review.

#### Decisions with an ID

- **D-RG3-01:** A `PostModelSwitch` matcher is tested against Claude Code's canonical model name, from a table pinned to 2.1.346. A target with no canonical name runs every hook.
- **D-RG3-02:** A matcher that matches no name in that table is reported at install at info severity, with no `--partial`, and the hook still runs by D-RG3-01. Claude Code reports nothing here.
- **D-RG3-03:** An input field gets the nearest Pi value with Claude Code's type and meaning, and a field with none is left out, never `null`.
- **D-RG3-04:** `set` maps to `command` and `cycle` to `picker`; both map to `sdk` in RPC mode; `resume` is derived at `session_start` where the bridge knows both models; `auto` and the selector's `picker` are named Pi gaps.
- **D-RG3-05:** The hook's text has its own slot, the last switch wins, and the next prompt waits at most 5 seconds for it.

#### Decided autonomously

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

### Deferred Ideas (OUT OF SCOPE)

- Whether the extension's own model switch for a skill or command runs `PostModelSwitch` (FMRUN-05, Phase 7). Claude Code runs neither event for it.
- `PreModelSwitch`, until Pi has an event before a model change that a handler can cancel.
- A refresh of the canonical-name table for a later Claude Code release (a new BACKLOG entry).
- The `picker` source for Pi's model selector, and the `auto` source.
- The same-run delivery of a switch made while a run streams, if Claude Code is found to do it.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| HEVT-01 | A plugin's `PostModelSwitch` hook runs after the model changes, with Claude Code's input fields | Q1 (canonical table, fold), Q2 (fields and cost formulas), Q3 (`resume`), Q4 (`sdk`), Q6 (handler of its own, not awaited), Q7 (admission rows) |
| HEVT-02 | A matcher that this rule can never satisfy is reported at install and never fails to run in silence | Q8 (never-match computation, record, reason token, every derivation site), Q9 (invalid regex upstream) |
| HEVT-03 | The hook's returned text reaches the model as Claude Code delivers it | Q6 (slot, 5-second wait, last switch wins, hidden message, notices, saved output) and Q5 (scenarios for the three rules) |
| HEVT-04 | `PreModelSwitch` closes as a named Pi gap with no request to Pi | Probe section 7; Q7 (stays outside `BUCKET_A_EVENTS`); docs tasks |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Upstream parity is the default; a divergence needs a recorded decision with an ID or a Pi capability gap. A divergence found here that CONTEXT does not record is listed under Open Questions, not decided.
- No change to Pi and no request to Pi (D-RG-02).
- TypeScript strict; every exported function has an explicit return type; no `!` or `as` workarounds in `extensions/` where the compiler can be made to prove the case.
- Complexity: ESLint `sonarjs/cognitive-complexity` 15 and fallow `maxCognitive` 15 / `maxCyclomatic` 20, both must pass; no `health.thresholdOverrides`.
- Output: only through `shared/notification-dispatch.ts` (`notify-chokepoint`); no `console.*` except the env-gated `console.error` in `shared/debug-log.ts`; no `process.stdout`/`stderr`.
- Pi API only through `platform/pi-api.ts` (`pi-peer-chokepoint`); `ModelSelectEvent` must be added to its type re-exports.
- `child_process` only in the sanctioned files; the hook executor already lives in `bridges/hooks/dispatch-exec.ts`.
- Fallow boundary zones: `bridges-hooks` may import `domain`, `shared`, `platform`; the canonical table goes in `domain/` so both `partition.ts` (domain) and the bridge read it.
- A dependency a test must replace is a parameter with a default, never a module-level seam (`_setXForTest` is forbidden).
- Every source file is paired with a test, and 100% direct coverage holds for every pair.
- A user-visible change to `/claude:plugin` behavior ships with a cucumber scenario under `features/` that fails without it.
- Comments cite decision IDs (`D-RG3-01`), never phases or plans; no comments on trivial code.
- A new closed `Reason` member moves the catalog, the wire schema (`npm run schema:generate`), and the closed-set gates in one commit.
- Docs prose goes through the `simple-english` (Plain) and `humanizer` passes; Markdown is formatted by mdformat, not prettier.
- Gates: `npm run check` at each wave merge and at the phase gate; this research ran none (other agents share the worktree).

## Summary

The phase is mostly wiring of patterns the hooks bridge already has. Three findings change the plan's shape.

First, the canonical-name rule is not "the longest known name inside the id". Twelve sandboxed probe runs of Claude Code 2.1.346 over 289 distinct ids (all 163 Claude ids in Pi 1.9.1's model registry, plus 126 edge cases) show a closed table of 28 names, read case-insensitively with `.` between digits read as `-`, a gate that refuses a known name followed by more digits (`claude-opus-4-60` has no name), and a fixed family priority when an id holds two names (`claude-haiku-4-5-claude-opus-4-6` gives `claude-opus-4-6`). A fold written from these rules reproduces all 289 observations. Every Pi registry id is now a probed test case.

Second, an invalid regular expression on `PostModelSwitch` is admitted by Claude Code and behaves like a matcher that matches no name: it runs only for a target with no canonical name. CONTEXT's rule (drop as `regex`, partial) was written as "not probed", and it is now contradicted by a probe. This is an open question for the orchestrator.

Third, Pi rebuilds every extension, and so the hooks runtime, on `/new`, `/resume`, `/fork`, and `/reload`, and a process started with `--continue` or `--resume` reports `session_start` reason `startup`. So "the model before" a resume cannot come from memory. It can come from Pi's settings and the session file: the restored model is the session's saved selection (`ctx.sessionManager.getBranch()`), and the model a fresh start would use is the settings default (`pi.getSettings().defaultProvider/defaultModel`, or the scoped models). Where the settings name no default, Pi does not expose the model it would pick, and that case closes as a Pi gap.

**Primary recommendation:** give `PostModelSwitch` a handler of its own (`bridges/hooks/model-switch.ts`, copying `settle.ts`), a per-switch slot on `HooksRuntime`, and a pure domain module for the canonical table; first make the four unforced places compile-forced through one `Record<BucketAEvent, MatcherRule>` table, so adding the event fails to compile until each place handles it.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Canonical model name table and fold | domain (`domain/components/hooks/`) | -- | Pure data and a pure function; read at install (partition) and at dispatch (bridge) |
| Never-match detection at install | domain (`partition.ts`) | orchestrators (reason, info note) | Same place `mismatched` is computed; orchestrators turn it into a row reason and a note |
| `model_select` subscription and hook run | bridges-hooks (`model-switch.ts`, `event-router.ts`) | platform (`pi-api.ts` type export) | Same owner as every other Pi hook event |
| Per-switch context slot, 5-second wait | bridges-hooks (`runtime.ts`, `event-router.ts` `before_agent_start`) | -- | Runtime state of one bridge load; joins the hidden hook-context message |
| `resume` derivation | bridges-hooks (`event-router.ts` `session_start`) | platform (`getSettings`, `sessionManager`) | Same callback that already maps Pi's reason to the SessionStart source |
| Payload (stdin) and cost fields | bridges-hooks (`payloads/post-model-switch.ts`) | -- | Same shape as the other translators |
| Reason token, catalog, wire schema | shared (`notification-*.ts`), docs | orchestrators | Closed reason set lives in `shared/` |

## Standard Stack

No package is added. Everything is in the repository or in the existing peers.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 (installed, `[repo node_modules/.../package.json:3]`) | `model_select`, `session_start`, `before_agent_start`, `ExtensionContext.getContextUsage`, `getSettings` | The host API; peer floor `>=1.9.1` |
| `@earendil-works/pi-ai` | 1.9.1 (dev only) | Faux provider in the cucumber harness (`createFauxCore({ models })`) | Already the harness's scripted model |
| `node:test` + `mock.timers` | Node 26 here, CI Node 24 | Unit tests of the 5-second wait without real time | Already used in `test/bridges/hooks/event-router.test.ts` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@cucumber/cucumber` | repo pin | Behavioral scenarios | One feature file `features/hook/model-switch.feature` |
| `typebox` | repo pin | Schema of the new resolver field with drift checks | The new `hookMatcherMismatches` field, as `MismatchedHookSchema` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| A table and fold written in the extension | Importing pi-ai helpers (`calculateCost`, `getPromptCacheTtlMs`) | pi-ai is a dev dependency only and `pi-coding-agent` does not re-export them `[ASSUMED from the index read in the earlier session]`; the extension computes from `Model` fields |
| A handler of its own | Joining `CompositeDispatchEvent` | Composite forces five switch arms and two conditional types for an event that never blocks and returns nothing; the handler of its own copies `settle.ts` |

**Installation:** none.

## Package Legitimacy Audit

No external package is installed by this phase. No legitimacy check was needed.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
 Pi setModel / cycleModel / RPC set_model
            |
            v
   model_select (event.model, event.previousModel, event.source, ctx)
            |   (Pi awaits the handler; the handler must return at once)
            v
 model-switch handler --(generation stale? / pi-subagents child? / empty bucket?)--> return
            |
            | canonical = fold(event.model.id)          (domain table, 2.1.346)
            | label = canonical ? "PostModelSwitch:<c>" : "PostModelSwitch"
            | source = mode rpc ? "sdk" : set->"command", cycle->"picker"
            | stdin  = translatePostModelSwitch(...)    (cost fields where proven)
            v
 slot.begin(switchId) ---> start hooks, NOT awaited -----------------+
            |                                                        |
            |            hooks fire if canonical undefined           |
            |            or matcher matches canonical                |
            |                                                        v
            |                                   outcomes: systemMessage / failure notices
            |                                   shown at once; context values kept
            |                                   in the slot only if switchId still current
            v
 input (next prompt)  -- dropStalePromptContext does not touch the slot
            v
 before_agent_start (user prompt run)
            |  wait <= 5 s for the slot's run
            |-- settled: take values, add part "PostModelSwitch hook additional context: ..."
            |            first in the hidden hook-context message (after the prompt)
            |-- not settled: leave slot; the next run start takes it
            v
 model request

 session_start(reason) --(Claude source "resume": Pi resume, or startup holding messages)-->
    after the SessionStart dispatch: restored = branch selection == ctx.model ?
    fresh = settings default (or scoped default) ; differ -> same path, source "resume"
```

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/
├── domain/components/hooks/
│   ├── claude-model-names.ts     # NEW: CLAUDE_MODEL_NAMES (28), canonicalModelName(id), 2.1.346 pin
│   └── partition.ts              # + never-match record beside `mismatched`
├── domain/components/hook-events.ts   # + PostModelSwitch rows, MATCHER_RULES table
├── bridges/hooks/
│   ├── model-switch.ts           # NEW: model_select handler, resume entry, fold of outcomes
│   ├── payloads/post-model-switch.ts  # NEW: translator + cost fields
│   ├── runtime.ts                # + model-switch slot
│   ├── event-router.ts           # + pi.on("model_select"), slot wait in before_agent_start, resume hook
│   ├── wire-protocol.ts          # PLAIN_CONTEXT_EVENTS -> Record<BucketAEvent, boolean>
│   └── dispatch.ts               # entryFires via MATCHER_RULES; Exclude PostModelSwitch from composite
└── platform/pi-api.ts            # + ModelSelectEvent re-export
features/hook/model-switch.feature     # NEW
features/step_definitions/hook/model-switch.steps.ts  # NEW
```

### Pattern 1: one matcher-rule table forces the four places (Q7)

**What:** a closed table in `hook-events.ts`, `as const satisfies Record<BucketAEvent, MatcherRule>`, where `MatcherRule = "tool" | "closed-set" | "name" | "model-name" | "none"`. Each of the four places switches on the rule, never on the event, with no `default`. A new event fails to compile in the table; a new rule fails to compile in every switch (TS7030 under `noImplicitReturns`, `[repo memory: compiler-forced switch]`).

```ts
// domain/components/hook-events.ts  [ASSUMED shape; values from the current code paths]
export const MATCHER_RULES = {
  PreToolUse: "tool", PostToolUse: "tool", PostToolUseFailure: "tool",
  SessionStart: "closed-set", SessionEnd: "closed-set", PreCompact: "closed-set",
  PostCompact: "closed-set", StopFailure: "closed-set",
  UserPromptSubmit: "none", Stop: "none",
  UserPromptExpansion: "name",
  PostModelSwitch: "model-name",
} as const satisfies Readonly<Record<BucketAEvent, MatcherRule>>;
```

- `routedMatcher` (`[repo event-router.ts:535-542]`): `tool`/`closed-set` -> `parseMatcher(raw)`; `none` -> `parseMatcher("")`; `name`/`model-name` -> `parseNameMatcher(raw)`. Today's chain reads `if (claudeEvent === "UserPromptExpansion") { return parseNameMatcher(rawMatcher); } return parseMatcher(claudeEvent === "UserPromptSubmit" || claudeEvent === "Stop" ? "" : rawMatcher);` `[repo event-router.ts:535-542]`; the table gives identical results for the eleven current events.
- `nonToolMatcherCondition` (`[repo partition.ts:57-75]`): `name` and `model-name` -> `invalid-pattern ? "regex" : null` (or, if Open Question 1 rules for parity, `model-name` -> `null` always); `none` -> `null`; `closed-set` -> today's closed-set test. `matcherCondition` keeps its `TOOL_EVENT_MEMBERS` branch or switches on `tool`.
- `entryFires` (`[repo dispatch.ts:1640-1660]`): the composite domain excludes `PostModelSwitch`; switch on the rule of the event: `tool` -> `matcherFiresOnToolEvent`; `name` -> `matcherFiresOnCommandName(..., command_name)`; `closed-set` -> SessionStart plugin filter + `matchValue`; `none` -> `true`; `model-name` cannot reach here, so the arm returns `false` with no comment needed, or `entryFires` takes the rule of `CompositeDispatchEvent` only (a `Record<CompositeDispatchEvent, ...>` sub-table) so the arm does not exist. Prefer the sub-table: `Exclude` of the composite domain plus `MATCHER_RULES` gives `CompositeMatcherRule`.
- `PLAIN_CONTEXT_EVENTS` (`[repo wire-protocol.ts:51-55]`, a `ReadonlySet` of `"SessionStart"`, `"UserPromptSubmit"`, `"UserPromptExpansion"`): becomes `PLAIN_CONTEXT: Record<BucketAEvent, boolean>` with `PostModelSwitch: true` (`[probe]` section 3: plain stdout reaches the model).
- `NON_TOOL_EVENT_FIELDS` is already forced (`Record<NonToolEvent, string | null>`, `[repo hook-events.ts:198-207]`); add `PostModelSwitch: "to_model"`. `NON_TOOL_EVENT_CLOSED_SETS` keys are `Exclude<NonToolEvent, "UserPromptSubmit" | "Stop" | "UserPromptExpansion">` `[repo hook-events.ts:347-372]`; add `"PostModelSwitch"` to that `Exclude` (it has no closed set; a closed set would drop a list as `closed-set` and make the plugin partial).

Complexity: each function becomes one `switch` of four or five arms with one call each, well under 15 on both tools `[ASSUMED; confirm with npx fallow health on the changed files]`.

### Pattern 2: a handler of its own (Q6, Q7)

**Decision:** own handler, as `Stop`. Add `"PostModelSwitch"` to the `Exclude` of `CompositeDispatchEvent` (`[repo dispatch.ts:951-954]`: `Exclude<DispatchableEvent, "PostToolUse" | "PostToolUseFailure" | "Stop" | "StopFailure">`). Reasons: the handler must not await the hooks; the label comes from the fold, not from `matchValue`; there is no Pi return slot; the firing rule ("no canonical name runs all") is not a matcher rule of the composite.

Reuse, all exported today `[repo dispatch.ts:291, 734, 769]`: `collectBucketOutcomes(runtime, bucket, event, ctx, pi, matcherFires, executor)`, `failureNotices(claudeEvent, label, outcomes)`, `showHookNotice(runtime, notice, show)`. The `FailureNoticeEvent` and `NoticeEvent` unions (`[repo dispatch.ts:500-503]`) and the `showsFailures` switch (`[repo dispatch.ts:675-690]`) gain `PostModelSwitch` (failures shown: `[docs]` "show stderr to user only"). System messages: build them as `settle.ts` does for Stop, with label `PostModelSwitch:<canonical>` and the existing `<label> says: <text>` grammar `[probe]` section 3.

Firing predicate:

```ts
// bridges/hooks/model-switch.ts  [ASSUMED names]
const fires = (entry: RoutingEntry): boolean =>
  canonical === undefined || matcherFiresOnCommandName(entry.matcher, canonical);
```

`matcherFiresOnCommandName` (`[repo dispatch.ts:180-193]`) answers `match-all` true, `name-set` membership, `regex` `pattern.test`, and `false` for `invalid-pattern`, which is exactly the probed invalid-regex behavior when a name exists. Export it (or move it to a small shared module) for the new file.

The `model_select` handler (registered with `bindWithMode`, `[repo event-router.ts:1596-1612]`) does, in order: generation check; `dispatchesInCurrentSession("PostModelSwitch")` (child policy `suppress`); bucket empty -> return; build stdin; `runtime.beginModelSwitch()` returns a switch id; start `collectBucketOutcomes(...)` with `.then(record).catch(debugLog)` and return without awaiting. The promise resolves to the context values; the slot keeps them only when the switch id is still the latest and the bridge generation is unchanged.

### Pattern 3: the slot, last switch wins, the 5-second wait (Q6)

```ts
// runtime.ts member sketch  [ASSUMED names]
interface ModelSwitchSlot {
  readonly switchId: number;
  readonly run: Promise<readonly string[]>; // context values of every hook of that switch
}
beginModelSwitch(run: Promise<readonly string[]>): void   // replaces the slot; older switch dropped
takeModelSwitchSlot(): ModelSwitchSlot | undefined          // removes it
peekModelSwitchSlot(): ModelSwitchSlot | undefined
// preparePendingContextForRegistration() also clears the slot (D-RG3-05: /reload empties it)
```

- Where the wait goes: `before_agent_start`, inside the already-`async` handler that calls `startRun` (`[repo event-router.ts:340-368, 401-415]`). Not `input`: `input` runs before UserPromptSubmit's own hooks and fires also for steers and follow-ups, which start no request of their own (D-CF5-13). `before_agent_start` is the one point where Pi has decided to start a run for the prompt.
- Wait: copy `settlesWithin(promise, ms)` (`[repo event-router.ts:1344-1356]`, private today); pass the wait in milliseconds as a parameter with a default of `5_000` (as `LATE_SESSION_START_WAIT_MS = 10_000` `[repo event-router.ts:211]`), so a test uses `mock.timers` or a short value. Keep one copy of `settlesWithin`: export it once from the module that owns it (or move both uses into one module) to avoid a fallow duplicate.
- Settled within the wait: take the slot, build `hookContextPart("PostModelSwitch", values)` (widen its first parameter type, `[repo event-adapters.ts:567-577]`), put it first in `content`, before the prompt-context parts. Not settled: leave the slot; the next run start waits again (Not verified upstream: whether the following request waits again; this rule keeps one code path).
- `dropStalePromptContext` (`[repo dispatch.ts:965-981]`) drains only `pendingPromptContext` and the follow-up buffer; the slot is a separate member and is untouched.
- Run phase tracker, steers, follow-ups: a steer or follow-up starts no run, so the slot waits for the next user prompt's run start (CONTEXT: "the text waits for the request of the next prompt"). A rewake run (`event.messageType === "custom"` with `REWAKE_CUSTOM_TYPE`, `[repo event-router.ts:404-406]`) does not take the slot (Not verified upstream; CONTEXT speaks of "the next prompt").
- Order inside the hidden message: Claude Code puts the PostModelSwitch text before the prompt `[probe]`; the bridge puts the hidden message after the prompt (recorded difference D-CF5-13). Inside that message, put the PostModelSwitch part first, so it precedes the prompt-event parts as it precedes the prompt upstream `[ASSUMED order relative to UserPromptSubmit context upstream]`.
- Bridge load: `preparePendingContextForRegistration` (`[repo runtime.ts:425-429]`) clears the slot. A fresh load also gets a fresh runtime in practice (Pi re-runs the extension factory, see Q3), so both paths empty it.
- Long output: `capHookContext` already runs on every `additionalContext` in the executor (`[repo dispatch-exec.ts:240-255]`, `CONTEXT_LIMIT = 10_000` `[repo context-cap.ts:16]`); plain stdout becomes `additionalContext` through the plain-context table, so PostModelSwitch gets the saved-output path with no new code.
- `continue: false` and `decision: "block"`: the handler ignores the fold's decision kinds; only `additionalContext`, `systemMessage`, and failures are read (`[probe]`, `[docs]`).
- NFR-2: every promise started by the handler carries a `.catch` that debug-logs; the handler body is in `try/catch`; `before_agent_start` treats a rejected slot run as no text.

### Pattern 4: `resume` at `session_start` (Q3)

- Pi reasons `[Pi 1.9.1 agent-session-runtime.js:146-330, main.js:663-786, agent-session.js:243, 2828, 3183]`: a process start with `--continue`, `--resume`, or `--session` -> `startup`; in-process `/resume` and an import -> `resume` (with `previousSessionFile`); `/fork` -> `fork`; `/new` -> `new`; `/reload` -> `reload`. The bridge already maps `startup` + a session holding messages to Claude's `"resume"` and Pi `resume` to `"resume"` (`claudeSessionStartSource`, `[repo payloads/session-start.ts:40-115]`).
- Runtime survival: no. `/new`, `/resume`, `/fork` tear down and call `createRuntime` with a new resource loader, which loads the extensions again; `/reload` reloads them too `[Pi 1.9.1 agent-session-runtime.js:146-330]`. `createHooksRuntime()` runs inside the extension factory `[repo index.ts:124]`. A "last seen model" cell (the idea in `03-PATTERNS.md` item 7) is empty at every resume.
- The restored model: `createAgentSession` restores `getBranchSelection(branch)` (the last `model_change` entry, else the last assistant message's provider/model) when no `--model` was given and the provider has auth `[Pi 1.9.1 sdk.js:83-101, virtual-models.js:29-43]`. The extension reads the same branch through `ctx.sessionManager.getBranch()` (`ReadonlySessionManager` includes `getBranch` `[Pi 1.9.1 session-manager.d.ts:178]`). Restored = the selection exists and equals `ctx.model` (provider and id).
- The model a fresh start uses (Claude's `from_model` on resume is "the startup default" `[probe]`): with scoped models, the scoped entry equal to the settings default, else the first scoped model; else the settings default; else Pi's provider defaults `[Pi 1.9.1 main.js:393-450, sdk.js:103-120]`. The extension reads `pi.getSettings().defaultProvider` / `.defaultModel` (`[Pi 1.9.1 settings-schema.d.ts:86-87]`, `getSettings(): Settings` `[types.d.ts:1345]`), `ctx.scopedModels`, and resolves with `ctx.modelRegistry.find(provider, id)` `[Pi 1.9.1 model-registry.d.ts:29]`.
- Fire when: Claude source is `"resume"`, restored is true, fresh is known, and fresh differs from `ctx.model`. Then, after `await sessionStartHandler(...)` returns (Claude runs SessionStart first `[probe]` probe 7), run the same path as `model_select` with `source: "resume"`, `from_model: fresh.id`, `to_model` and `requested_model`: `ctx.model.id`.
- Pi gap cases (named in `docs/hooks-compatibility.md`): the settings name no default and no model is scoped (Pi picks a provider default it does not expose); a CLI `--model` that equals the saved selection (Pi does not restore, but the check cannot tell); `fork` (Claude's behavior for a fork not probed; no event).

### Anti-Patterns to Avoid

- **Awaiting the hooks in `model_select`:** Pi awaits the handler inside `setModel`, so `/model` and `pi.setModel` would hang up to 30 s `[Pi 1.9.1 runner.js:828-855]`.
- **Putting the text in `pendingPromptContext`:** `dropStalePromptContext` drains it at every `input`.
- **Matching the raw Pi id:** `us\.anthropic` never fires upstream `[probe]`.
- **A closed set for `PostModelSwitch` in `NON_TOOL_EVENT_CLOSED_SETS`:** it would drop a list with no table member as `closed-set` and make the plugin partial, against D-RG3-02.
- **A module-level "last model" variable for resume:** the module and the runtime are rebuilt (jiti `moduleCache: false`, `[Pi 1.9.1 extensions/loader.js:492-520]`).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Matcher parsing | a new matcher parser | `parseNameMatcher` `[repo matcher.ts]` | Claude Code's exact-list and regex rules already |
| Firing on a name | a new predicate | `matcherFiresOnCommandName` `[repo dispatch.ts:180-193]` | Same semantics, invalid pattern included |
| Running a bucket | a new runner | `collectBucketOutcomes` `[repo dispatch.ts:291-305]` | Generation guard, executor injection, async lanes |
| Failure notices | new text | `failureNotices`, `showHookNotice` `[repo dispatch.ts:734-781]` | One grammar, start-failure dedupe |
| Long context | new capping | executor's `capHookContext` `[repo dispatch-exec.ts:240-255]` | D-PG5-15 already applied for every event |
| Timed race | a new timer race | `settlesWithin` `[repo event-router.ts:1344-1356]` | Clears its timer, tested |
| Context part text | new label code | `hookContextPart` `[repo event-adapters.ts:567-577]` | Claude Code's wording |
| Reason plumbing | ad-hoc row text | the `{hook type mismatch}` chain (Q8) | Every surface already reads the signal |

**Key insight:** every behavior except the canonical fold, the slot, and the resume check exists for another event; the risk is in missing one of the many closed tables, which is what the compile-forcing step removes.

## Runtime State Inventory

Not a rename or migration phase. One item applies: a plugin installed before this phase that declares `PostModelSwitch` has a staged `hooks.json` in which the partition dropped that event, and a record reading `partially-available {unsupported hooks}`. After this release the event is admitted, but the staged copy is not re-read on `/reload` (memory: "Hooks staged-copy /reload semantics"). The user needs `/claude:plugin update` or `reinstall`, or `reset`, for the hook to run. `apply` does not re-stage an intact record. Recommend one sentence in CHANGELOG and in `docs/hooks-compatibility.md`.

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | Staged `hooks.json` and `state.json` records of plugins declaring `PostModelSwitch` | Documentation only; the user reinstalls or updates |
| Live service config | None -- verified: the event has no service registration | none |
| OS-registered state | None -- verified: no OS registration involved | none |
| Secrets/env vars | `PI_CACHE_RETENTION` is read (not written) for `cache_ttl` | none |
| Build artifacts | `schema/claude-plugin.schema.json` regenerated for the new reason | `npm run schema:generate` |

## Common Pitfalls

### Pitfall 1: the harness's forced `set_model faux-1`
**What goes wrong:** `world.ts` sends `set_model faux/faux-1` after every profile Pi start `[repo features/support/world.ts:1584]`. With a second model registered and a resumed session on it, that request fires a `PostModelSwitch` (`sdk`) that a resume scenario does not expect, and it also undoes the restore.
**How to avoid:** a launch option that skips the forced `set_model` for resume scenarios; keep `faux-1` first in the faux model list so a plain start lands on it and the forced request is a no-op (`_emitModelSelect` returns early on equal models `[Pi 1.9.1 agent-session.js:2145-2154]`).

### Pitfall 2: `getContextUsage()` is not exactly Claude's `context_tokens`
Pi returns the last assistant usage (`totalTokens || input+output+cacheRead+cacheWrite`) plus an estimate of later messages, the estimate of all messages when no response has usage, and `tokens: null` right after a compaction `[Pi 1.9.1 agent-session.js:3647-3680]`; `undefined` when the model has no context window. Claude's value is the last response's four counts only, `0` before the first response `[docs]`. They agree when the last branch entry is a completed assistant reply (the usual switch between turns). They differ after an aborted or failed turn and after tool results. Omit on `null`/`undefined`. Locked decision uses `getContextUsage`; see Open Question 3.

### Pitfall 3: one closed table forgotten
**What goes wrong:** `REQUIRED_EVENT_FIELDS`, `TRANSLATORS`, `MATCH_FIELDS`, `CHILD_EVENT_POLICY`, `EVENT_HANDLER_TYPES`, `BLOCKING_EVENT_DEFAULT_SECONDS` are forced; the composite conditional types `CompositeEventFor`/`CompositeReturnFor` are not (an unlisted event falls to `never`) `[repo dispatch.ts:1488-1527]`. With the handler of its own, `PostModelSwitch` stays out of the composite domain, so these two types need no row.
**Warning signs:** the test counts of registrations (`registrations.length === 15` in `test/bridges/hooks/event-router.test.ts` and `test/architecture/hooks-lifecycle.test.ts:387`) move to 16; `closed-set-enrollment.test.ts` event count 11 -> 12.

### Pitfall 4: the rewake label
`MATCH_FIELDS` in `async-rewake/rewake-text.ts:18-30` names a payload field whose value labels a rewake. The canonical name is not a payload field. Set `PostModelSwitch: undefined` (labeled by event alone, as `UserPromptExpansion`) and record it as a small difference, or put the canonical name on the synthetic event the executor gets (not in stdin) and teach the label reader. Recommend `undefined`: an `asyncRewake` PostModelSwitch hook is rare, and the stdin must not carry a non-Claude field.

### Pitfall 5: the 5-second wait blocks every prompt when a hook hangs
A hook with a 30 s timeout that never prints holds the next prompt 5 s, and (by the "wait again" rule) the prompt after it too, until the hook ends. Upstream holds the following request too, whether it waits again is not verified. Mitigation: the slot keeps the run; once it settles, no further wait. Bound: the hook's own timeout (30 s default).

### Pitfall 6: cost fields that look exact but are estimates
A dollar figure from a model with all-zero cost rates (faux models, local models, many custom `models.json` entries) is `0`, while Claude Code would price an unknown model at a default tier. Supply `estimated_cache_write_usd` only when the target's `input` or `cacheWrite` rate is above zero (Q2).

### Pitfall 7: per-run timing in cucumber
Every PostModelSwitch run is in the background; a step that switches the model must wait until the expected number of hook runs is recorded (copy `the user prompts {string} and {int} background hook runs finish`, `[repo features/step_definitions/hook/async.steps.ts:133-153]`), or the turn's recorded runs are incomplete.

## Code Examples

### The canonical fold (Q1), reproduces all 289 probed ids

Pinned to Claude Code 2.1.346. Written as data plus three small predicates so each function stays far under complexity 15. Source: inferred from `[probe]` runs, not read from upstream code.

```ts
// domain/components/hooks/claude-model-names.ts  [probe-derived; names ASSUMED]
// Two-part names: a following digit refuses the match (claude-opus-4-60 has no name).
const VERSIONED = [
  "claude-fable-5-2", "claude-fable-5-1", "claude-mythos-5-2", "claude-mythos-5-1",
  "claude-opus-5-5", "claude-opus-4-8", "claude-opus-4-7", "claude-opus-4-6",
  "claude-opus-4-5", "claude-opus-4-1", "claude-sonnet-5-5", "claude-sonnet-4-6",
  "claude-sonnet-4-5", "claude-haiku-5-5", "claude-haiku-4-5",
] as const;
// One-part names: also refused when followed by "-<1 or 2 digits>" not followed by a digit.
const BARE = [
  ["claude-fable-5", "claude-fable-5"], ["claude-mythos-preview", "claude-mythos-preview"],
  ["claude-mythos-5", "claude-mythos-5"], ["claude-opus-5", "claude-opus-5"],
  ["claude-opus-4", "claude-opus-4-0"], ["claude-sonnet-5", "claude-sonnet-5"],
  ["claude-sonnet-4", "claude-sonnet-4-0"],
] as const;
// Legacy names: refused when followed by a letter or digit.
const LEGACY = [
  "claude-3-7-sonnet", "claude-3-5-sonnet", "claude-3-5-haiku",
  "claude-3-opus", "claude-3-sonnet", "claude-3-haiku",
] as const;
// claude-opus-4-0 / claude-sonnet-4-0 spelled out, with optional date, -vN[:N], [1m]/[2m].
const ANCHORED = ["claude-opus-4-0", "claude-sonnet-4-0"] as const;
```

Algorithm (each step verified on the 289 rows):
1. `s = id.toLowerCase().replace(/(\d)\.(?=\d)/g, "$1-")` (only a dot between digits folds: `CLAUDE.OPUS.4.6` has no name).
2. An `ANCHORED` name matches when `s` ends with it after start, `.` or `/`, optionally followed by `[-@]\d{8}`, `-v\d+(:\d+)?`, `[1m]` or `[2m]`: return it.
3. Gate: some occurrence of a `VERSIONED`, `BARE`, or `LEGACY` name passes its predicate; else no name.
4. Return the first name, in the order `VERSIONED`, `BARE`, `LEGACY` above, with an occurrence that passes its predicate (`VERSIONED` in the priority step needs no predicate; the gate already held). The `BARE` entry's second element is the canonical name.

`CLAUDE_MODEL_NAMES` (28, the table D-RG3-02 tests against) = the 15 `VERSIONED`, the 7 canonical `BARE` values (`claude-fable-5`, `claude-mythos-preview`, `claude-mythos-5`, `claude-opus-5`, `claude-opus-4-0`, `claude-sonnet-5`, `claude-sonnet-4-0`), and the 6 `LEGACY`.

A simpler fold ("ordered list, each name not followed by a digit, one-part names not followed by `-\d{1,2}`") fails 5 synthetic ids only (`claude-3-opusx`, `claude-haiku-4-5-claude-opus-4-60`, `claude-opus-4-60-claude-haiku-4-5`, `claude-opus-4-0x`, `claude-opus-4-1234`); none is a real registry id. CONTEXT requires every observed row to pass, so use the full fold.

### The stdin of one switch (Q2)

```ts
// payloads/post-model-switch.ts  [ASSUMED names; field set from [probe] section 1]
export interface PostModelSwitchStdin {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "PostModelSwitch";
  readonly from_model?: string;            // event.previousModel?.id, else omitted
  readonly to_model: string;               // event.model.id
  readonly requested_model: string;        // event.model.id (D-RG3-03)
  readonly source: "command" | "picker" | "sdk" | "resume";
  readonly context_tokens?: number;        // ctx.getContextUsage()?.tokens, omitted on null/undefined
  readonly prompt_cache_warm?: boolean;    // Q2 rule
  readonly cache_ttl?: "5m" | "1h";        // Q2 rule
  readonly estimated_cache_write_usd?: number; // Q2 rule
}
```

`prompt_id` is not sent: no translator of the bridge sends it and Pi has no source for it (`docs/research/parity-gaps/hooks.md:432` "no Pi source"). `pricing` is left out (Q2).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| HKMS-01: "output ignored" (Claude Code 2.1.251) | Output reaches the next request (2.1.346) | before 2.1.346 | BACKLOG entry is stale; the evidence file replaces it |
| `PostModelSwitch` dropped as an unknown event | Admitted; `PreModelSwitch` stays unsupported | this phase | Plugins declaring only `PostModelSwitch` stop being partial |

## Answers to the ten questions

### Q1. Canonical names
Table of 28 names and the fold above `[probe]`. All 163 Claude ids in Pi 1.9.1's registry were probed directly; 159 fold to a name and the four `~anthropic/claude-*-latest` ids have none. The full observed table (289 ids) is in the appendix; every row is a unit case. Claude Code also remaps retired first-party ids before the event (`claude-opus-4-20250514`, `claude-opus-4-1` -> `to_model: claude-opus-5-5`) and drops `[1m]` from `to_model` for some ids `[probe]`; this is model resolution, which Pi does not do, so the bridge folds Pi's id as is.

### Q2. Cost fields
- Units `[Pi 1.9.1 pi-coding-agent docs/models-configuration.md:41-44]` "USD per million tokens"; `calculateCost` divides each rate by 1,000,000 `[Pi 1.9.1 pi-ai models.js:691-714]`. `promptCache.short/long` are seconds `[Pi 1.9.1 docs/models.md:106-112]`, `ProviderChatModelConfig.promptCache` "Best-effort prompt cache lifetime in seconds per retention tier" `[Pi 1.9.1 provider-composer.d.ts:47-48]`.
- `cache_ttl`: retention = `PI_CACHE_RETENTION === "long" ? "long" : "short"` (the rule of `getPromptCacheTtlMs`, `[Pi 1.9.1 pi-ai cache-warming.js:27-31]`); seconds = `to_model.promptCache?.[retention]`; `300` -> `"5m"`, `3600` -> `"1h"`, any other value or none -> omit. Registry: only `anthropic`, `github-copilot`, and 9 of 10 `radius` Claude models have `promptCache` `{short: 300, long: 3600}`; Bedrock, OpenRouter, Vercel, Cloudflare, opencode have none, so the field is left out for them `[Pi 1.9.1 registry read]`. Supply.
- `prompt_cache_warm`: the time of the last cache touch of `from_model` = the latest of (the entry `timestamp` of the last assistant message whose `provider`/`model` are `from_model`'s) and (`usage` entries with `kind: "cache_warm"` for that model, `[Pi 1.9.1 session-manager.js:905-919]`); warm iff `now - touch < ttl(from_model)` (`[docs]` prompt-caching: "The cache stays warm for one cache TTL after Claude Code last sent a request ... or Claude last responded"). `false` when `from_model` has no response in the branch. Omit when `from_model`'s ttl is unknown. Supply.
- `estimated_cache_write_usd`: `context_tokens * rate / 1e6`, rate = `to.cost.cacheWrite` for `"5m"`, `to.cost.input * 2` for `"1h"` (Pi's own rule, comment "Anthropic charges 2x base input for 1h cache writes", `[Pi 1.9.1 models.js:701-711]`), with the tier chosen as `calculateCost` does (`context_tokens > tier.inputTokensAbove`, highest threshold). Omit when `context_tokens` or `cache_ttl` is omitted, or when `to.cost.input` and `to.cost.cacheWrite` are both 0. Supply.
- `pricing`: Claude's values are `configured` (managed setting), `catalog` (list price), `default` (unknown price) `[probe]`. Pi does not tell a built-in price from a `models.json` override through the extension API `[ASSUMED]`. Leave out and name it in `docs/hooks-compatibility.md`. See Open Question 4.
- `context_tokens`: `ctx.getContextUsage()?.tokens` (Pitfall 2). The `model_select` handler gets `ctx` as its second argument (`ExtensionHandler<E, R> = (event, ctx: ExtensionContext)`, `[Pi 1.9.1 types.d.ts:1233]`), and `ctx.getContextUsage` is bound for extensions `[Pi 1.9.1 agent-session.js:2982]`.

### Q3. `resume`
Pattern 4. The bridge can read both models for a process `--continue`/`--resume`/`--session` start and for an in-process `/resume`, when the settings name a default or models are scoped. Gap otherwise.

### Q4. RPC mode
`ctx.mode` is `"tui" | "rpc" | "json" | "print"` `[Pi 1.9.1 types.d.ts:237]`, present on the `model_select` ctx. `ctx.mode === "rpc"` -> `sdk`. `json` and `print` modes run one prompt and offer no model change, so `set` -> `command` there is unreachable in practice.

### Q5. Cucumber harness
- Driving Pi: the profile Pi is an RPC process (`this.pi.request(...)`). `set_model` and `cycle_model` are RPC commands `[Pi 1.9.1 rpc-mode.js:385-400]`; the harness already sends `set_model` `[repo world.ts:1584]`. Every RPC switch reads `source: sdk`.
- Second model: `features/lib/scripted-model/extension.ts` calls `createFauxCore({})`, which defaults to `faux-1` `[repo extension.ts:289]`, `[Pi 1.9.1 pi-ai providers/faux.js:328-340]`. Add an optional harness file (as `reasoning-model`, `[repo extension.ts:238-241]`) that lists extra model ids, and pass `createFauxCore({ models: [faux-1, ...extra] })`; the provider's `models:` mapping already maps over `faux.models` and needs `promptCache` and `cost` copied for the cost-field scenarios (`ProviderChatModelConfig.promptCache`, `[Pi 1.9.1 provider-composer.d.ts:47-48]`). Ids: `claude-opus-4-6` (folds), `claude-haiku-4-5` (folds, for last-switch-wins), and `faux-1` (no name).
- Assertions: `Then the hooks record these runs:` reads every stdin field as a column, `to_model` as `to model` `[repo runs.steps.ts:103-129]`; `Then the model receives these calls:` reads each message, hidden ones included (`features/hook/additional-context.feature:7-26`).
- New steps (nearest existing): `When the user switches the model to {string} and {int} hook runs finish` (copy `async.steps.ts:133-153`); `Given the user has switched the model to {string}`; `When the user cycles the model ...`; `Given pi runs with the scripted model and these models:` (copy `model.steps.ts` `pi runs with a scripted model that reasons`). TUI for `command`/`picker`: `PiTuiSession.sendLine("/model claude-opus-4-6")` and `typeText("\u0010")` (Ctrl+P) exist `[repo features/lib/pi-tui.ts:490-500]`; one TUI scenario covers both.
- 5-second rule: a recording hook with `waits: true` never finishes before its release step `[repo features/lib/hook-files.ts:57-62]`, so the first prompt's run start waits the full 5 s and goes without the text; release, then the next prompt carries it. Deterministic, costs about 5 s. The "finished" case: a hook that prints and exits; the prompt waits for it (at most 5 s). Last switch wins: hook A matcher `claude-opus-4-6` prints `ctx-opus`, hook B matcher `claude-haiku-4-5` prints `ctx-haiku`; switch to opus then haiku, prompt: only `ctx-haiku`. Late older result dropped: hook A `waits`, release it after the second switch; the next prompt carries nothing from A.
- Profiles: `adapter` runs `not @builtin-only`; `builtin` runs only `@mcp or @builtin-only` `[repo cucumber.json]`. A hook feature with no `@mcp` tag runs under `adapter` only, which is right: the event does not touch MCP.

### Q6. Delivery
Pattern 3. `before_agent_start`, not `input`. `model_select` starts the run with `.catch` and returns. systemMessage label `PostModelSwitch:<canonical>` (or bare), failures through `failureNotices`, long output through the executor's cap.

### Q7. Admission
Pattern 1 for the four places, Pattern 2 for the handler. Per row of probe section 8: `ClaudeHookEvent` + `ADMITTED_EVENT_NAMES` (append last); `NON_TOOL_EVENT_FIELDS.PostModelSwitch = "to_model"`; `NON_TOOL_EVENT_CLOSED_SETS` `Exclude` gains it; `EVENT_HANDLER_TYPES.PostModelSwitch = NO_MODEL_TYPES` (`command`, `http`, `mcp_tool`); `BLOCKING_EVENT_DEFAULT_SECONDS.PostModelSwitch = 30`; `TRANSLATORS.PostModelSwitch = translatePostModelSwitch`; `REQUIRED_EVENT_FIELDS.PostModelSwitch = ["to_model", "source"]` (the synthetic event's fields); `MATCH_FIELDS.PostModelSwitch = undefined` (Pitfall 4); `CHILD_EVENT_POLICY.PostModelSwitch = "suppress"`; `CompositeDispatchEvent` `Exclude` gains it; `NoticeEvent`/`FailureNoticeEvent`/`showsFailures` gain it; `ModelSelectEvent` re-exported from `platform/pi-api.ts`.

### Q8. Never-match report
- Compute in `partitionGroups` after `matcherCondition` returns `null`, for the `model-name` rule only: `m = parseNameMatcher(raw)`; never-match iff (`name-set` and no member in `CLAUDE_MODEL_NAMES`) or (`regex` and no table name passes `m.pattern.test`). `match-all` never. Record one entry per handler that would run (`classifyHandler(...) === "runs"`), so a `prompt` handler reports only `{hook type mismatch}`.
- Record: `MatcherMismatchedHook { event: "PostModelSwitch"; matcher: string }` and `HooksPartition.matcherMismatched`, beside `mismatched` `[repo partition.ts:21-37]`.
- Chain (from `git show --stat` of `28428f0b`, `0abac52c`, `12e22e9a`, `a3ba435a`, `bfc797b8`, `14de8d40`, `0624dc7d`, `1a4d1d9c`, `4121f820`, `4fe2d713`, `0a60b36e`, `4f6aa1d9`): `domain/components/hooks.ts` (re-export, parse result), `domain/hooks-resolution.ts`, `domain/hooks-composition.ts`, `domain/resolver-types.ts` (schema + drift checks), `domain/plugin-resolver.ts`; `shared/notification-types.ts` (`Reason` tail), `shared/notification-wire.ts`, `shared/notify-reasons.ts` (`CommandPrivateReason`); `orchestrators/plugin/shared.ts` (`LedgerDegradationSignals.hookMatcherMismatch`, `hookMatcherMismatchText`, `ledgerHookReasons`), `install-outcome.ts` (signal + debug lines), `install-flow-ledger.ts`, `install-cascade.ts`, `install-cascade.messaging.ts`, `install-flow-dependency-ledger.ts`, `enable-disable.ts`, `update-row.ts`, `update-swap.ts`, `orchestrators/types.ts`, `info.ts` (note), `orchestrators/import/execute.ts`, `orchestrators/reconcile/{apply,apply-outcomes,notify}.ts`; `schema/claude-plugin.schema.json` (`npm run schema:generate`); docs `json-output.md`, `output-catalog.md`, `hooks-compatibility.md`; tests `notify-closed-set-locks`, `compat-01-no-expansion`, catalog contract/parser/wire counters and fixtures `plugin-install.ts`, `plugin-info.ts`, and the unit tests of each file.
- Token: `hook matcher mismatch` (two or more lower-case words, no leading `requires`, reads as the sibling of `hook type mismatch` `[repo notification-types.ts comment on git missing]`). Order on a row: `{orphan rewake}`, `{hook type mismatch}`, `{hook matcher mismatch}`, then the malformed kinds.
- Note text, the shape of `hookTypeMismatchText` (`[repo orchestrators/plugin/shared.ts:185-198]`: `hook on <event>[ (matcher "<m>")] of type "<t>" will not run: ...`): `hook on PostModelSwitch (matcher "<m>") matches no Claude Code model name: it runs only for a model that Claude Code has no name for`.
- Catalog states: `success-with-hook-matcher-mismatch` (copy `[repo docs/output-catalog.md:697-709]`) and `available-with-hook-matcher-mismatch-note` (copy `[repo docs/output-catalog.md:3354-3365]`).

### Q9. Invalid regex upstream
Probed `[probe]`: matcher `claude-(opus` on `PostModelSwitch`. Claude Code 2.1.346 admits it; its debug log reads `Invalid regex pattern in hook matcher: claude-(opus`; the hook did not run for `claude-opus-4-6` or `claude-3-opus-20240229` (both have a name) and ran for `my-gateway-model` (no name). A control hook `^zzz` ran only for `my-gateway-model`. So upstream treats it as a matcher that matches no name, which differs from CONTEXT's `regex` drop. Open Question 1.

### Q10. Pitfalls and plan split
Pitfalls above. Plan split, tracer first:

| Plan | Wave | Content | Scenario |
|------|------|---------|----------|
| 01 tracer | 1 | Task 1: the matcher-rule table and the four forced places, no behavior change (existing suites prove it). Task 2: the canonical table and fold with all 289 rows as unit cases. Task 3: admission rows, `ModelSelectEvent` export, handler of its own, slot with the 5-second wait, `sdk` source, minimal stdin (`from_model`, `to_model`, `requested_model`, `source`, `context_tokens`) | RPC switch `faux-1` -> `claude-opus-4-6`, hook matcher `claude-opus-4-6` prints text, next prompt carries `PostModelSwitch hook additional context: ...`, stdin row |
| 02 delivery | 2 | Unfinished hook waits one request more; last switch wins and late result dropped; `/reload` empties; systemMessage and failure notices; long output; no-name target runs every hook; child suppression | Three D-RG3-05 scenarios plus the no-name scenario |
| 03 never-match | 2 | D-RG3-02 record, reason token, every surface of the chain, catalog states, wire schema | Install row `{hook matcher mismatch}`, `info` note |
| 04 sources | 3 | TUI `command` and `picker`; `resume` derivation and its gap cases | TUI scenario; resume scenario with settings default |
| 05 cost fields | 3 | `cache_ttl`, `prompt_cache_warm`, `estimated_cache_write_usd`, `pricing` left out | Stdin row with a faux Claude model carrying `promptCache` and cost |
| 06 records | 4 | Evidence file, `hooks-compatibility.md`, `claude-hooks-vs-pi-events.md`, BACKLOG, ROADMAP sentence, PROJECT rows, CHANGELOG | none |

Plans 02 and 03 touch different files (bridge vs. domain/orchestrators/shared) but both edit `partition.ts`-adjacent tests and docs; run them in sequence if one worktree hosts both (memory: parallel executors in one worktree). Plans 04 and 05 both edit `payloads/post-model-switch.ts`: sequence them.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The fold holds for ids outside the 289 probed | Code Examples | A future id folds differently; only for unprobed spellings |
| A2 | The PostModelSwitch part goes first in the hidden message | Pattern 3 | Order relative to UserPromptSubmit context differs from upstream |
| A3 | A rewake run does not take the slot | Pattern 3 | Text delivered one request later than upstream |
| A4 | The second prompt after an unfinished switch waits again up to 5 s | Pattern 3 | Extra delay compared with upstream |
| A5 | `pi-coding-agent` sends no `cacheRetention` for normal requests | Q2 | `cache_ttl` wrong when a setting changes retention |
| A6 | The extension cannot tell a catalog price from a `models.json` price | Q2 | `pricing` could have been supplied |
| A7 | `MATCHER_RULES` keeps each forced function under complexity 15 | Pattern 1 | A function needs a split |
| A8 | `cache_ttl` uses `to_model`'s `promptCache`, `prompt_cache_warm` uses `from_model`'s | Q2 | Mixed TTLs if the two models differ in retention tiers |

## Open Questions

1. **Invalid regex matcher (divergence CONTEXT does not record).**
   - What we know: Claude Code admits it and runs the hook only for a target with no name `[probe]` (Q9). CONTEXT drops the group as `regex` and makes the plugin partial, marked "not probed".
   - Recommendation: follow upstream. Stage the hook, fire it by the D-RG3-01 rule (`matcherFiresOnCommandName` already answers `false` for `invalid-pattern`), and report it as `{hook matcher mismatch}` with a note naming the invalid pattern. `nonToolMatcherCondition` then returns `null` for the `model-name` rule. Needs the orchestrator's ruling.
2. **"Longest known name wins" wording.** The probe shows a family priority (fable, mythos, opus, sonnet, haiku, legacy), not length, for ids that hold two names, and a refusal of a name followed by a digit. The decision text should say "the canonical fold of the probed table" rather than "longest". Recommend amending the wording of D-RG3-01 in PROJECT.md; behavior for every real id is the same.
3. **`context_tokens` source.** `getContextUsage()` adds an estimate of messages after the last response. Recommend keeping the locked source and documenting the difference; the alternative (read the last assistant `usage` from the branch) matches Claude exactly and is also inside Pi's API. Needs a ruling only if exact parity is wanted.
4. **`pricing`.** Recommend leaving it out. Alternative: always `"catalog"` for a model whose cost is non-zero. Needs a ruling.
5. **Resume gap scope.** Recommend the gap cases in Pattern 4 (no settings default and no scoped models; `--model` equal to the saved selection; `fork`).

## Not verified

- Whether Claude Code waits again for the request after the one that went without the text.
- Order of the PostModelSwitch text relative to UserPromptSubmit additional context in the same upstream message.
- Whether a rewake (asyncRewake) request upstream carries a pending PostModelSwitch text.
- Same-run delivery of a switch made while a run streams (CONTEXT Deferred).
- `agent` and `mcp_tool` handler types on PostModelSwitch upstream (docs only).
- Claude Code's behavior on resume with an explicit `--model`, and on a fork.
- `async: true` on a PostModelSwitch hook upstream.
- The fold on ids outside the 289 probed.

## Questionable decisions

- Owning the 5-second wait in `before_agent_start` measures the 5 seconds from the run start, after UserPromptSubmit hooks have run, not from the moment the prompt is sent.
- `cache_ttl` read from `to_model` and `prompt_cache_warm` from `from_model` (A8).
- `MATCH_FIELDS.PostModelSwitch = undefined`, so an asyncRewake PostModelSwitch hook is labeled by event alone, not `PostModelSwitch:<canonical>`.
- `REQUIRED_EVENT_FIELDS.PostModelSwitch` names fields of the synthetic event, as for `UserPromptExpansion`.
- Recording a never-match per handler (CONTEXT: "one note for each such hook"), so a group with two handlers gives two identical notes.
- No resume event when the settings name no default, even though Pi knows the model it picked.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests | yes | v26.15.0 (CI Node 24) | -- |
| Pi peer | runtime, harness | yes | 1.9.1 | -- |
| Claude Code | probes only | yes | 2.1.346 at `<claude-code 2.1.346 binary>` | -- |
| `unshare` | probes only | yes | util-linux | -- |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), `@cucumber/cucumber` (behavior) |
| Config file | `package.json` scripts, `cucumber.json` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/<path>.test.ts` |
| Full suite command | `npm run check` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HEVT-01 | Fold of all 289 ids | unit | `node --import ... --test test/domain/components/hooks/claude-model-names.test.ts` | Wave 0 |
| HEVT-01 | Stdin fields and cost formulas | unit | `... test/bridges/hooks/payloads/post-model-switch.test.ts` | Wave 0 |
| HEVT-01 | Handler not awaited, source map, child suppression, resume | unit | `... test/bridges/hooks/model-switch.test.ts` | Wave 0 |
| HEVT-01 | Hook runs on a switch, stdin row | behavior | `npm run test:cucumber:profile` (adapter) on `features/hook/model-switch.feature` | Wave 0 |
| HEVT-02 | Never-match record | unit | `... test/domain/components/hooks/partition.test.ts` | exists |
| HEVT-02 | Row reason and info note | behavior + catalog | `features/hook/model-switch.feature`, `test/architecture/catalog-uat/*` | partial |
| HEVT-03 | Slot, 5-second wait, last switch wins, reload empties | unit (`mock.timers`) | `... test/bridges/hooks/runtime.test.ts`, `event-router.test.ts` | exists |
| HEVT-03 | Three delivery rules | behavior | `features/hook/model-switch.feature` | Wave 0 |
| HEVT-04 | `PreModelSwitch` stays partial | unit + behavior | `test/domain/components/hook-events.test.ts`, `features/hook/configuration.feature` | exists |

### Sampling Rate
- **Per task commit:** the pre-commit hook (`npm run check:commit`) plus the focused unit file.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/domain/components/hooks/claude-model-names.test.ts` -- the 289-row table
- [ ] `test/bridges/hooks/model-switch.test.ts`, `test/bridges/hooks/payloads/post-model-switch.test.ts`
- [ ] `features/hook/model-switch.feature`, `features/step_definitions/hook/model-switch.steps.ts`
- [ ] Harness: extra faux models with `promptCache`/`cost`, a launch option without the forced `set_model`

## Security Domain

ASVS level 1, block on high.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | no | -- |
| V4 Access Control | no | -- |
| V5 Input Validation | yes | Matcher regex from plugin files: compiled once by `parseNameMatcher`, tested against 28 fixed short names at install and one name per switch; hook output capped by `capHookContext` |
| V6 Cryptography | no | -- |
| V7 Error Handling and Logging | yes | Debug lines through `hookDebugLog` (redacted); NFR-2 `.catch` on every started promise |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Catastrophic-backtracking regex in a matcher | DoS | Inputs are short fixed names (at most 22 characters); same exposure as `UserPromptExpansion` today |
| Hook output injected into the model request | Tampering | Same trust as every hook context: plugin hooks are user-installed code; capped at 10,000 characters per string |
| A hanging hook delaying prompts | DoS | 5-second bound per run start; hook timeout 30 s |
| Settings or session file read at `session_start` | Information disclosure | Read through Pi's API only; nothing written; ids only reach the hook's stdin, as upstream |

## Sources

### Primary (HIGH confidence)
- Sandboxed Claude Code 2.1.346 runs this session (canonical names, invalid regex).
- Pi 1.9.1 installed sources: `agent-session.js`, `agent-session-runtime.js`, `main.js`, `sdk.js`, `virtual-models.js`, `rpc-mode.js`, `runner.js`, `loader.js`, `types.d.ts`, `settings-schema.d.ts`, `provider-composer.d.ts`, `session-manager.d.ts/js`; pi-ai `models.js`, `cache-warming.js`, `providers/faux.js/.d.ts`, `types.d.ts`.
- This worktree: the files cited inline, and commits `28428f0b` through `4f6aa1d9`.

### Secondary (MEDIUM confidence)
- code.claude.com hooks reference (PostModelSwitch, PreModelSwitch sections) and prompt-caching page, read this session.

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new package; all APIs read in the installed peer.
- Architecture: HIGH -- every reused function read this session.
- Canonical fold: HIGH on the 289 rows, LOW outside them.
- Cost fields: MEDIUM -- units verified, meaning partly assumed (A5, A6, A8).
- Pitfalls: HIGH for harness and admission, MEDIUM for delivery timing.

**Research date:** 2026-12-15
**Valid until:** the next Claude Code release that adds a model name, or the next Pi minor release

## Appendix: observed canonical names (Claude Code 2.1.346, every row a unit case)

Each line: canonical name, then every `to_model` that gave it `[probe]`.

- `claude-3-5-haiku`: `claude-3-5-haiku-20241022`, `claude-3.5-haiku`, `claude-3-5-haiku-claude-3-haiku`, `claude-3-5-haiku-latest`, `claude-3-haiku-claude-3-5-haiku`
- `claude-3-5-sonnet`: `anthropic/claude-3.5-sonnet`, `claude-3-5-sonnet-20240620`, `claude-3-5-sonnet-20241022`, `claude-3-5-sonnet-20241022-v2:0`, `claude-3-5-sonnet-latest`, `claude-3-5-sonnet-v2`
- `claude-3-7-sonnet`: `anthropic/claude-3.7-sonnet`, `claude-3-7-sonnet-20250219`, `claude-3-7-sonnet-latest`
- `claude-3-haiku`: `claude-3-haiku-20240307`
- `claude-3-opus`: `claude-3-opus-latest`
- `claude-3-sonnet`: `claude-3-sonnet-20240229`
- `claude-fable-5-1`: `anthropic/claude-fable-5.1-batch`, `anthropic/claude-fable-5.1:batch`, `anthropic.claude-fable-5-1`, `anthropic/claude-fable-5.1`, `claude-fable-5-1`, `claude-fable-5.1`, `global.anthropic.claude-fable-5-1`, `us.anthropic.claude-fable-5-1`
- `claude-fable-5-2`: `anthropic/claude-fable-5.2-batch`, `anthropic/claude-fable-5.2:batch`, `anthropic.claude-fable-5-2`, `anthropic/claude-fable-5.2`, `anthropic/claude-fable-5.2-fast`, `claude-fable-5-2`, `claude-fable-5.2`, `claude-fable-5-2-claude-mythos-5-2`, `claude-fable-5-2-claude-opus-5-5`, `claude-mythos-5-2-claude-fable-5-2`, `claude-opus-5-5-claude-fable-5-2`, `global.anthropic.claude-fable-5-2`, `us.anthropic.claude-fable-5-2`
- `claude-fable-5`: `anthropic/claude-fable-5-batch`, `anthropic/claude-fable-5:batch`, `anthropic.claude-fable-5`, `anthropic/claude-fable-5`, `claude-fable-5`, `global.anthropic.claude-fable-5`, `us.anthropic.claude-fable-5`
- `claude-haiku-4-5`: `anthropic.claude-haiku-4-5-20251001-v1:0`, `anthropic/claude-haiku-4.5-batch`, `anthropic/claude-haiku-4.5:batch`, `anthropic/claude-haiku-4.5`, `au.anthropic.claude-haiku-4-5-20251001-v1:0`, `claude-haiku-4-5[1m]`, `claude-haiku-4-5-20251001`, `claude-haiku-4-5`, `claude-haiku-4.5`, `claude-opus-4-9-claude-haiku-4-5`, `eu.anthropic.claude-haiku-4-5-20251001-v1:0`, `global.anthropic.claude-haiku-4-5-20251001-v1:0`, `in.anthropic.claude-haiku-4-5-20251001-v1:0`, `jp.anthropic.claude-haiku-4-5-20251001-v1:0`, `us.anthropic.claude-haiku-4-5-20251001-v1:0`
- `claude-haiku-5-5`: `anthropic/claude-haiku-5.5-batch`, `anthropic/claude-haiku-5.5:batch`, `anthropic.claude-haiku-5-5`, `anthropic/claude-haiku-5.5`, `au.anthropic.claude-haiku-5-5`, `ca.anthropic.claude-haiku-5-5`, `claude-haiku-5-5`, `claude-haiku-5.5`, `eu.anthropic.claude-haiku-5-5`, `global.anthropic.claude-haiku-5-5`, `jp.anthropic.claude-haiku-5-5`, `us.anthropic.claude-haiku-5-5`
- `claude-mythos-5-1`: `anthropic/claude-mythos-5.1`, `claude-mythos-5-1`
- `claude-mythos-5-2`: `anthropic/claude-mythos-5.2`, `claude-mythos-5-2`, `claude-mythos-5-2-claude-opus-5-5`, `claude-opus-5-5-claude-mythos-5-2`
- `claude-mythos-5`: `anthropic/claude-mythos-5`, `claude-mythos-5`
- `claude-mythos-preview`: `claude-mythos-preview`
- `claude-opus-4-0`: `claude-opus-4-0-20250514`, `claude-opus-4@20250514`, `claude-opus-4-20250514-v1:0`, `claude-opus-4--6`, `claude-opus-4`, `claude-opus-4-claude-sonnet-4`, `claude-opus-4x`, `claude-sonnet-4-claude-opus-4`
- `claude-opus-4-1`: `anthropic.claude-opus-4-1-20250805-v1:0`, `anthropic/claude-opus-4.1:batch`, `anthropic/claude-opus-4.1`, `claude-opus-4-0-claude-opus-4-1`, `claude-opus-4-1234`, `claude-opus-4-1-claude-opus-4-0`, `claude-opus-4-1x`, `us.anthropic.claude-opus-4-1-20250805-v1:0`
- `claude-opus-4-5`: `anthropic.claude-opus-4-5-20251101-v1:0`, `anthropic/claude-opus-4.5-batch`, `anthropic/claude-opus-4.5:batch`, `anthropic/claude-opus-4.5`, `claude-opus-4-5-20251101`, `claude-opus-4-5@20251101`, `claude-opus-4-5-claude`, `claude-opus-4-5`, `eu.anthropic.claude-opus-4-5-20251101-v1:0`, `global.anthropic.claude-opus-4-5-20251101-v1:0`, `us.anthropic.claude-opus-4-5-20251101-v1:0`
- `claude-opus-4-6`: `9claude-opus-4-6`, `a/claude-opus-4-6`, `a_claude-opus-4-6`, `anthropic/claude-opus-4.6-batch`, `anthropic/claude-opus-4.6:batch`, `anthropic/claude-opus-4.6`, `anthropic.claude-opus-4-6-v1`, `arn:aws:bedrock:us-east-1:123:inference-profile/us.anthropic.claude-opus-4-6-v1`, `au.anthropic.claude-opus-4-6-v1`, `claude-3-5-haiku-claude-opus-4-6`, `claude-3-7-sonnet-claude-opus-4-6`, `claude-haiku-4-5-claude-opus-4-60`, `claude-haiku-4-5-claude-opus-4-6`, `claude-opus-4-5-claude-opus-4-6`, `claude-opus-4-60-claude-haiku-4-5`, `claude-opus-4-6.0`, `claude-opus-4-6-123456789`, `claude-opus-4-6-12345678`, `claude-opus-4-6-1234567`, `claude-opus-4-6 1`, `claude-opus-4-6:1`, `claude-opus-4-6@1`, `claude-opus-4-6_1`, `claude-opus-4.6.1`, `claude-opus-4-6[1m]`, `claude-opus-4-6a`, `claude-opus-4-6-claude-haiku-4-5`, `claude-opus-4-6-claude-opus-4-5`, `claude-opus-4-6`, `claude-opus-4.6`, `Claude-Opus-4.6`, `CLAUDE-OPUS-4-6`, `claude-opus-4-6-claude-sonnet-4-6`, `claude-opus-4-6-v1`, `claude-opus-4-6.x`, `claude-opus-4-6@x`, `claude-opus-4-6x`, `claude-sonnet-4-6-claude-opus-4-6`, `eu.anthropic.claude-opus-4-6-v1`, `global.anthropic.claude-opus-4-6-v1`, `my-claude-opus-4-6`, `us.anthropic.claude-opus-4-6-v1`, `xclaude-opus-4-6`
- `claude-opus-4-7`: `anthropic/claude-opus-4.7-batch`, `anthropic/claude-opus-4.7:batch`, `anthropic.claude-opus-4-7`, `anthropic/claude-opus-4.7`, `au.anthropic.claude-opus-4-7`, `claude-opus-4-7`, `eu.anthropic.claude-opus-4-7`, `global.anthropic.claude-opus-4-7`, `jp.anthropic.claude-opus-4-7`, `us.anthropic.claude-opus-4-7`
- `claude-opus-4-8`: `anthropic/claude-opus-4.8-batch`, `anthropic/claude-opus-4.8:batch`, `anthropic.claude-opus-4-8`, `anthropic/claude-opus-4.8`, `anthropic/claude-opus-4.8-fast`, `au.anthropic.claude-opus-4-8`, `claude-opus-4-8`, `claude-opus-4.8`, `eu.anthropic.claude-opus-4-8`, `global.anthropic.claude-opus-4-8`, `jp.anthropic.claude-opus-4-8`, `us.anthropic.claude-opus-4-8`
- `claude-opus-5-5`: `anthropic/claude-opus-5.5-batch`, `anthropic/claude-opus-5.5:batch`, `anthropic.claude-opus-5-5`, `anthropic/claude-opus-5.5`, `anthropic/claude-opus-5.5-fast`, `au.anthropic.claude-opus-5-5`, `claude-opus-5-5-2`, `claude-opus-5-5`, `claude-opus-5.5`, `claude-opus-5-claude-opus-5-5`, `eu.anthropic.claude-opus-5-5`, `global.anthropic.claude-opus-5-5`, `jp.anthropic.claude-opus-5-5`, `us.anthropic.claude-opus-5-5`
- `claude-opus-5`: `anthropic/claude-opus-5-batch`, `anthropic/claude-opus-5:batch`, `anthropic/claude-opus-5`, `anthropic/claude-opus-5-fast`, `au.anthropic.claude-opus-5`, `claude-opus-5-2025`, `claude-opus-5-20260101`, `claude-opus-5`, `eu.anthropic.claude-opus-5`, `global.anthropic.claude-opus-5`, `in.anthropic.claude-opus-5`, `us.anthropic.claude-opus-5`
- `claude-sonnet-4-0`: `claude-sonnet-4-0`, `claude-sonnet-4-20250514`, `claude-sonnet-4@20250514`, `claude-sonnet-4`, `us.anthropic.claude-sonnet-4-20250514-v1:0`
- `claude-sonnet-4-5`: `anthropic.claude-sonnet-4-5-20250929-v1:0`, `anthropic/claude-sonnet-4.5`, `au.anthropic.claude-sonnet-4-5-20250929-v1:0`, `claude-haiku-4-5-claude-sonnet-4-5`, `claude-sonnet-4-5[1m]`, `claude-sonnet-4-5@20250929`, `claude-sonnet-4-5-claude-haiku-4-5`, `claude-sonnet-4-5`, `eu.anthropic.claude-sonnet-4-5-20250929-v1:0`, `global.anthropic.claude-sonnet-4-5-20250929-v1:0`, `jp.anthropic.claude-sonnet-4-5-20250929-v1:0`, `us.anthropic.claude-sonnet-4-5-20250929-v1:0`
- `claude-sonnet-4-6`: `anthropic/claude-sonnet-4.6-batch`, `anthropic/claude-sonnet-4.6:batch`, `anthropic.claude-sonnet-4-6`, `anthropic/claude-sonnet-4.6`, `au.anthropic.claude-sonnet-4-6`, `claude-sonnet-4-6`, `claude-sonnet-4.6`, `eu.anthropic.claude-sonnet-4-6`, `global.anthropic.claude-sonnet-4-6`, `jp.anthropic.claude-sonnet-4-6`, `us.anthropic.claude-sonnet-4-6`
- `claude-sonnet-5-5`: `anthropic/claude-sonnet-5.5-batch`, `anthropic/claude-sonnet-5.5:batch`, `anthropic.claude-sonnet-5-5`, `anthropic/claude-sonnet-5.5`, `au.anthropic.claude-sonnet-5-5`, `ca.anthropic.claude-sonnet-5-5`, `claude-haiku-5-5-claude-sonnet-5-5`, `claude-sonnet-5-5`, `claude-sonnet-5.5`, `claude-sonnet-5-claude-sonnet-5-5`, `eu.anthropic.claude-sonnet-5-5`, `global.anthropic.claude-sonnet-5-5`, `jp.anthropic.claude-sonnet-5-5`, `us.anthropic.claude-sonnet-5-5`
- `claude-sonnet-5`: `anthropic/claude-sonnet-5-batch`, `anthropic/claude-sonnet-5:batch`, `anthropic.claude-sonnet-5`, `anthropic/claude-sonnet-5`, `au.anthropic.claude-sonnet-5`, `claude-sonnet-5`, `eu.anthropic.claude-sonnet-5`, `global.anthropic.claude-sonnet-5`, `in.anthropic.claude-sonnet-5`, `us.anthropic.claude-sonnet-5`
- no name: `~anthropic/claude-fable-latest`, `~anthropic/claude-haiku-latest`, `~anthropic/claude-opus-latest`, `~anthropic/claude-sonnet-latest`, `arn:aws:bedrock:us-east-1:123:application-inference-profile/abc`, `claude-2.0`, `claude-2.1`, `claude-3-opusx`, `claude-fable-5-3`, `claude-foo-1-2`, `claude-haiku-3-5`, `claude-haiku-4-6`, `claude-haiku-4`, `claude-haiku-5`, `claude-instant-1.2`, `claude-mythos-5-3`, `claude-mythos-preview-1`, `claude-mythos-preview2`, `claude-opus-40`, `claude-opus-4-0x`, `claude-opus-4-60`, `claude-opus-4-61`, `claude-opus4-6`, `claude_opus_4_6`, `CLAUDE.OPUS.4.6`, `claude-opus-4-9`, `claude-opus-5-1`, `claude-opus-5-55`, `claude-opus-5-9`, `claude-opus-9-9`, `claude-sonnet-3-7`, `claude-sonnet-4-9`, `claude-sonnet-5-1`, `claude-sonnet-5-55`, `claude-sonnet-5-6`, `gpt-5`, `my-gateway-model`, `opus-4-6`

## Resolutions after the research

The orchestrator of the autonomous run ruled on the open questions on 2026-12-15. This section overrides the Open Questions above, and `03-CONTEXT.md` is amended to match. Each ruling is also in the maintainer's review file.

1. **Invalid regular expression (Open Question 1): follow Claude Code.** The hook is staged, runs only for a target with no canonical name, and is reported as `{hook matcher mismatch}` with a note that names the invalid pattern. The plugin is not partial for it.
2. **The wording of D-RG3-01 (Open Question 2):** the decision says "the fold that the research probed", not "the longest name wins". The 289 rows of the appendix are the contract.
3. **`context_tokens` (Open Question 3):** `ctx.getContextUsage()` stays the source. The document names the difference from Claude Code's count.
4. **`pricing` (Open Question 4):** left out.
5. **Resume gap cases (Open Question 5):** accepted as named Pi gaps: no default in the settings and no scoped models, a `--model` flag equal to the saved selection, and a fork.
6. **`prompt_id`:** left out. Nothing in the bridge produces a prompt id, and this phase adds none.
7. **The never-match note:** one note for each distinct matcher, not one for each handler. A group with two handlers shows one note.
8. **The label:** notices read `PostModelSwitch:<canonical name>`, or `PostModelSwitch` alone for a target with no name. An `asyncRewake` hook on this event is labeled by the event alone.
9. **The 5-second wait** is owned by `before_agent_start` and counts from the run start. Assumptions A2, A3, A4, and A8 stand as written and are listed in the evidence file as not verified upstream.
10. **`03-PATTERNS.md`, the "last seen model" cell:** do not build it. Pi reloads every extension at a session switch (answer Q3). Use Pattern 4 of this file.
11. **Plan split:** the six plans of answer Q10, in six waves, one after another, because one worktree runs them. The planner may split plan 01 if it does not fit one executor's context.
12. **No `CHANGELOG.md` change and no version change in this phase.** Both happen once, at the pull request.
