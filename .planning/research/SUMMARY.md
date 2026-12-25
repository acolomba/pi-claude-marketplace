# Project Research Summary

**Project:** pi-claude-marketplace, milestone `runtime-gaps` (Claude Code Run-time Parity Gaps)
**Domain:** A Pi extension that runs Claude Code plugins. This milestone closes run-time gaps in hooks, skill and command frontmatter, and agent fields.
**Researched:** 2026-12-14
**Upstream versions checked:** Claude Code 2.1.346, Pi 1.9.1 (floor) and 1.10.0, pi-subagents 0.89.2 (floor) and 0.90.0, pi-mcp-adapter 7.0.1
**Confidence:** MEDIUM overall. The seams in Pi and the companions were read in package files (HIGH). The Claude Code contract is mostly read in documents and binary strings (MEDIUM). Some rows are not verified and are named below.

## Executive Summary

This milestone adds run-time behavior that Claude Code has and the extension lacks. The rule is D-RG-01: parity means the capabilities of Claude Code, not only what the official marketplace needs. A row that stays open at the end needs a recorded decision or a named Pi or companion gap. Use in a plugin sample may order the work. It may not remove a row.

The reports agree on the main finding. Almost every row can be built at the current floors: Pi `>=1.9.1`, pi-subagents `>=0.89.2`, pi-mcp-adapter `>=7.0.1`. No new dependency is needed. Three of the four reports agree that the work needs three shared seams first: one handler-type executor with a per-(event, type) table, one per-run effect owner (apply at invocation, restore at `agent_settled`), and one hooks-composition value that the five install-path readers share. Each later row then becomes one table entry plus one executor or one effect. A declined row leaves its table entry out and nothing else changes.

Only a few rows are blocked by a missing API in Pi or a companion. They are: `mcp_tool` hooks under Pi's built-in MCP, `PreModelSwitch`, agent `maxTurns`, agent `isolation` as a frontmatter field, agent `memory: local`, and control (not observation) of a foreground subagent's start and stop. Each has a drafted upstream request below. Everything that touches NFR-5, a rule-pack chokepoint, or the choice of runner is a decision for the maintainer, never a "cannot". The main risks are silent never-fire hooks, state that is not restored after a skill override, `http` hook data leaving the machine, double firing of subagent events, and backlog designs that upstream has since changed.

## Key Findings

### Recommended Stack

No dependency, devDependency, or peer range changes. Pi 1.10.0 adds nothing these rows use. pi-subagents 0.90.0 adds `task:subagent:lifecycle` and a `label` input, and no row needs either (see disagreement 3).

**Core technologies:**

- `@earendil-works/pi-coding-agent` `>=1.9.1`: `model_select`, `user_bash`, `agent_settled`, `setThinkingLevel`, `setActiveTools`, `setModel`, `ctx.modelRegistry`, `pi.events` all exist at the floor.
- `pi-subagents` `>=0.89.2` (optional peer): the `subagent` tool, `subagent:async-*` events, the structured delegation API (`prompt-template:subagent:request` and `:response`), and runtime agent registration. Reach it by event name only, with local mirrored types in a new `platform/subagent-bus.ts`. Never import it.
- `pi-mcp-adapter` `>=7.0.1` (optional peer): `pi-mcp-adapter:runtime-tool-call:v1` for `mcp_tool` hooks when the adapter is the active MCP implementation.
- Node built-ins: global `fetch` and `AbortSignal.timeout` for `http` hooks. No `undici`, no `node:http`.
- `@earendil-works/pi-ai`: stays a dev dependency (the cucumber faux model). Production code does not import it.

### Expected Features

The per-row contracts are in FEATURES.md. The roadmap needs this grouping.

**Must have (table stakes, no decision needed):**

- A2 `hooks` in `plugin.json` and the marketplace entry. Today these install as partial. The contract is known and the probe confirmed it.
- A1 `Agent` and `Task` matchers on the pi-subagents `subagent` tool.
- A5 `CLAUDE_PID` and `CLAUDE_CODE_CHILD_SESSION` in the hook environment.
- A6 `effort`, `disallowed-tools`, and `context: fork` for skills and commands.
- A3 `PostModelSwitch`. A4 `SubagentStart` and `SubagentStop`.

**Should have (each needs the maintainer's decision in its discuss step):**

- B1 `http` hooks. B2 `prompt` hooks. B3 `agent` hooks.
- B4 skill and command `model`. B5 skill frontmatter `hooks`. B6 `Notification` with `idle_prompt`. B7 refusal of a typed `user-invocable: false` command.

**Research first (C rows):**

- C1 `mcp_tool` hooks: half blocked in Pi. C2 agent `maxTurns`, `isolation`, `memory`: `memory` is translatable, the other two are pi-subagents gaps. C3 `PreToolUse` for a typed `!` line: Pi can do it, but nobody has read whether Claude Code does.

**Defer (group D, out of the milestone):** output styles (OUTSTYLE-01), any new tool of our own (CCTOOLS-01), an MCP client or subagent runner of our own, managed settings, reading Claude Code's files in place, PC-14, PC-16, PC-17, PC-18, PC-20.

**Never build (anti-features):** a made-up value for `CLAUDE_CODE_SESSION_ATTENDED` (no upstream contract); a model switch when the model, not the user, invokes a `model:` skill (upstream keeps the session model on that path); tool hooks for a `!` line before the contract is read.

### Architecture Approach

Hook work lands in the existing layers. The default `HookExecutor` (`bridges/hooks/dispatch.ts`) becomes a router that switches on handler type and returns the existing four-arm `HookExecResult`. I/O stays in `platform/` (`fetch`, the model call, the subagent bus) because the `bridges-hooks` zone may import `platform`. Hook sources compose once at install and the load reads only the staged copy. Per-run effects live in a new `orchestrators/run-effects.ts`, not in `edge/`.

**Major components:**

1. `bridges/hooks/handler-router.ts` with `exec-http`, `exec-prompt`, `exec-agent`, `exec-mcp-tool` behind it, plus a shared `hook-payload.ts` (removes the second `TRANSLATORS` copy in `async-rewake/registry.ts`).
2. `domain/components/hooks/handler-types.ts`: a closed table of (event, handler type) pairs with a compile-time completeness proof, as `BUCKET_A_EVENTS` has.
3. `domain/hooks-composition.ts` and one `parseHooksValue`, used by the five install-path readers (`install-outcome`, `update-swap`, `enable-disable`, `install-flow-ledger`, `info`).
4. `orchestrators/run-effects.ts` and `domain/run-effects.ts`: a frame stack for effort, model, and removed tools, with `MODEL_MAP` and the effort map lifted from `bridges/agents/convert.ts` into `domain/`.
5. `platform/subagent-bus.ts`: the pi-subagents channel names and reply shapes, mirrored locally.
6. New event files for `PostModelSwitch`, `SubagentStart`, `SubagentStop`, `Notification`, each following the event-admission checklist (the compile-forced tables in ARCHITECTURE.md).

### Critical Pitfalls

1. **`http` hooks send tool input to a plugin's host.** Write the NFR-5 decision row first. Put the request in one new `platform/` file that is the only addition to `fetch-chokepoint`'s `exclude`. Use `redirect: "manual"`, fill headers only from `allowedEnvVars`, redact URLs with `redactShownText`, and keep the untrusted-project gate.
2. **Admission by handler type alone.** Upstream runs `prompt` and `agent` hooks on 12 events only, and `SessionStart` runs only `command` and `mcp_tool`. Build the (event, type) table and the per-type timeout and dedupe keys before any new runner.
3. **Silent never-fire matchers.** Each new matcher target needs a closed set, a `⚠` row, or a match-all disposition, plus a scenario for the lanes that never fire. Do not widen `PiToolName` to `string`.
4. **Skill overrides that are never restored.** Use a frame stack written as session entries, restore on `agent_settled` (not `agent_end`, which fires per continuation), restore the model before the effort, restore tools as a delta, and enforce `disallowed-tools` in `tool_call`, not only through `setActiveTools`.
5. **Stale backlog designs and "cannot" for project rules.** Every phase starts with an evidence file pinned to 2.1.346. Every requirement row ends in done, a decision ID, or a named gap with a drafted request.

Also watch: double firing of subagent events across the parent and a background child; an `agent` hook or fork that starts a child whose own tool calls run the same hook; hook-merge order and heal for old `--partial` installs; and the env lanes (`prepareHookEnv` for both) with no write to `process.env`.

## Disagreements between the reports

Each item gives the claim in each report, the resolution by evidence, and what a phase must verify. A claim read in an installed or published package file, with file and version, outranks a claim from a report that did not read that package.

### 1. `prompt` hooks: `ctx.modelRegistry.complete()` or a pi-ai peer with `completeSimple`

- STACK.md: call `ctx.modelRegistry.complete(model, context, options)` (`dist/core/model-registry.d.ts:40`, Pi 1.9.1). Keep pi-ai a dev dependency. It cites Pi `docs/extensions.md:1224` ("use these instead of `pi-ai/compat`") and `pi-ai/dist/compat.d.ts:1-11` (compat is temporary and injects only environment keys). Pi's own examples do this.
- ARCHITECTURE.md: add pi-ai as a peer, a `pi-ai-chokepoint` rule, and `completeSimple`. It read the loader alias (`loader.js:56-73`) but not the Pi doc line or the compat header.
- PITFALLS.md: agrees with STACK (`ctx.modelRegistry.complete`), and adds the rule-pack ban.
- **Resolution: use `ctx.modelRegistry.complete()`.** pi-ai stays a dev dependency and no peer entry is added. Pi's loader already aliases pi-ai, so a peer entry would change nothing at run time. Take the one good idea from ARCHITECTURE.md: add a `pi-ai-chokepoint` rule that bans `@earendil-works/pi-ai` in `extensions/**` with no exemption. That rule is a maintainer decision and can land in phase 1. Type the call in `platform/pi-api.ts`, derived from `ExtensionContext["modelRegistry"]` (the pattern at `pi-api.ts:160-174`).
- **Phase must verify:** `complete()` is present in the 1.9.1 types and works from an event handler in print, json, and rpc modes; which model a hook uses (a decision: the hook's `model` through the agent model table, else a configured default, else the session model); the upstream system prompt, answer schema (`ok`, `reason`, `impossible`, `continueOnBlock`), and malformed-answer outcome from the 2.1.346 binary; the NFR-5 row for a model call.

### 2. `agent` hooks and `context: fork`: is there a structured return from pi-subagents

- FEATURES.md: pi-subagents has no structured-output return. It states that this was carried from 0.88.0 and 2.1.322 and did not read 0.89.2 ("not re-read at the 0.89.2 floor").
- STACK.md: read `src/api/delegation.d.ts` and `docs/extension-api.md` at 0.89.2 and 0.90.0. The structured delegation API (`prompt-template:subagent:request` / `:response`) returns text or a schema-checked JSON value, foreground only, and the file is identical in both versions. ARCHITECTURE.md read the same API in 0.90.0 (since 0.35.0).
- **Resolution: the structured API exists.** FEATURES.md's blocker on "structured output" is withdrawn. Two parts of FEATURES.md's complaint stay true. pi-subagents has no turn budget (removed in 0.59.0), so upstream's 50-turn bound on `agent` hooks has no Pi equivalent. `toolBudget` counts tool calls, not turns. So B3 is not blocked. Its 50-turn bound is a named pi-subagents gap (the same `maxTurns` request as C2), and any substitute (timeout, `toolBudget`) is a divergence that needs a decision row.
- **Phase must verify:** read the API again in the floor copy under `node_modules/.cache/optional-peers` of this worktree (STACK.md read it in a sibling worktree's cache, and this worktree has none yet); whether emitting the request from inside our `tool_call` handler is allowed (the doc says to emit "from a supported event callback or queued application step, not by recursively invoking the `subagent` tool inside another tool's `tool_call` hook"); how a read-only agent is registered (`pi-subagents:runtime-agent-register:v1` with `read`, `grep`, `find`); behavior with pi-subagents absent (delegation gets no reply, so use a timeout and the soft-dependency probe); recursion (a foreground child loads no ambient extension, D-PG3-04; do not use background children for hooks); the Claude built-in agent names for `context: fork` (`Explore`, `Plan`, `general-purpose` have no pi-subagents equivalent, so the mapping is a maintainer decision that the brief did not list).

### 3. `SubagentStart` and `SubagentStop`: floor bump or not, and the child lane

- STACK.md: no bump. Use Pi's `tool_call` and `tool_result` events for `toolName === "subagent"`. The result's `details.results[]` carries `agent`, `runId`, `messages`, `finalOutput`, `sessionFile`, and `transcriptPath` for single, chain, and parallel foreground runs. Use `subagent:async-started` and `subagent:async-complete` for background runs. `task:subagent:lifecycle` (0.90.0) is emitted only from `runSinglePath` (`subagent-executor.js:3656`) and has no transcript or last message.
- ARCHITECTURE.md: bump to 0.90.0 for the foreground lane, and the background child lane is half built: `CHILD_EVENT_POLICY` already names `SessionStart` as `SubagentStart` and `Stop` as `SubagentStop`, and both suppress today.
- PITFALLS.md: a background child and the parent can both see one subagent, so a run can fire twice or zero times. Write a lane table first.
- **Resolution:** STACK.md read the emit sites and the result types in source, and ARCHITECTURE.md read type files and docs. They do not conflict on the facts. They differ on the plan. Take STACK.md's: **no floor bump.** The `tool_result` route covers chain and parallel runs, which the lifecycle event does not. Take ARCHITECTURE.md's child lane: a background child loads this extension (D-PG3-04..06), so remapping `CHILD_EVENT_POLICY` gives real control there (start context before the first prompt, and a stop that continues through the existing `agent_before_settle` path, D-PG5-01). Take PITFALLS.md's rule: exactly one process owns each lane cell.
  - Foreground (single, chain, parallel): the parent dispatches. It observes only. It cannot inject start context or block the stop, because a foreground child loads no ambient extension. That is a named pi-subagents gap.
  - Background: the child dispatches. The parent dispatches nothing for it, and the parent's `async-*` events and its immediate "started" `tool_result` must not fire either event.
- **Phase must verify:** the lane table (foreground single, chain or parallel, background single, background parallel) with owner, fields, and what is missing in each cell; the published 0.90.0 and 0.89.2 tarballs, not release notes; the `details.results[]` shape at 0.89.2; `agent_type` for plugin agents (`<plugin>:<agent>`); a scenario with a real background child (`features/lib/real-subagent-child.ts`). If the maintainer still wants the lifecycle event, the floor bump touches `package.json`, `test/integration/optional-peer-suite-versions.json`, the D-CPR-01 row, docs, and the CHANGELOG.

### 4. Agent `memory`: blocked or translatable

- FEATURES.md: `user` and `project` map with an explicit `path`; `local` is a blocker (no scope). It read 0.88.0 only.
- STACK.md and ARCHITECTURE.md: `memory: { scope: "project" | "user", path }` exists in 0.89.2 and 0.90.0 (`src/agents/agent-memory.js:32-61`, `agents.js:2095`). It injects the first 200 lines of `MEMORY.md` into the child's system prompt.
- **Resolution: translatable for `user` and `project`.** The agents bridge writes `memory: { scope, path: <agent name> }` (nested YAML, so `frontmatter.ts` needs a nested writer). `local` is a named pi-subagents gap (missing scope). Two further differences need a recorded decision, and a Pi capability gap licenses them if confirmed: the directory layout differs from Claude's (`agent-memory/<path>/MEMORY.md` under pi-subagents' root, against `.claude/agent-memory/<name>/`), and Claude adds Read, Write, and Edit to the agent's tools when memory is on. A plugin agent's scoped name holds `:`, which is not valid in a folder name on Windows, so the `path` value needs a rule.
- **Phase must verify:** the real root directory and `path` validation in `agent-memory.js` at the floor; whether write tools must be added; Claude's folder name for a plugin agent (not verified); the `autoMemoryEnabled` switch.

### Smaller disagreements

- **`Task` as a hook matcher.** ARCHITECTURE.md maps `Task` to `subagent`. FEATURES.md found no document, changelog line, or readable code that says a hook matcher `Task` matches `Agent` (the docs name the alias for permission rules and agent definitions only). Resolution: ship `Agent`. Add `Task` only after a probe or binary evidence, or record the decision to accept it as an alias. The agents bridge already maps `Task` (`convert.ts:105-106`).
- **Is the read of a skill file a usable start signal (B5, and effects on the model path).** FEATURES.md calls the model path a Pi blocker (a missing skill-invocation event). ARCHITECTURE.md uses the existing `edge/skill-read.ts` hook on the `read` tool result. Both are true: the read signal exists and is imprecise (a model that reads `SKILL.md` for an audit would register hooks), and a precise event does not exist. Resolution: build on the typed path and `run_plugin_command` first. Treat the read signal as a maintainer decision in the B5 discuss step. If it is rejected, the gap is "a Pi event when the model loads a skill", with the upstream request drafted below.
- **The `model:` path.** ARCHITECTURE.md lists the model-reads path as an invocation start point for all effects. FEATURES.md read the skills doc: "When Claude runs the skill, the session keeps its model." Resolution: `model` switches on the typed path only. `effort` and `disallowed-tools` apply on both paths per the docs ("you or Claude invoke"). On the model path they start mid-run, so enforce `disallowed-tools` in `tool_call` and verify when `setActiveTools` takes effect (STACK.md read `agent-session.js:1199-1221`: the next turn).
- **Restore point.** FEATURES.md says restore on `agent_end`. ARCHITECTURE.md and PITFALLS.md say `agent_settled`, and PITFALLS.md shows `agent_end` fires on each continuation (D-PG5-02). Resolution: `agent_settled`, with an open frame written as a session entry so a `/reload` or a crash heals at the next `session_start`.
- **`PostModelSwitch` sources.** FEATURES.md maps Pi's `restore` source to upstream `resume`. STACK.md searched Pi 1.9.1's JS and found nothing that emits `restore`, so a resumed session fires no event. Treat `resume` as a named Pi gap unless the phase finds an emitter.
- **File name for the `http` request module.** ARCHITECTURE.md says `platform/http-hook-request.ts`, PITFALLS.md says `platform/hook-http.ts`. Pick one in the B1 discuss step. Only that file joins `fetch-chokepoint`'s `exclude`.
- **Number of env variables.** FEATURES.md lists `CLAUDE_EFFORT` as a third deliverable. The brief lists two. Verify whether `CLAUDE_EFFORT` already reaches hook commands (the stdin `effort` ships, D-PG6-10) before adding it.

## Stale backlog designs and upstream facts that changed

Both backlog designs below were written against older Claude Code. Treat their "recommended disposition" as a hypothesis.

- **HKMS-01 (`PostModelSwitch`, written against 2.1.251) is stale.** It says the event is observation-only, with output ignored apart from `systemMessage` and `terminalSequence`. In 2.1.346, plain stdout and `additionalContext` are delivered with the next request. A hook that has not finished within 5 seconds of the next prompt is attached to the request after that. Only the last target's output is delivered after several switches. The input has `source` values `auto` and `resume`, `requested_model` (or `null`), `context_tokens`, `prompt_cache_warm`, `cache_ttl`, `estimated_cache_write_usd`, and `pricing`. The matcher is the canonical name of the target model. HKMS-01's "empty closed set, match-all only" came from the older contract, and PITFALLS.md notes that Pi model ids carry provider prefixes, so the matcher disposition must be decided again from evidence. Delivery can reuse the buffered prompt-context path (`PendingPromptContext`).
- **SAEVT-01 (`SubagentStart` and `SubagentStop`) is stale.** It and the PRD's HOOK-07 plan `SubagentStop` as observation-only. In 2.1.346, a `decision: "block"`, `hookSpecificOutput.additionalContext`, or exit 2 keeps the subagent running. `SubagentStart` fires on spawn, on resume, and for each in-process teammate message, and its `additionalContext` goes in before the first prompt. `SubagentStop` input adds `agent_transcript_path`, `last_assistant_message`, `stop_hook_active`, `background_tasks`, and `session_crons`. A named matcher does not match an empty `agent_type`.
- **HOOKMERGE-01 still holds**, and a probe confirmed it. The `plugin.json` rule is per-event concatenation after `hooks/hooks.json`. The entry's event replaces that event. With no `plugin.json`, the entry is the whole manifest and `hooks/hooks.json` does not load at all when the entry declares hooks. A marketplace entry with `strict: false` and a component key in both places fails to load upstream. Three exact error texts are in FEATURES.md.
- **Skill-hook lifetime changed since 2.1.322.** The docs now say frontmatter hooks are removed at exit, `/clear`, or `/resume`, not kept for the session. `once` is honored only in skill frontmatter.
- **The skill `model` field** switches only when the user types the skill. The model path keeps the session model.
- **A5:** `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID` now have documented contracts (2.1.172 and 2.1.214). `CLAUDE_CODE_SESSION_ATTENDED` still has none.

**Upstream events outside the scope that the reports recorded:**

- `Interrupt` (since 2.1.335): matcher `user`, `session`, or `system`. Output is ignored apart from `terminalSequence`. Default timeout 30 s.
- `PreSkillShellCommand`: runs before a skill's injected shell command. Matcher `Bash` or `PowerShell`. It can block, and `if` is evaluated. Prompt and agent hooks do not run on it. PITFALLS.md says it probably bears on C3, so C3's research reads it first.
- Neither is in `docs/hooks-compatibility.md`. Under D-RG-01 each needs a row that ends in a decision ID or a named gap. Add the compatibility rows in phase 1. Whether to build them or file a backlog entry is the maintainer's decision at the requirements step.
- Also open under D-RG-01: `PreModelSwitch` (a Pi gap, see below) and the `Notification` types other than `idle_prompt` (`permission_prompt`, the `elicitation_*` set, the `quota_auto_resume_*` set, `plugin_notification` have no Pi source). Give each its own requirement row.

## Implications for Roadmap

Phases are numbered from 1 and carry no version. B rows (a decision in the discuss step) and C rows (research first) are separate phases with no dependency on each other. A declined B row leaves its entry out of `SUPPORTED_HANDLER_TYPES` or its refusal step unbuilt, and no other phase changes. A blocked C row ends in a report and a drafted upstream request.

### Phase 1: Hook handler-type foundation

**Rationale:** B1, B2, B3, and C1 all need it, and it removes duplication even if every B row is declined.
**Delivers:** a shared `hook-payload.ts` (one `TRANSLATORS`); an exported JSON-answer reader and a `{ok, reason}` reader in `wire-protocol.ts`; neutral `onFailure` facts; `SUPPORTED_HANDLER_TYPES` and a `HANDLER_TYPES_BY_EVENT` table with a completeness proof; per-type timeout defaults (command, http, mcp_tool 600 s; prompt 30 s; agent 60 s) and per-type dedupe keys; per-type required fields in the hook schema; the router, with the async check after the type check; the abort and timeout contract (one `AbortController` per run bound to `ctx.signal`, `unref()` on every timer); compatibility-page rows for `Interrupt`, `PreSkillShellCommand`, `PreModelSwitch`, and the other `Notification` types; the optional `pi-ai-chokepoint` rule.
**Addresses:** the enabling work for B1 to B3 and C1.
**Avoids:** pitfalls 3 and 11, and the technical-debt trap of per-type branches in the 1,709-line `dispatch.ts`.

### Phase 2: Hook sources (A2)

**Rationale:** No decision needed. It builds the value parser that B5 reuses, and until it lands, plugins that declare hooks in `plugin.json` install as partial and hide every later event.
**Delivers:** `domain/hooks-composition.ts`; `parseHooksValue`; one composed value for the five install-path readers; hydration from the staged copy; the symlink and containment walk over each referenced file; the three upstream error texts; a new decision ID that amends D-CF5-20 (D-CF5-27 stays); `info` wording.
**Addresses:** A2.
**Avoids:** pitfall 9 (order, double load, containment, reasons that disagree across `list`, `info`, install, update, autoupdate).

### Phase 3: Hook vocabulary (A3, A1, A5)

**Rationale:** Three small rows. `PostModelSwitch` is the cheapest event, so it sets the event-admission path that A4 and B6 copy.
**Delivers:** `PostModelSwitch` on `model_select` with `additionalContext` delivery, the 5-second rule, and last-target-only; the `Agent` matcher with a companion-tool name table gated by `pi.getAllTools()` and a `tool_input` codec (`agent` to `subagent_type`, `task` to `prompt`, `model`, and a launch-only classifier so an `action` call fires no hook); `CLAUDE_PID` and `CLAUDE_CODE_CHILD_SESSION` in `prepareHookEnv` only, never on `process.env`.
**Addresses:** A3, A1, A5.
**Avoids:** pitfalls 2, 4, and 13. Decide whether the extension's own `setModel` fires `PostModelSwitch` (open until B4).

### Phase 4: Subagent events (A4)

**Rationale:** Reuses the event-admission path. Builds `platform/subagent-bus.ts`, which the later fork and agent-hook phases share.
**Delivers:** the lane table; the parent lane (`tool_call` and `tool_result` on `subagent`, observation only); the child lane (remap `CHILD_EVENT_POLICY`, start context before the first prompt, stop continuation); scoped agent-type matching; no floor bump.
**Addresses:** A4.
**Avoids:** pitfall 10. Names two pi-subagents gaps (control of a foreground child, and lifecycle events for chain and parallel runs).

### Phase 5: Per-run effect seam with `effort` and `disallowed-tools` (A6)

**Rationale:** B4, B5, B7, and `context: fork` need the seam. This phase has no decision gate.
**Delivers:** lift `MODEL_MAP` and the effort map to `domain/`; `domain/run-effects.ts`; `orchestrators/run-effects.ts` with the frame stack, restore on `agent_settled`, and delta restore of tools; `tool_call` enforcement for `disallowed-tools`; the dropped-field warnings shrink (D-CF1-05 amended).
**Addresses:** A6 `effort`, A6 `disallowed-tools`.
**Avoids:** pitfall 5. Scenarios: Escape, `StopFailure`, `/reload` mid-run, crash then `--continue`, nested skill.

### Phase 6: `context: fork` (A6)

**Rationale:** It needs the seam from phase 5 and the delegation client. Build the client here, so B3 reuses it.
**Delivers:** the delegation client in `platform/subagent-bus.ts`; the fork flow (await a foreground delegation from the `input` handler, return the result as the transformed text); the built-in agent name mapping as a decision.
**Addresses:** A6 `context: fork`, `agent`, `background`.
**Avoids:** pitfall 7. Needs a spike first.

### Phase 7: Skill and command `model` (B4)

**Rationale:** A cost change with no prompt, so it is a decision. Uses the phase 5 seam and the phase 3 `model_select` decision.
**Delivers:** `pi.setModel` guarded against the auth throw; the fixed alias table, not fuzzy matching; typed path only; restore before effort.
**Addresses:** B4.

### Phase 8: Refusal of a typed `user-invocable: false` command (B7)

**Rationale:** Reopens D-CF3-02 and D-CF1-09. Small. Separate so that a "no" costs nothing.
**Delivers:** a `refuse` outcome before expansion; `run_plugin_command` keeps running the command.
**Addresses:** B7.

### Phase 9: `Notification` with `idle_prompt` (B6)

**Rationale:** Reuses the event path and the run-phase tracker. Independent.
**Delivers:** a timer on `agent_settled`, cancelled on `input`, `agent_start`, `session_shutdown`, and a generation change; suppressed while a background run is active; `unref()`.
**Addresses:** B6. The other types stay rows with a named gap (no Pi source).
**Avoids:** pitfall 11 (a print run that exits 60 s late).

### Phase 10: Skill frontmatter `hooks` (B5)

**Rationale:** Touches the most seams (A2 parser, phase 5 start points, a new session overlay in `HooksRuntime`). Last of the effect work.
**Delivers:** a skill-hook overlay keyed by session; lifetime (cleared on `/clear` and `/resume`, `/reload` rule from evidence); `once`; the 1,024-hook and 16,384-character limits; trust gate.
**Addresses:** B5.
**Avoids:** pitfall 12. The skill-read start signal is a decision.

### Phase 11: `http` hooks (B1)

**Rationale:** Decision-gated, depends only on phase 1.
**Delivers:** a new NFR-5 row; one new `platform/` fetch file as the only `fetch-chokepoint` exemption; allowlist home (candidate: layered `claude-plugins.json`); header and env rules; `onFailure`; `info` lists each host.
**Addresses:** B1.
**Avoids:** pitfall 1. Needs a wire measurement for redirects and an address-guard decision.

### Phase 12: `prompt` hooks (B2)

**Rationale:** Decision-gated, depends only on phase 1.
**Delivers:** `ctx.modelRegistry.complete()` runner; upstream's system prompt and `{ok, reason, impossible}` schema; `continueOnBlock`; 12-at-a-time cap; a model rule; a separate scripted model for cucumber.
**Addresses:** B2.
**Avoids:** pitfall 6 (cost, injection, stop loops).

### Phase 13: `agent` hooks (B3)

**Rationale:** Decision-gated. Depends on phase 1 and the phase 6 client.
**Delivers:** a runtime-registered read-only agent; structured delegation with a `{ok, reason}` schema; 60 s timeout; behavior without pi-subagents.
**Addresses:** B3. The 50-turn bound is a named gap.
**Avoids:** pitfall 7. Needs the `tool_call` emission spike.

### Phase 14: `mcp_tool` hooks (C1)

**Rationale:** Research first. Half blocked.
**Delivers:** a report. If the adapter is active, an executor over `pi-mcp-adapter:runtime-tool-call:v1` with a re-entrancy guard. Under Pi's built-in MCP, a named Pi gap and the drafted request.
**Addresses:** C1.
**Avoids:** pitfall 8. Run every scenario under both MCP profiles.

### Phase 15: Agent `maxTurns`, `isolation`, `memory` (C2)

**Rationale:** Research first. `memory` ships. The other two are pi-subagents gaps with drafted requests.
**Delivers:** the `memory` mapper and nested frontmatter writer; a warning for `local`; decisions on the `isolation` workaround (`tool_call` input rewrite) and on `maxTurns` mapped to `toolBudget`.
**Addresses:** C2.

### Phase 16: `PreToolUse` for a typed `!` line (C3)

**Rationale:** Research first. The upstream contract is unread.
**Delivers:** a probe or binary read of whether Claude Code runs hooks for `!`, including `PreSkillShellCommand`. If yes, one `user_bash` subscription. If no, a recorded decision that parity is "no hook".
**Addresses:** C3.

### Phase 17: Close the milestone

**Rationale:** Every admission change shares one upgrade decision.
**Delivers:** one decision on `STATE_SCHEMA_VERSION` (a bump forces `reset` for every user, GEN-03) against a documented `reinstall`; one combined docs re-verification (`docs/hooks-compatibility.md`, `docs/env-vars.md`, `docs/output-catalog.md`); a real-Pi check for the skill-override restore paths and for `http` hooks; the upstream requests filed; every requirement row in a final state.

### Phase Ordering Rationale

- Phases 1 and 2 come first. Both are enablers and neither needs a decision.
- Event admission goes A3, then A4 and B6, because each copies the same compile-forced tables.
- The effect seam (5) precedes `context: fork`, B4, B5, and B7. The delegation client (6) precedes B3. Phases 11 to 13 depend only on phase 1 (and 6 for B3), so their order among themselves is free.
- Phases 14 to 16 have no dependants. Start their research as parallel reports early, so a Pi or companion gap is filed as soon as it is found.
- Phase 17 is last because the admission changes in phases 2, 3, 4, and 9 to 13 each admit hooks that an earlier `--partial` install dropped, and one decision should cover all of them.

### Research Flags

Phases likely needing `/gsd-plan-phase --research-phase <N>`:

- **Phase 4:** lane table, published tarball read, `details.results[]` at 0.89.2.
- **Phase 6:** the `input` handler awaiting a delegation, result framing, the built-in agent names.
- **Phase 10:** `/reload` rule, trust, and the start signal.
- **Phase 11:** redirect, address guard, empty allowlist, proxy behavior, all measured on the wire.
- **Phase 12:** model rule, system prompt, and malformed-answer outcome from the binary.
- **Phase 13:** delegation from inside `tool_call`, recursion.
- **Phases 14, 15, 16:** research is the phase.

Phases with standard patterns (skip research-phase):

- **Phase 1:** a refactor with a known shape. **Phase 2:** the upstream contract is probed. **Phase 3:** well specified, though the `Task` alias and the `tool_input` field list need one probe. **Phases 5, 7, 8, 9:** the Pi APIs and upstream contracts are read.

### Pi and companion gaps with drafted upstream requests

Superseded for Pi by D-RG-02 (2026-12-14): the project works within Pi's feature set and drafts no request to Pi. Items 1, 2, and 7 stay only as a record of the missing Pi APIs. Items 3 to 6 name companion gaps and keep their requests.

Only these are blockers. Each names the missing API.

1. **Pi: a tool call from an event handler (closes the built-in half of C1).** Missing: `executeTool(name, args, { signal })` on `ExtensionAPI` or `ExtensionContext`. In Pi 1.9.1 and 1.10.0 it exists only on `ExtensionToolContext` (`types.d.ts:295-306`). Draft: "Extensions that run Claude Code `mcp_tool` hooks need to call an MCP tool from an event handler, not from a tool's `execute()`. Please expose `executeTool` on `ExtensionContext`, or add a built-in MCP call method, with the same validation, hooks, and permission checks, and a re-entrancy rule for a call made inside a `tool_call` handler."
2. **Pi: a cancellable event before a model switch (`PreModelSwitch`).** Missing: `model_before_select`, returning `{ cancel, reason }`, with the requested model, the current model, and the source. `model_select` fires after the change and its handler returns nothing. Draft follows the `session_before_*` pattern.
3. **pi-subagents: a per-agent turn limit (`maxTurns`, and the 50-turn bound of `agent` hooks).** Missing: a frontmatter field and a delegation request field that ends the child after n assistant turns and reports `turnBudgetExceeded`. Turn budgets were removed in 0.59.0 and `toolBudget` counts tool calls.
4. **pi-subagents: a worktree default on an agent (`isolation: worktree`).** Missing: an `AgentConfig` field such as `defaultWorktree`, beside `defaultContext`, `defaultAsync`, and `defaultTimeoutMs`. `worktree` is a launch parameter only.
5. **pi-subagents: a `local` memory scope**, and a layout that can match Claude's folders.
6. **pi-subagents: control of a foreground child.** Missing: a host veto on a child's stop and an injectable start context, or an option to load the extension into a foreground child. Related: lifecycle events for each child of a chain or parallel run, and a last assistant message and session path on terminal events.
7. **Pi: a skill-invocation event** (only if the maintainer rejects the `read` signal for B5 and the model path). Missing: an event when the model loads a skill, with the skill path and source.

These are decisions for the maintainer, not gaps: the second `fetch` site and the NFR-5 row (B1), the model a `prompt` hook uses (B2), the `tool_call` input rewrite for `isolation` and a `maxTurns` mapped to `toolBudget` (C2), the amendment of D-CF5-20, D-CF1-05, and D-CF3-02, and reading `allowedHttpHookUrls` from the extension's own config.

## Confidence Assessment

| Area         | Confidence  | Notes                                                                                                                                                                                                     |
| ------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack        | HIGH        | Every seam was read in Pi 1.9.1 and 1.10.0, pi-subagents 0.89.2 and 0.90.0, and pi-mcp-adapter 7.0.1 files, with file and line. Floors for pi-subagents were read in a sibling worktree's cache.          |
| Features     | MEDIUM      | Documents, changelog, and offline probes are strong. The 2.1.346 binary is Bun bytecode, so only strings are readable and no code path. Several rows are not verified (the `Task` matcher, `!` line hooks). |
| Architecture | MEDIUM-HIGH | Integration points were read in this tree. Companion contracts were read in 0.90.0 files, not run. The Claude Code docs read was the first 100,000 characters of the hooks page.                          |
| Pitfalls     | MEDIUM      | Repository-based pitfalls are HIGH. The upstream facts came through a summarizing fetch with some binary cross-checks.                                                                                    |

**Overall confidence:** MEDIUM. The build plan is safe. The upstream contracts need a pinned evidence file per phase.

### Gaps to Address

- **`Task` as a hook matcher, and the `Agent` `tool_input` field list.** Probe in a signed-in session, or find evidence in the binary. Ship `Agent` first.
- **Whether `!` lines fire tool hooks (C3).** Needs a signed-in interactive probe with a logging `PreToolUse` hook.
- **Whether a skill's own model switch fires `PostModelSwitch`**, and the `source` it carries. Decide once, in phase 3, then apply in phase 7.
- **The exact `idle_prompt` `message` and `title` strings**, and the `context_tokens`, `prompt_cache_warm`, `cache_ttl`, and `estimated_cache_write_usd` values Pi could compute. Omit a field Pi cannot compute and say so.
- **`http` details:** the address guard's ranges, redirect and DNS rules, empty-list semantics, non-interactive behavior, and the default timeout when an `http` hook sits on a 30 s event.
- **Whether a hook's `mcp_tool` call fires `PreToolUse` and `PostToolUse` for that call.**
- **When `setActiveTools` and `setThinkingLevel` take effect mid-run** (the model-path case), and whether a resumed session restores a skill's model through `model_change`.
- **Run-time per-event replace for a marketplace entry with `plugin.json` present.** `claude plugin details` counts events only, so the probe cannot show replace versus concatenate inside one event.
- **Floor copies in this worktree.** STACK.md read the pi-subagents and pi-mcp-adapter floors in a sibling worktree. Run `scripts/install-test-peers.mjs` here and re-read the files each phase relies on.
- **Claude's memory folder name for a plugin agent**, and the handling of `:` in a path.
- **The heal path for old `--partial` installs**, decided once in phase 17.

## Sources

### Primary (HIGH confidence)

- Pi 1.9.1 installed (`dist/core/extensions/types.d.ts`, `dist/core/model-registry.d.ts`, `dist/core/agent-session.js`, `dist/core/extensions/loader.js`, `docs/extensions.md`) and a diff against Pi 1.10.0: seams, event shapes, the pi-ai loader alias.
- `@earendil-works/pi-ai` 1.9.1 `dist/compat.d.ts`: compat is temporary and reads environment keys only.
- pi-subagents 0.89.2 and 0.90.0 (`src/api/delegation.d.ts`, `src/shared/types.d.ts`, `src/runs/foreground/subagent-executor.js`, `src/agents/agent-memory.js`, `docs/extension-api.md`, `CHANGELOG.md`): delegation API, lifecycle emit sites, memory, missing turn budget.
- pi-mcp-adapter 7.0.1 (`index.ts`, `docs/extension-api.md`): `runtime-tool-call:v1`.
- Claude Code documents fetched 2026-12-14 (hooks, plugins-reference, skills, sub-agents, settings-reference, env-vars, interactive-mode) and the 2.1.346 `CHANGELOG.md`.
- This repository's source, `rule-packs/architecture.json`, `.fallowrc.json`, and `.planning/PROJECT.md` decision rows.

### Secondary (MEDIUM confidence)

- Claude Code 2.1.346 binary strings: field names, error texts, the prompt-hook injection guard, `CLAUDE_PID` and `CLAUDE_CODE_CHILD_SESSION` text. No code paths (Bun bytecode).
- Offline probes of `claude plugin validate`, `install`, `details`, and `list`: hook source merge behavior and error texts. They do not show run-time hook firing.
- `.planning/RETROSPECTIVE.md` and the cucumber skill rules: process pitfalls.

### Tertiary (LOW confidence, needs validation)

- The hooks page of the Claude Code docs as read through a summarizing fetch in PITFALLS.md and ARCHITECTURE.md (the first 100,000 characters). Re-read verbatim with `.agents/skills/claude-code-compat-research` before a requirement rests on it.
- Claims about pi-code and other peers in `docs/competitive-analysis/`, not re-read in this pass.

---

_Research completed: 2026-12-14_
_Ready for roadmap: yes_
