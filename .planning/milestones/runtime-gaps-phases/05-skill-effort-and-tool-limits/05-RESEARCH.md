# Phase 5: Skill Effort and Tool Limits - Research

**Researched:** 2026-12-16
**Domain:** Per-run settings of a bridged skill or command (`effort`, `disallowed-tools`) on Pi 1.9.1 extension events
**Confidence:** HIGH for the Pi mechanics and the upstream texts (read or probed this session); MEDIUM for the plan shape; LOW where marked `[ASSUMED]`

Placeholders used for machine paths:

| Placeholder | Meaning |
|---|---|
| `<ROOT>` | the repository checkout |
| `<EXT>` | `<ROOT>/extensions/pi-claude-marketplace` (read from `git show HEAD:` at b40a5681) |
| `<PI>` | `<ROOT>/node_modules/@earendil-works/pi-coding-agent/dist` (Pi 1.9.1) |
| `<CORE>` | `<ROOT>/node_modules/@earendil-works/pi-agent-core/dist` |
| `<PIAI>` | `<ROOT>/node_modules/@earendil-works/pi-ai/dist` (1.9.1) |
| `<SUBAGENTS>` | `<ROOT>/node_modules/.cache/optional-peers/node_modules/pi-subagents` (0.89.2) |
| `<ADAPTER>` | `<ROOT>/node_modules/.cache/optional-peers/node_modules/pi-mcp-adapter` (7.0.1) |
| `<SCRATCH>` | the session scratch directory that holds the probe rig and its logs |

Evidence tags: `[VERIFIED: file:lines]` = read this session, value quoted beside it; `[PROBE rN]` = a sandboxed Claude Code 2.1.348 run of this session (table below); `[UPSTREAM-PROBE]` = proved in `05-UPSTREAM-PROBE.md` (Claude Code 2.1.347), not redone; `[CITED: url/doc]`; `[ASSUMED]`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

#### Upstream evidence

- `05-UPSTREAM-PROBE.md` holds 24 sandboxed runs of Claude Code 2.1.347 and two runs of Pi 1.9.1. One plan task copies it to `docs/research/claude-skill-run-settings.md`, with the version and the date.
- No scenario pins an item of its "Not verified" list.

#### How long a setting lasts (D-RG5-01; FMRUN-03)

- A setting starts with the run of a typed skill or command. For a skill or command that the model starts, it starts at the next model call.
- It ends when the run ends: finished, stopped with Escape, failed, or left by a session switch. `agent_settled` is that point. Retries, compaction, a Stop hook's block, and a queued message continue the run, so the settings stay, as in Claude Code.
- Two more points close a record that is still open: the start of the next run, because a failing `before_agent_start` gives no `agent_settled`, and `session_start`, after a crash.
- Nested skills follow Claude Code: the effort of the last skill wins, the tool limits add up, and all of it ends with the run. A skill has no end of its own inside a run, so nothing comes back in between. FMRUN-03 and the roadmap say "nested skills restore in order"; that text changes to this rule.

#### Effort (D-RG5-02; FMRUN-01)

- Values: `low`, `medium`, `high`, `xhigh`, and `max`, trimmed and in any letter case, and `med` for `medium`. Every other value leaves the session's level alone: a word, `off`, `minimal`, or an integer. Claude Code takes an integer and then sends no effort; Pi has no such level.
- The level goes to Pi through `setThinkingLevel`. Pi goes up to the nearest level when the model lacks one, and Claude Code goes down. The extension goes down first if it can read the levels of the model through `platform/pi-api.ts`.
- `${CLAUDE_EFFORT}` in the body shows the skill's own value when the frontmatter sets a valid one. Hooks read Pi's level, so they follow with no change.
- At the end of the run, the session's level comes back only if the current level is still the one that the extension set. A level that the user chose during the run stays. In Claude Code the user's choice starts with the next turn; in Pi it starts at the next model call.
- The session file keeps the level to restore, so that a resumed session after a crash does not keep the skill's level.

#### Tool limits (D-RG5-03; FMRUN-02)

- A limited tool is refused when the model calls it. The extension does not take it out of the active tools. Claude Code does the same for built-in tools. In Pi, `setActiveTools` also writes to the transcript, stays after a resume, misses the tools that Pi calls in code, and hides calls that go through pi-mcp-adapter's proxy.
- The roadmap note "tools are restored as a delta" falls away, because there is no tool state to restore.
- The refusal covers the model's own call, a call that another tool makes, and a call through pi-mcp-adapter's proxy tool.
- The model reads Claude Code's texts: `Permission to use <tool> has been denied.` for a built-in tool, with the command when the rule names one, and `Error: No such tool available: <name>` for an MCP tool.
- `PreToolUse` hooks run first on a refused built-in call, as in Claude Code, and the rule reads the input that they leave, so a hook cannot rewrite a call into a forbidden one. No `PreToolUse` hook runs for a refused MCP tool. No `PostToolUse` or `PostToolUseFailure` hook runs for a refused call.

#### Names in `disallowed-tools` (D-RG5-04; FMRUN-02)

- Forms: a string with spaces or commas, or a YAML list. Names are Claude Code's names and are case-sensitive. An unknown name does nothing.
- The existing tables give the Pi tool. MCP names are in Claude Code's form under both implementations, and `mcp__<server>` and `mcp__<server>__*` name a whole server.
- `Agent` and `Task` limit what D-RG4-02 counts as an `Agent` call: a single child, and each child of a workflow. The proof of the tool is D-RG4-01.
- `Bash(<rule>)` refuses only the commands that match. A rule that cannot be read refuses the tool, because a limit must not fail open.
- A limit wins over `allowed-tools`.

#### A skill that the model reads (D-RG5-05; FMRUN-01, FMRUN-02)

- Pi has no Skill tool. The model starts a skill when it reads the staged `SKILL.md`, the signal that D-CF1-03 uses already. Both settings start at that read result, where Claude Code starts them after the `Skill` result. A read for another reason starts them too.

#### Install (D-RG5-06; FMRUN-08 in part, amends D-CF1-05)

- `effort` and `disallowed-tools` leave the list of dropped fields.
- Install names an `effort` value that does not apply. Claude Code writes only a debug line for it. FMRUN-08 asks for a warning for each field that the extension does not honor, and install is this project's own surface.

#### Decisions with an ID

All six are settled autonomously and wait for the maintainer's review.

- **D-RG5-01:** A setting lasts to the end of the run. Nested skills: the last effort wins, and the limits add up.
- **D-RG5-02:** Claude Code's effort words apply. Any other value keeps the session's level. A level that the user sets during the run stays.
- **D-RG5-03:** A limited tool is refused at the call and stays in the tool list.
- **D-RG5-04:** Limits use Claude Code's names. A rule that cannot be read refuses the tool.
- **D-RG5-05:** A skill that the model reads starts both settings.
- **D-RG5-06:** Install stops naming the two fields as dropped, and names an effort value that does not apply.

### Claude's Discretion

CONTEXT.md has no "Claude's Discretion" section. Its "Questions for the research" (answered below) are the open design points: children lanes, `Agent(<name>)`, `Skill` and `Skill(<name>)`, rules of other tools, a message typed during a run, the order of `tool_call` handlers, and calls in code under the built-in MCP.

### Deferred Ideas (OUT OF SCOPE)

- Forked skills with these fields: Phase 6.
- The check of every field's warning: Phase 17 (FMRUN-08).

Also out of this phase (CONTEXT "Phase Boundary"): any change or request to Pi (D-RG-02); `context: fork` (Phase 6), `model` (Phase 7), `user-invocable: false` (Phase 8), `hooks` (Phase 10), whose install warnings stay; `allowed-tools`; `$CLAUDE_EFFORT` in Pi's own Bash tool (D-RG1-03); `CLAUDE_CODE_EFFORT_LEVEL` and `maxEffortLevel`.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FMRUN-01 | A typed skill or command whose frontmatter sets `effort` runs at that effort level, and the session returns to its own level when the run ends. The same holds when the model starts the command through the `run_plugin_command` tool. | Activation at the user message's `message_start` (Pattern 2), `setThinkingLevel` with a clamp-down (Pattern 3), close at `agent_settled` (Pattern 1); `run_plugin_command` and the staged `SKILL.md` read as model start points (Pattern 6); `${CLAUDE_EFFORT}` from the frontmatter (Code Example 3) |
| FMRUN-02 | While a skill or command whose frontmatter sets `disallowed-tools` runs, the model cannot call the named tools, under either MCP implementation. The tools are available again when the run ends. | Two `tool_call` handlers around the hooks bridge (Pattern 4), limit compile with Claude names (Pattern 5), MCP names through the domain helpers the hooks already use, proxy and nested calls |
| FMRUN-03 | A per-run setting is restored on every way a run can end (done, aborted, failed, compacted, or a session switch), nested skills restore in order, and a session that a user resumes after a crash does not keep a skill's setting. | Pattern 1 (close points), Pattern 7 (custom session entry and `session_start` heal). The text "nested skills restore in order" and "compacted" as an end change per D-RG5-01 (see Open Question 9) |
| FMRUN-08 (part) | Install no longer warns that a field is dropped when this milestone makes the extension honor it ... (amends D-CF1-05). | `UNHONORED_FIELDS` change and the new effort warning (Install section); the tests and scenarios that pin the old line |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- Upstream parity is the default. A divergence needs a recorded decision ID or a Pi capability gap. "Our way is simpler" does not qualify.
- No change or request to Pi (D-RG-02).
- TypeScript strict, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`; explicit return types on exports; no `!` and no `as` in `extensions/` where the style rules forbid them.
- Fallow boundary zones: `domain/` imports `shared/` only; `platform/` imports `shared/` only; `edge/` may import `orchestrators/`, `domain/`, `shared/`, `platform/`; `orchestrators/` may import every bridge zone; a bridge may not import a sibling bridge [VERIFIED: `.fallowrc.json` `boundaries.rules`, read this session: `"from": "edge", "allow": ["orchestrators", "domain", "shared", "platform"]`].
- Rule packs: only `platform/pi-api.ts` imports `@earendil-works/pi-coding-agent` (`pi-peer-chokepoint`); only `shared/notification-dispatch.ts` calls `ctx.ui.notify`; no `console.*` except the gated `shared/debug-log.ts`.
- NFR-2: no throw past a Pi event handler. NFR-1: atomic disk writes (this phase writes no file of its own; the session entry goes through `pi.appendEntry`).
- Complexity: ESLint `sonarjs/cognitive-complexity` 15 and fallow `maxCognitive` 15 / `maxCyclomatic` 20, both must pass.
- Every source has one paired test with 100% direct coverage; dependency injection over test-only seams.
- A user-visible change ships with a cucumber scenario under `features/` that fails without the change (both profiles run every feature: `adapter`, then `builtin`).
- Comments and test titles cite durable IDs (D-RG5-0N, FMRUN-0N), not phases or plans; no comments on trivial code.
- A decision that amends a PROJECT.md constraint adds its ID to the constraint; `## Threat Flags` in every plan SUMMARY.
- Gates run `npm run check`; the pre-commit hook runs `check:commit`.

## Summary

Pi 1.9.1 gives this extension every event the phase needs, with one ordering subtlety. A setting set inside the `message_start` handler of the run's user message applies to that same model request, because the agent loop reads the thinking level again in `prepareRequest`, after the message events [VERIFIED: `<CORE>/agent-loop.js:120-142`]. That one event covers an idle typed start and a message queued during a run (steer or follow-up), and it avoids a leak when Pi's model and auth check throws after the `input` event. The run closes at `agent_settled`, at the next run's `before_agent_start`, and at `session_start`; a `pi.appendEntry` custom entry carries the level to restore across a crash. `pi.setThinkingLevel` clamps up, so the extension clamps down first with a copy of pi-ai's supported-level rule over `ctx.model` [VERIFIED: `<PIAI>/models.js:716-747`].

Tool limits are a refusal in `tool_call`. Pi passes one event object through every handler and stops at the first block [UPSTREAM-PROBE runner.js:973-987], and the hooks bridge rewrites `event.input` in place, so a refusal handler registered after the bridge judges the hook-rewritten input; this matches Claude Code, which judged the rewritten command in probe r2 [PROBE r2plain, r2allow]. An MCP refusal must run before PreToolUse, so it needs a second handler registered before the bridge. A blocked call gets no `tool_result`, so no Post hook runs [VERIFIED: `<CORE>/agent-loop.js` prepareToolCall, read this session before the context summary]. Calls that codemode makes reach `tool_call` with `parentToolCallId` [VERIFIED: `<PI>/core/agent-session.js:459-487`, `<PI>/extensions/codemode/execute.js:496`]. A pi-mcp-adapter proxy call to a server tool runs a nested Pi call of the real tool only under the adapter's hand-off conditions: its deferred tool registry is live, the direct tool is registered (or can be, because the tool surface is not frozen) and active, and the adapter can check the arguments against the tool's schema itself [VERIFIED: `<ADAPTER>/index.ts:975-1018`, `<ADAPTER>/proxy-modes.ts:1786-1797`]. Otherwise the outer `mcp` call is the only call, so the outer call must always be judged. (Corrected after the code review; this note first said that no nested call runs.)

The children lanes cannot carry the settings in this phase: pi-subagents children do not inherit the parent's thinking level, the `subagent` call takes a thinking level only as a model-id suffix, and it has no per-call tool deny list [VERIFIED: `<SUBAGENTS>/src/extension/schemas.js:178,251`, `<SUBAGENTS>/docs/models.md:110`]. A limited model can therefore delegate around a limit through a child. That is a named gap, not a fix in this phase.

**Primary recommendation:** Build one run record owned by a new `orchestrators/run-settings/` module, registered from `index.ts` before and after `registerHooksBridge`. It opens at `message_start` (typed starts) or at the start tool's result (model starts) and closes at `agent_settled`, the next `before_agent_start`, or `session_start`. The tracer slice is a typed skill's `effort` end to end, with the scripted model logging the thinking level of each call.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Parse `effort` and `disallowed-tools` values | `domain/` (pure) | -- | Pure value rules shared by agents, skills, commands, and install warnings (D-RG5-02, D-RG5-04) |
| Compile a limit list into rules; judge a tool call | `orchestrators/run-settings/` | `domain/` helpers, `bridges/hooks/if-field` parsers | The Bash and PowerShell parsers and the Agent source proof live in `bridges-hooks`; `orchestrators` may import that zone, `edge` may not |
| Run record (open, nested update, close, heal) | `orchestrators/run-settings/` | `platform/pi-api.ts` (types, level rule) | One owner per extension load; it reads Pi only through ports passed in |
| Pi event wiring (`message_start`, `agent_settled`, `before_agent_start`, `session_start`, `model_select`, two `tool_call`) | `edge/run-settings.ts` + `index.ts` order | -- | `edge` registers handlers; `index.ts` decides the order around the hooks bridge |
| Typed start points report the frontmatter's settings | `orchestrators/command-invocation.ts`, `orchestrators/skill-invocation.ts` | `edge/command-invocation.ts`, `edge/skill-aliases.ts` | The orchestrators already parse the staged frontmatter |
| Model start points | `edge/command-tool.ts`, `edge/skill-read.ts` | orchestrators | They already see the `run_plugin_command` result and the `read` result |
| Supported thinking levels of `ctx.model` | `platform/pi-api.ts` | -- | The only module that names Pi's types; pi-ai is not a runtime dependency |
| Install warnings | `domain/invocation-frontmatter.ts` | `bridges/skills/stage.ts`, `bridges/commands/staged-command.ts` | Existing owner of `UNHONORED_FIELDS` |
| Per-call proof in tests | `features/lib/scripted-model/` | step definitions | The scripted model sees the provider options of each call |

## Probe Evidence (this session)

All runs used the sandbox rig of `05-UPSTREAM-PROBE.md` (`unshare -rnm`, a tmpfs home, `env -i`, a loopback Messages API stub) with the installed Claude Code, which is now 2.1.348 (`claude --version` printed `2.1.348 (Claude Code)`), not the 2.1.347 of the earlier probe. No request left the machine. Each row is one turn whose typed skill sets the named `disallowed-tools`.

| Run | `disallowed-tools` | Model call | Result text the model read (verbatim) | Hooks |
|---|---|---|---|---|
| r1 | `Agent(Explore)` | Agent, `subagent_type: Explore` | `Agent type 'Explore' has been denied by permission rule 'Agent(Explore)' from command.` (error) | PreToolUse Agent, then PostToolUseFailure |
| r1 | `Agent(Explore)` | Agent, general-purpose | child ran | SubagentStop, PostToolUse |
| r1 | `Skill` | Skill `probeplug:effhigh` | `Permission to use Skill has been denied.` (error); the next request kept `medium` | PreToolUse Skill, no Post |
| r1 | `Skill(probeplug:efflow)` | Skill `probeplug:efflow` | `Skill execution blocked by permission rules` (error) | PreToolUse Skill, no Post |
| r1 | `Skill(probeplug:efflow)` | Skill `probeplug:effhigh` | ran; the next request had effort `high` | PreToolUse, PostToolUse |
| r1 | `Read(//etc/**)` | Read `/etc/hostname` | `<tool_use_error>File is in a directory that is denied by your permission settings.</tool_use_error>` | none |
| r1 | `Read(./a.txt)` | Read `<project>/a.txt` | same text | none; `b.txt` ran |
| r1 | `WebFetch(domain:example.com)` | WebFetch `https://example.com/` | `WebFetch denied access to domain:example.com.` | PreToolUse, no Post |
| r1 | (next plain turn) | Read `/etc/hostname` | ran | the limits ended with the run |
| r2plain | `Bash(rm *), Write` | Bash `echo rewrite-me`, a PreToolUse hook rewrites it to `rm -f nofile` | `Permission to use Bash with command rm -f nofile has been denied.` | PreToolUse, no Post |
| r2plain | same | Bash `rm -f nofile2`, rewritten to `echo safe2` | `safe2` (ran) | PreToolUse, PostToolUse |
| r2allow | same, hook also returns `permissionDecision: "allow"` | same two calls | same two results | same |

The Claude Code documents agree: "Deny and ask rules ... are still evaluated regardless of what the hook returns", and permission rules are evaluated "against the input your hook returns" [CITED: code.claude.com/docs/en/hooks, downloaded copy lines 2133-2135]. `Agent(AgentName)` deny rules and `Skill(name)` / `Skill(name *)` rules are documented permission forms [CITED: code.claude.com/docs/en/permissions lines 639-643; code.claude.com/docs/en/skills lines 917-934].

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 (peer `>=1.9.1`) | Events, `setThinkingLevel`, `getThinkingLevel`, `appendEntry`, `ctx.model`, `ctx.sessionManager` | The host API; already the peer floor |
| `typebox` | existing | Validate the custom entry's `data` at heal time | Project's schema tool |
| `node:test`, `@cucumber/cucumber` 13.3.0 | existing | Unit pairs and behavioral scenarios | Project standard |

No new package. pi-ai's `getSupportedThinkingLevels` is not imported at runtime: `@earendil-works/pi-ai` is a devDependency only, and the extension declares no runtime dependency on it [VERIFIED: `package.json:19` lists `"@earendil-works/pi-ai": "1.9.1"` under devDependencies, read before the context summary]. Copy the 12-line rule into `platform/pi-api.ts` and pin it with an integration test against pi-ai's own function.

## Package Legitimacy Audit

None. This phase installs no external package.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
typed line ──> input (hooks UserPromptSubmit, then skill-aliases / command-invocation)
                  │  orchestrator parses staged frontmatter ──> {text, settings}
                  │  edge stores a PENDING start keyed by the transformed text
                  ▼
before_agent_start ──> run record: close a stale open record (no agent_settled came)
                  ▼
message_start(user, text matches PENDING) ──> OPEN or UPDATE the record
                  │   effort: clamp down over ctx.model, pi.setThinkingLevel(level)
                  │   limits: union into the record
                  │   pi.appendEntry("claude-run-settings", {...})   (session file)
                  ▼
model request (prepareRequest re-reads the level) ──> model
                  │
tool_call ──> [early refusal: MCP name or adapter proxy call]  ── block ──> error result, no hooks
          ──> [hooks bridge PreToolUse: may block, may rewrite event.input in place]
          ──> [late refusal: built-in name, Bash/PowerShell rule, Agent call] ── block ──> error result
          ──> tool runs ──> tool_result (PostToolUse; skill-read fill; read of staged SKILL.md
                                         ──> OPEN/UPDATE, like message_start)
run_plugin_command execute ──> OPEN/UPDATE (applies from the next model call)
model_select during the run ──> record takes Pi's post-switch level as its own
                  ▼
agent_settled ──> CLOSE: restore the session level only if pi.getThinkingLevel() is the one we set;
                  drop limits; appendEntry(close); drop PENDING starts
session_start (any reason) ──> scan branch for an unclosed entry ──> heal as CLOSE
```

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/
├── domain/
│   ├── effort.ts                 # CLAUDE_EFFORTS, claudeEffort, hookEffortLevel (moved), parseSkillEffort (new)
│   └── tool-list.ts              # splitToolList + topLevelParts + toolNameOf (lifted from bridges/agents/convert.ts)
├── orchestrators/run-settings/
│   ├── run-record.ts             # open / update / close / heal; ports for Pi reads and writes
│   ├── tool-limits.ts            # compile a limit list; judge one call; refusal texts
│   └── thinking-level.ts         # clamp-down over the supported levels
├── edge/run-settings.ts          # pi.on wiring; returns the early and late tool_call handlers
└── platform/pi-api.ts            # + supportedThinkingLevels(model) (copy of pi-ai's rule)
```

`domain/effort.ts` may instead stay inside `domain/argument-substitution.ts` if moving `claudeEffort` and `hookEffortLevel` churns too many imports; the new function is what matters.

### Pattern 1: One run record, three close points

**What:** A single in-memory record per extension load: `{ sessionLevel, setLevel | undefined, limits }`. Open on the first start of a run; a later start in the same run updates `setLevel` (last effort wins) and unions the limits (D-RG5-01). Close at `agent_settled`; also close a record still open at `before_agent_start` (a run whose `_prepareRun` threw gave no `agent_settled` [UPSTREAM-PROBE]) and at `session_start` (crash, resume, fork, reload).

**Close rule (D-RG5-02):** restore `sessionLevel` only when `pi.getThinkingLevel() === setLevel`. Never call `setThinkingLevel` when the record set no level.

**Why `agent_settled`:** Pi emits it once per run after retries, compaction, a Stop hook's continue, and queued messages; on Escape and on a session switch (abort, wait for settle, then `session_shutdown`) [UPSTREAM-PROBE]. `agent_end` fires per continuation.

**Ownership:** `/reload` builds a new extension load, and with it a new record; Pi refuses `/reload` while streaming [UPSTREAM-PROBE], so no run is open across a reload. The session file entry (Pattern 7) is the only state that outlives a load. The hooks runtime is also one per bridge load, created by the same factory run, so the two have the same lifetime [VERIFIED: `<EXT>/index.ts` registers the hooks bridge from `claudeMarketplaceExtension` at line 216, read this session].

### Pattern 2: Typed start activates at the user message's `message_start`

**What:** The typed start handlers already return a transformed text. Extend their outcomes with the parsed settings, and have the edge handler store a pending start `{text, settings}` keyed by the exact text it returns (after `finishedTransform`). A `message_start` handler for `role === "user"` whose first text part equals a pending text (or starts with it, because Pi appends image hints to queued text) opens or updates the record and removes that pending start.

**Why there, and not at `input` or `before_agent_start`:**
- `input` runs before Pi's model and auth check, which can throw with no run and no `agent_settled`; a setting applied at `input` would leak [UPSTREAM-PROBE agent-session.js `prompt()`].
- A message typed during a run is queued (`steer` / `followUp`) and gets no `before_agent_start`. Pi itself matches a queued text at the user `message_start` [VERIFIED: `<PI>/core/agent-session.js:803-818`: `const messageText = contentText(event.message.content, "");` then `this._steeringMessages.indexOf(messageText)`].
- The agent loop emits the steering messages' `message_start` and `message_end` before `prepareRequest`, and `prepareRequest` takes the session's current level [VERIFIED: `<CORE>/agent-loop.js:120-142`: `await emit({ type: "message_start", message });` ... `const requestUpdate = await config.prepareRequest?.({ ... thinkingLevel: config.reasoning ?? "off", }, signal);` then `reasoning: requestUpdate.thinkingLevel === undefined ? config.reasoning : ...`]. So the level set in the handler reaches the same call.

**Fail closed:** if a run starts (`before_agent_start` for a user trigger) while a pending start exists whose text no message matched, open the record from it anyway and write one `hookDebugLog` line. Another extension's later `input` transform is the only known cause. Drop every pending start at `agent_settled` (Pi puts aborted queued messages back in the editor) and at `session_start`.

### Pattern 3: Effort level with a clamp-down

**What:** `parseSkillEffort(raw)` returns one of `low | medium | high | xhigh | max` or `undefined` (D-RG5-02). Then: compute the supported levels of `ctx.model`; choose the highest supported level at or below the requested one; if none, pass the requested level and let Pi clamp up. Call `pi.setThinkingLevel(level)` and store `setLevel = pi.getThinkingLevel()` (Pi's effective level).

**Pi facts:** `setThinkingLevel` clamps through `getAvailableThinkingLevels()`, appends a `thinking_level_change` entry only when the level changes, and fires `thinking_level_select` with `void` (not awaited, no source field) [VERIFIED: `<PI>/core/agent-session.js:2261-2280`: `const effectiveLevel = availableLevels.includes(level) ? level : this._clampThinkingLevel(level, availableLevels);` ... `void this._extensionRunner.emit({ type: "thinking_level_select", level: effectiveLevel, previousLevel, });`]. Pi's supported-level rule [VERIFIED: `<PIAI>/models.js:716-728`: `const EXTENDED_THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];` ... `if (!model.reasoning) return ["off"];` ... `if (mapped === null) return false; if (level === "xhigh" || level === "max") return mapped !== undefined;`]. `ctx.model` is `Model<any> | undefined` with `reasoning` and `thinkingLevelMap` [UPSTREAM-PROBE types.d.ts:253; pi-ai types.d.ts:704].

**Model switch during the run:** Pi sets the new model's level (explicit, per-model setting, settings default, or current) through `setThinkingLevel`, then awaits `model_select` [UPSTREAM-PROBE agent-session.js 2205-2251]. A `model_select` handler with an open record sets `setLevel = pi.getThinkingLevel()`, so the end of the run restores the session level (clamped by Pi to the new model). Without it, a clamped skill level differs from `setLevel` and stays after the run. See Open Question 4.

### Pattern 4: Two `tool_call` handlers around the hooks bridge

**What:** Pi calls the `tool_call` handlers of one extension in registration order with one event object and returns the first `block` [UPSTREAM-PROBE runner.js:973-987]. The hooks bridge registers its PreToolUse handler inside `registerHooksBridge` [VERIFIED: `<EXT>/bridges/hooks/event-router.ts:1977-1993`, `pi.on("tool_call", bindWithMode((generation) => { const handler = compositeHandlerFor(runtime, "PreToolUse", ...` ], and it replaces `event.input` in place when a hook rewrites it (`replaceToolCallInput`) [UPSTREAM-PROBE].

- **Early handler** (registered in `index.ts` before `await hooksHydration.registerHooksBridge(...)`): refuses a call whose Claude-form MCP name a limit covers, and a pi-mcp-adapter proxy call whose target it covers. No PreToolUse runs (D-RG5-03).
- **Late handler** (registered after the bridge): refuses built-in tools by their Claude name, `Bash(<rule>)` / `PowerShell(<rule>)` matches on the possibly rewritten `event.input`, and Agent calls. A hook block ends the chain first; a hook `allow` is not a block, so the refusal still runs, as upstream [PROBE r2allow].

**Keep the refusal out of the bridge's handler:** the bridge's handler returns early on a stale generation, on an empty routing bucket, and in a mode where `requireNotificationMode` throws [VERIFIED: `<EXT>/bridges/hooks/event-router.ts:1753-1772`: `requireNotificationMode(ctx.mode);` ... `hookDebugLog(\`hook callback skipped: ...\`); return undefined;`]. A limit must not fail open in any of those cases.

**A blocked call:** the agent loop turns the block into an immediate error result with the block's `reason` (default `Tool execution was blocked`) and never calls `afterToolCall`, so no `tool_result` and no PostToolUse or PostToolUseFailure [VERIFIED: `<CORE>/agent-loop.js` prepareToolCall 478-532, read before the context summary]. `_beforeToolCall` rethrows a handler's throw, which also blocks the call, with the wrong text [VERIFIED: `<PI>/core/agent-session.js:398-418`]. Each refusal handler catches its own errors and refuses with the plain text when a limit is open (fail closed).

**Nested calls:** a call through `ctx.executeTool` runs `_beforeToolCall(context, parentId)`, so `tool_call` fires with `parentToolCallId` [VERIFIED: `<PI>/core/agent-session.js:459-487`: `beforeToolCall: (context) => this._beforeToolCall(context, parentId),`]. Pi's codemode calls tools that way [VERIFIED: `<PI>/extensions/codemode/execute.js:496`: `const outcome = await ctx.executeTool(tool.name, args, { signal: callSignal });`]. Tools of `codemode` or `deferred` exposure are callable without being active [VERIFIED: `<PI>/core/agent-session.js:1247-1254`]. So the same handlers judge codemode calls under Pi's built-in MCP.

**Parallel calls:** the loop prepares each call of one assistant message in turn (each fires `tool_call`) before it runs them [VERIFIED: `<CORE>/agent-loop.js:415-442`]. A sibling call in the same message as a `SKILL.md` read is judged before the read's result opens the record. Upstream behavior here is not verified; accept it.

### Pattern 5: Compile and judge a limit list

**Input forms:** a string split as Claude Code splits tool lists (commas, whitespace outside parentheses, brackets unwrapped), or a YAML list (Pi's `parseFrontmatter` returns an array for skills; the commands bridge writes each key as a JSON line, so an array survives) [VERIFIED: `<EXT>/bridges/agents/convert.ts:233-249` `function splitToolList(value: string | undefined): string[]`; topLevelParts at 252-272; `toolNameOf` at 281-284]. Lift these three functions to `domain/tool-list.ts`; `listedToolNames` and the agents bridge keep using them.

**Rules per entry (case-sensitive Claude names, D-RG5-04):**

| Entry | Rule | Calls it refuses |
|---|---|---|
| `Bash`, `PowerShell`, `Read`, `Edit`, `Write`, `Grep`, `Glob`, `LS` | whole tool | Pi name from `CLAUDE_TO_PI_TOOL_NAMES` [VERIFIED: `<EXT>/domain/components/hook-tool-names.ts:95-105`: `Bash: "bash", PowerShell: "powershell", Read: "read", Edit: "edit", Write: "write", Grep: "grep", Glob: "find", LS: "ls",`] |
| `Bash(<rule>)`, `PowerShell(<rule>)` | command rule | a call whose command matches, judged with `parseBashSubcommands` / `bashSubcommandFires` and the PowerShell pair from `bridges/hooks/if-field/` |
| `Read(<path>)`, `Edit(<path>)`, `Write(<path>)` | path rule | see Open Question 2 (judge with `compilePathGlob` and `IF_PREFIX_TARGETS`, or refuse the whole tool) |
| `Agent`, `Task`, `Agent(*)`, `Task(*)` | every Agent call | a `subagent` call that starts one child, or a `subagent_launch` call, proved by source (D-RG4-01/02) through `createHookToolView(pi).agentTool` |
| `Agent(<type>)`, `Task(<type>)` | one agent type | see Open Question 3 |
| `mcp__<server>__<tool>` | one MCP tool | `toolLiteralNames(literal, identity)` |
| `mcp__<server>`, `mcp__<server>__*` | whole server | `serverPrefixNames(\`mcp__${server}__\`, identity)` |
| `Skill`, `Skill(<name>)` | see Open Question 1 | |
| `<KnownPiTool>(<anything else>)` (`Grep(...)`, `Glob(...)`, a malformed `Bash(`) | unreadable | the whole tool (D-RG5-04 fail closed) |
| unknown name (`WebFetch`, `WebSearch`, `NotebookEdit`, `webfetch`, ...) | none | nothing |

The MCP helpers are already pure domain code: `toolLiteralNames` and `serverPrefixNames` in `domain/components/hooks/builtin-mcp-tool-names.ts` [VERIFIED: lines 125-159: `export function toolLiteralNames(literal: string, tool: McpToolIdentity): boolean {` and `export function serverPrefixNames(prefix: string, tool: McpToolIdentity): boolean {`]. The identity comes from `HookToolView.identify(piName)` (built-in server alias from Pi's tool list) and `recoverAdapterToolName(identity, () => limitLiterals)` for an adapter cut name, with the limit's own MCP literals as candidates [VERIFIED: `<EXT>/bridges/hooks/mcp-tool-view.ts:171-185`; `<EXT>/domain/components/hooks/builtin-mcp-tool-names.ts:71-89`]. Under pi-mcp-adapter a plugin server's direct tools are already in Claude form, because the server key ends in `_` [VERIFIED: `<EXT>/domain/name.ts:696-698`: `return \`${claudeMcpServerName(plugin, server)}_\`;`, with `joinedAdapterToolName` giving `mcp__${serverKey}_${tool}` at `<EXT>/domain/mcp-implementation.ts:83-91`].

**Adapter proxy calls:** the shape is `mcp` or `mcp__<server>` with a string `input.tool` and no `action`, and it counts only while pi-mcp-adapter is the active implementation [VERIFIED: `<EXT>/bridges/hooks/dispatch.ts:975-991`, `isMcpProxyCall`; `proxyRuleApplies()` at `<EXT>/bridges/hooks/mcp-tool-view.ts:149-170`]. The adapter hands a server-tool call to `ctx.executeTool` as a nested call, which fires a nested `tool_call`, only under its hand-off conditions: the deferred tool registry is live, the direct tool is registered (or can be, because the tool surface is not frozen) and active, and the adapter can check the arguments against the tool's schema itself [VERIFIED: `<ADAPTER>/index.ts:975-1018`, `<ADAPTER>/proxy-modes.ts:1786-1797`]. Otherwise the tool runs inside the proxy, and only the outer call is judged. (Corrected after the code review; this note first said that a server tool always runs inside the proxy.) The early handler must resolve `input.tool` (and `input.server` when present) to the Claude-form name and judge it; while an MCP limit is open, a proxy call it cannot resolve is refused. `isMcpProxyCall` is private to `dispatch.ts` today: export it, or move it beside `looksLikeCutAdapterToolName` in `domain/`.

**Refusal texts** (the model reads them; `reason` becomes the error result's text):

| Case | Text | Source |
|---|---|---|
| built-in, whole tool | `Permission to use <ClaudeName> has been denied.` | [UPSTREAM-PROBE], c6 row `Permission to use Read has been denied.` |
| built-in, command rule matched | `Permission to use Bash with command <input.command> has been denied.` | [PROBE r2plain] |
| PowerShell, command rule matched | `Permission to use PowerShell with command <input.command> has been denied.` | [ASSUMED] by analogy |
| MCP tool | `Error: No such tool available: <name>` | [UPSTREAM-PROBE]; upstream wraps it in `<tool_use_error>` tags, which is Claude Code's error transport |
| Agent (bare) | `Permission to use Agent has been denied.` | [UPSTREAM-PROBE] c6 |

### Pattern 6: Model start points

- **`run_plugin_command`:** the tool's `execute` already gets the expanded command from `expandStagedCommand(request, "run_plugin_command")`. Extend the `send` outcome with the settings, and open or update the record from `execute` when the result is not an error. The level applies from the next model call; the record is already open, so no `message_start` is involved [UPSTREAM-PROBE edge/command-tool.ts].
- **Read of a staged `SKILL.md`:** `edge/skill-read.ts` sees every `read` result. Add a separate step that, for any non-error `read` of a path that `readSkill` resolves to a bridged skill (trusted scope), reads that file's frontmatter and opens or updates the record. It must not depend on `fillSkillRead`, which returns `undefined` for a partial read or a PostToolUse rewrite [VERIFIED: `<EXT>/orchestrators/skill-invocation.ts:389-406`: `if (!(await readToolReturns(call, content, request.text))) { return undefined; }`]. D-RG5-05 says a read for another reason starts the settings too.
- **`${CLAUDE_EFFORT}`:** both `commandVariables` and `invocationVariables` already receive the parsed frontmatter [VERIFIED: `<EXT>/orchestrators/command-invocation.ts:172-178` and `<EXT>/orchestrators/skill-invocation.ts:160-168`: `CLAUDE_EFFORT: claudeEffort(request.thinkingLevel),`]. Use `parseSkillEffort(frontmatter.effort) ?? claudeEffort(request.thinkingLevel)`. The read fill goes through `invocationVariables`, so it follows too.
- **The user's own Pi skill:** `edge/skill-aliases.ts` returns `continue` for a skill this extension did not bridge, and `/skill:<name>` of a bridged skill goes through `invokeBridgedSkill` [VERIFIED: `<EXT>/edge/skill-aliases.ts:229-247`]. Touch nothing on the not-bridged path. The read step resolves only staged plugin skill paths, so a read of the user's own `SKILL.md` opens nothing.

### Pattern 7: The level to restore lives in the session file

**What:** `pi.appendEntry(customType, data)` writes `{type: "custom", customType, data, id, parentId, timestamp}` to the session file; it is "for state persistence (not sent to LLM)" [UPSTREAM-PROBE types.d.ts:1326, session-manager.js:942-953]. Pi's context builder skips plain custom entries [VERIFIED: `<PI>/core/session-manager.js:162-164`: "Plain custom entries are display/state entries and do not participate in context."]. The TUI shows one only when an entry renderer is registered; JSON print mode writes every session event, including `entry_appended`, to stdout [UPSTREAM-PROBE interactive-mode 3324-3340, print-mode.js:62-66].

**Shape:** one `customType` (for example `claude-run-settings`) with `data` of `{ state: "open", restore: <level>, set: <level> }` on open, the same with a new `set` on a nested update, and `{ state: "closed" }` on close. Write the open entry before calling `setThinkingLevel`, so a crash between the two leaves an entry that heals to a no-op.

**Heal:** at `session_start` (every reason: `startup` also covers `pi -p --continue` [UPSTREAM-PROBE]), walk `ctx.sessionManager.getBranch()` from the leaf back to the last entry of this type. If it is an open entry and `pi.getThinkingLevel()` equals its `set`, call `setThinkingLevel(restore)`; then append a closed entry. A resume restores the last `thinking_level_change` of the branch [VERIFIED: `<PI>/core/session-manager.js:146-161` `getSessionContextSettings`; `<PI>/core/sdk.js:121-127`: `thinkingLevel = hasThinkingEntry ? existingSession.thinkingLevel : ...`], which is the skill's level after a crash, so the comparison holds. Validate `data` with typebox; an entry that does not parse heals nothing. Limits are not stored: after a crash the run is over, so none apply.

**Tree navigation and fork:** Pi refuses `navigateTree` while streaming and does not change the thinking level when it moves the leaf [VERIFIED: `<PI>/core/agent-session.js:3417-3423` and 3520-3556: only `_refreshFinalizedContext()` and `_restoreToolsFromTranscript()` run]. A later resume or fork whose branch ends inside an old run finds an open entry with no close and heals it. Register the heal before the hooks bridge so the `SessionStart` hooks read the healed level.

### Anti-Patterns to Avoid

- **Applying the level in `input`:** leaks when Pi's model or auth check throws after the input handlers (Pattern 2).
- **`setActiveTools` for limits:** rejected by D-RG5-03 (transcript write, resume, codemode, proxy).
- **Putting the refusal inside `compositeHandlerFor`:** its early returns would let a limited call through (Pattern 4).
- **Restoring at `agent_end`:** fires per continuation (D-RG5-01).
- **A second effort table:** `claudeEffort`, `hookEffortLevel`, and the new parser must share one `CLAUDE_EFFORTS` list.
- **Judging the proxy call by the hooks' skip rule:** the hooks skip a proxy call because a nested call fires; for a server tool it does not, so the refusal must judge the outer call.
- **Throwing from a `tool_call` handler:** Pi blocks with `Extension failed, blocking execution` or the error's own text, not the upstream text.
- **Using `thinking_level_select` to tell the user's change from ours:** it has no source and is not awaited (Pattern 3); compare levels at close instead.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Split a tool list | a new splitter | `splitToolList` lifted to `domain/tool-list.ts` | Claude Code's split rules (parentheses, brackets, quotes) are already pinned by tests |
| Match a Bash or PowerShell rule | a new glob | `parseBashSubcommands`, `bashSubcommandFires`, `compileBashGlob`, and the PowerShell trio in `bridges/hooks/if-field/` | Upstream's subcommand and interpolation rules |
| Name an MCP tool in Claude form | string surgery | `HookToolView.identify`, `recoverAdapterToolName`, `toolLiteralNames`, `serverPrefixNames`, `claudeFormToolName` | Folded `-`, hashed long names, adapter cuts |
| Prove an Agent call | name checks | `isAgentSubagentCall` + `HookToolView.agentTool` (D-RG4-01/02) | A foreign `subagent` tool must not count |
| Read a staged skill | path joins | `readSkill` / `findBridgedSkill` in `orchestrators/skill-invocation.ts` | Trust and scope rules |
| Persist the restore level | a state file | `pi.appendEntry` + `ctx.sessionManager.getBranch()` | Follows resume, fork, and tree branches; no NFR-1 write of our own |

**Key insight:** every hard piece already exists for the hooks; the phase is mostly wiring plus one record.

## Runtime State Inventory

Not a rename or migration phase. Two runtime artifacts are new:

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | New custom session entries (`claude-run-settings`) in Pi session files | Code only; heal reads them at `session_start` |
| Live service config | None -- verified: the phase touches no service | none |
| OS-registered state | None -- verified | none |
| Secrets/env vars | None; `CLAUDE_EFFORT` in hooks follows Pi's level (D-RG1-03) | none |
| Build artifacts | None | none |

## Common Pitfalls

### Pitfall 1: The level leaks after a model switch
**What goes wrong:** Pi clamps the skill's level for the new model; at close the current level differs from `setLevel`, so the session level does not come back.
**How to avoid:** the `model_select` handler updates `setLevel` while a record is open (Pattern 3).
**Warning signs:** a scenario that switches the model mid-run ends with the skill's level.

### Pitfall 2: A refused MCP call still runs PreToolUse hooks
**Why it happens:** the refusal handler sits after the bridge.
**How to avoid:** the early handler is registered before `registerHooksBridge` in `index.ts`; a scenario with a PreToolUse hook on the MCP tool shows no hook run.

### Pitfall 3: A hook rewrite or a hook `allow` escapes the limit
**How to avoid:** the late handler reads `event.input` after the bridge (same object). Scenario: a PreToolUse hook rewrites `echo` into the limited command (copy of r2plain).

### Pitfall 4: Fail-open paths
Stale generation, empty hook bucket, notification mode, a throw in the judge, an unresolved proxy target, an unparseable rule, a text that no `message_start` matched. Each must refuse (or open the record) rather than pass.

### Pitfall 5: The user's level is overwritten
A user who sets a level during the run keeps it, unless it equals the skill's (then the close cannot tell them apart and restores the session level). Accept and document.

### Pitfall 6: The custom entry shows up
JSON mode prints `entry_appended` for each entry. Keep `data` small and free of paths.

### Pitfall 7: Old warnings pinned in many places
The `[<source>] dropped fields: ...` line with `effort` or `disallowed-tools` is pinned in `features/skill/frontmatter.feature:29,57`, `features/slash-command/frontmatter.feature:26,57`, `test/domain/invocation-frontmatter.test.ts:30-37`, `test/bridges/commands/stage.test.ts:875`, `test/bridges/commands/staged-command.test.ts:386,702,722`, `test/bridges/skills/stage.test.ts:1465`, and in `docs/skills-commands-compatibility.md:92` and `docs/research/parity-gaps/skills-commands.md:161` [VERIFIED: `git grep` at HEAD this session]. The CHANGELOG entries are history and stay.

### Pitfall 8: Concurrent harness calls
The scripted model takes its step by the line count of its log; parallel tool calls are fine, but a child Pi and the parent must not call the model at once.

## Code Examples

### 1. Effort parse (domain)

```typescript
// Source: D-RG5-02; normalization as in <EXT>/bridges/agents/convert.ts:703-722 (mapEffort)
export function parseSkillEffort(raw: unknown): ClaudeEffort | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }

  const lower = raw.trim().toLowerCase();
  const level = lower === "med" ? "medium" : lower;
  return CLAUDE_EFFORTS.find((effort) => effort === level);
}
```

`CLAUDE_EFFORTS` [VERIFIED: `<EXT>/domain/argument-substitution.ts:51`: `const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;`]. A YAML integer arrives as a number and returns `undefined`, as D-RG5-02 asks. `mapEffort` in the agents bridge keeps its own allow list (`THINKING_VALUES`, which also holds `off` and `minimal` for pi-subagents) [VERIFIED: `<EXT>/bridges/agents/convert.ts:166-174`] and reuses only the trim, lower-case, and `med` step.

### 2. Clamp down (platform)

```typescript
// Source: copy of <PIAI>/models.js:716-728; pin with an integration test against pi-ai.
const LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;

export function supportedThinkingLevels(model: Model<Api> | undefined): readonly string[] {
  if (model?.reasoning !== true) {
    return ["off"];
  }

  return LEVELS.filter((level) => {
    const mapped = model.thinkingLevelMap?.[level];
    if (mapped === null) {
      return false;
    }

    return level === "xhigh" || level === "max" ? mapped !== undefined : true;
  });
}
```

The level to request is the highest supported entry of `LEVELS` at or below the skill's; with none, request the skill's and let Pi clamp up.

### 3. `${CLAUDE_EFFORT}` from the frontmatter

```typescript
// Source: <EXT>/orchestrators/skill-invocation.ts:160-168, D-RG5-02
CLAUDE_EFFORT: parseSkillEffort(frontmatter.effort) ?? claudeEffort(request.thinkingLevel),
```

### 4. Harness: log the level of each model call

The scripted model's player gets the provider options as its second argument [VERIFIED: `<PIAI>/providers/faux.d.ts:38`: `export type FauxResponseFactory = (context: TranscriptContext, options: SimpleStreamOptions | undefined, state: FauxProviderState, model: Model<string>) => ...`], and `SimpleStreamOptions` has `reasoning?: ThinkingLevel` [VERIFIED: `<PIAI>/types.d.ts:256`]. The loop passes `undefined` for `off` [VERIFIED: `<CORE>/agent-loop.js:105-109`]. Today `playNextStep(messages)` logs `index`, `overflow`, `systemPrompt`, `tools`, and `messages` only [VERIFIED: `git show HEAD:features/lib/scripted-model/extension.ts`, `playNextStep`]. Add `thinkingLevel: options?.reasoning ?? "off"` to the record and to `CALL_SCHEMA` in `script.ts`. The reasoning-model file makes the faux models reason; they have no `thinkingLevelMap`, so `xhigh` and `max` are unsupported and clamp down to `high`, which gives a clamp scenario for free.

## Answers to the Brief's Questions

### Q1. CONTEXT's seven questions

1. **Children.** No lane carries the settings now. pi-subagents children take their thinking level "independent of the parent session's default" [VERIFIED: `<SUBAGENTS>/docs/models.md:110`]. The `subagent` call has no thinking parameter for a dispatch (`thinking` is "watchdog.configure only ... Dispatch ignores this; use model suffix.") [VERIFIED: `<SUBAGENTS>/src/extension/schemas.js:178`], and the `model` parameter takes a `:<level>` suffix only on a model id [VERIFIED: `schemas.js:251`]. The call schema has no tool list; `excludeTools` comes from agent config [VERIFIED: `<SUBAGENTS>/src/runs/shared/child-tool-plan.js:213`]. Rewriting the model the child runs on to add a suffix would change a choice that is not ours. Inside a background child, this extension knows the launching session (`PI_SUBAGENT_PARENT_SESSION`) and could read the parent's open entry, but that means reading the parent's whole session file and judging the child's calls from it: not small. **Recommendation:** name two pi-subagents gaps (no per-call tool deny list; no per-call thinking level without a model id) and one own open item (apply the parent's record inside a background child). Document that a limited model can delegate around a limit.
2. **`Agent(<name>)`.** Upstream refuses inside the Agent tool, with the text in the probe table and a PostToolUseFailure [PROBE r1]. In Pi a block gives no `tool_result`. See Open Question 3.
3. **`Skill`, `Skill(<name>)`.** Upstream stops the start: bare `Skill` refused the call and the effort did not change; `Skill(x)` refused only `x` with another text [PROBE r1]. The nearest meaning here is to refuse the two ways the model starts a plugin skill or command: a `run_plugin_command` call and a `read` of a staged `SKILL.md`. Pi's own skills are not Claude skills and stay untouched. See Open Question 1.
4. **Rules of other tools.** `Read/Edit/Write(<path>)` can be judged by the `if` path compiler (`compilePathGlob`, with Read covering `read`, `grep`, `find`, `ls` through `IF_PREFIX_TARGETS`) [VERIFIED: `<EXT>/bridges/hooks/if-field/index.ts` `compileIfPrefixForm`, `prefix === "Read" || prefix === "Edit" || prefix === "Write"`]. Upstream refuses them before PreToolUse with `File is in a directory that is denied by your permission settings.` [PROBE r1]. `WebFetch(domain:...)` names no Pi tool: nothing. `Grep(...)`, `Glob(...)`, `LS(...)` fall open in the `if` compiler, so for a limit they are unreadable and refuse the whole tool.
5. **A message typed during a run.** Pi queues it; the setting starts at that user message's `message_start`, which the loop emits before the next request is prepared (Pattern 2).
6. **Order.** Early handler before `registerHooksBridge` for MCP; late handler after it for everything else (Pattern 4).
7. **Codemode under the built-in MCP.** Yes, each call fires `tool_call` with `parentToolCallId` (Pattern 4). Pi's built-in MCP registers its tools with Pi's built-in loader, and the hooks' `identify` finds the server alias the same way for a nested call.

### Q2. The run record
Smallest module: `orchestrators/run-settings/run-record.ts` (zone `orchestrators`), one instance per extension load, created in `index.ts` and passed to the edge wiring. Same lifetime as the hooks runtime. Events: open/update at user `message_start` (typed), at `run_plugin_command` execute and at a staged `SKILL.md` read result (model); close at `agent_settled`, at the next `before_agent_start` if still open, and at `session_start` (heal). Cases: two starts in one run update `set` and union limits; a start while streaming is a queued message (steer, follow-up, RPC `streamingBehavior`) and opens at its `message_start`; in a pi-subagents child the extension runs its own record for the child's session; `/reload` is refused while streaming; fork and tree navigation are healed at the next `session_start`; compaction continues the run (`session_compact` needs no handler).

### Q3. The level to restore
Answered in Patterns 3 and 7. `setThinkingLevel` inside `session_start` is safe: the heal runs before any run. `thinking_level_select` cannot tell the user's change from ours. `platform/pi-api.ts` can read supported levels only by copying pi-ai's rule over `ctx.model`; Pi exposes `getAvailableThinkingLevels` on the session, not on the extension API.

### Q4. Refusal
Pattern 4 and Pattern 5. Text: the block `reason`, as an error result (`isError: true`) [UPSTREAM-PROBE]. Hooks today after a refused call: none. MCP names under both implementations go through the same identity helpers as the hooks. Shared code: the refusal module lives in `orchestrators/`, which may import `bridges/hooks/if-field/` and `bridges/hooks/mcp-tool-view.ts`; no move of `if-field` is needed.

### Q5. Start points
Typed command: `prepareCommand` parses the staged file [VERIFIED: `<EXT>/orchestrators/command-invocation.ts:288-311`, `({ kind: "ready", file: parseFrontmatter(text) })`]; return the settings in `send`. Typed skill and `/skill:` and aliases: `invokeBridgedSkill` parses the frontmatter; return them in `ok`. A command alias is turned into `/<name>` and goes through the command handler. `run_plugin_command`: `expandStagedCommand` returns `send`. Skill read: Pattern 6.

### Q6. Lifted maps
- Lift to `domain/tool-list.ts`: `splitToolList`, `topLevelParts`, `toolNameOf` (and `withoutMatchingQuotes` with them). `listedToolNames` stays exported from the agents bridge or moves with them; its one outside caller is `orchestrators/plugin/discover-names.ts:101-102` [VERIFIED: `git grep` this session].
- Lift the effort normalization (trim, lower case, `med`) into `domain/`; `mapEffort`, `mapThinking`, and `THINKING_VALUES` stay in `convert.ts` because they speak pi-subagents' thinking vocabulary.
- `TOOL_MAP` stays: the limits use `CLAUDE_TO_PI_TOOL_NAMES` (hook table) and the Agent proof, not pi-subagents' tool names.
- `MODEL_MAP` [VERIFIED: `<EXT>/bridges/agents/convert.ts:67-74`] belongs to Phase 7 (`model`). The ROADMAP note asks this phase to lift it, but CONTEXT says a field for a later phase does not go in. Leave it (Open Question 8).

### Q7. Install
`UNHONORED_FIELDS` drops `"disallowed-tools"` and `"effort"` [VERIFIED: `<EXT>/domain/invocation-frontmatter.ts:7-24`; the line format at line 40: `` `[${sourceName}] dropped fields: ${dropped.join(", ")}` ``]. Its callers are `bridges/skills/stage.ts:332` and `bridges/commands/staged-command.ts:306`. New warning, in the style of the agents bridge's `unknown effort value "<raw>" -- omitted from generated frontmatter` [VERIFIED: `<EXT>/bridges/agents/convert.ts:719`]: for example ``[<source>] unknown effort value "<raw>" -- the session's thinking level applies`` (exact words are the planner's, one line per component, emitted from the same two callers through a new domain function beside `droppedInvocationFieldsWarning`). A non-string effort (integer) needs the raw value printed with `String(raw)`. Update every pin listed in Pitfall 7. Add decision rows D-RG5-01..06 to PROJECT.md and amend D-CF1-05 / D-CF2-08 / D-CF3-09 (they list the two fields).

### Q8. Harness
Needed: the per-call thinking level (Code Example 4). Exists: the per-call messages, including tool results and their `isError` (`the model call {int} receives these messages:`); `the user has set the thinking level {string}`; `pi runs with a scripted model that reasons`; model switch and cycle steps; RPC `abort`; SIGKILL of Pi's process "as a Pi that crashed" (`features/lib/pi-process.ts:330-344`); `new_session` / `switch_session`; `continues the last session`; threshold compaction through `context tokens`; PreToolUse hook files; MCP stub servers under both implementations [VERIFIED: `git ls-tree` and `git grep` of `features/` this session]. Profiles: effort scenarios are profile-neutral and run under both; MCP-limit scenarios must show the tool name under each implementation (adapter direct tool, adapter proxy call, built-in MCP tool, codemode call under the built-in profile).

### Q9. Pitfalls and split
See Common Pitfalls and the plan split below.

## Recommended Plan Split

Keep each plan near 10 files. Tracer first; waves sequential except where noted, because `index.ts` and the run record are shared.

| Plan | Wave | Content | Scenarios |
|---|---|---|---|
| 05-01 tracer | 1 | `domain` effort parse; `platform/pi-api.ts` supported levels + clamp; `orchestrators/run-settings/run-record.ts` (open, close at `agent_settled`, restore rule); typed skill and typed command return their effort; `edge/run-settings.ts` with `message_start` and `agent_settled`; `${CLAUDE_EFFORT}` from frontmatter; scripted model logs `thinkingLevel` | a typed skill with `effort: high` runs its call at `high` and the next prompt at the session level; `effort: max` on the faux reasoning model clamps to `high` |
| 05-02 | 2 | Custom entry and `session_start` heal; close at the next `before_agent_start`; pending starts and queued messages; nested last-wins; user change stays; `model_select` | Escape (RPC abort), failing model step, SIGKILL + continue, session switch, compaction keeps the level, steer during a run, nested skills |
| 05-03 | 3 | `domain/tool-list.ts` lift; limit compile; late `tool_call` handler for built-in tools, `Bash(...)`/`PowerShell(...)`, Agent; refusal texts | Bash rule with a PreToolUse rewrite (r2 copy); whole-tool `Write`; `Glob`; unreadable rule refuses; limits end with the run; no Post hook |
| 05-04 | 4 | Early `tool_call` handler: MCP names under both implementations, adapter proxy call, nested and codemode calls | one scenario per implementation; PreToolUse hook on the MCP tool does not run |
| 05-05 | 5 | Model starts: `run_plugin_command`, staged `SKILL.md` read; `Skill` / `Skill(<name>)` if adopted (Open Question 1) | model runs the command tool and its next call has the level; model reads `SKILL.md` and a limited tool is refused |
| 05-06 | 2 (parallel with 05-02; touches only install files and docs) then a final docs task after 05-05 | `UNHONORED_FIELDS`, effort warning, pins from Pitfall 7; `docs/research/claude-skill-run-settings.md` copy; `docs/skills-commands-compatibility.md`; PROJECT.md rows; FMRUN-03 text; ROADMAP note | install of a skill with `effort: turbo` warns; `effort` and `disallowed-tools` no longer listed |

No code for Phases 6 to 10: the record holds `restore`, `set`, and `limits` only.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Install warns `effort`, `disallowed-tools` dropped (D-CF1-05) | Honored per run (D-RG5-01..06) | this phase | Scenario and test pins change |
| ROADMAP: tools restored as a delta | Refusal at the call | D-RG5-03 | No tool state |
| FMRUN-03: nested skills restore in order | Last effort wins, limits add up, all end with the run | D-RG5-01 | Requirement text changes |

## Questionable Decisions

1. D-RG5-03 says PreToolUse runs first on every refused built-in call; upstream refuses a `Read(<path>)` rule before PreToolUse, with another text [PROBE r1].
2. `Agent(<type>)` upstream is an in-tool failure with PostToolUseFailure; a Pi block cannot give a Post event.
3. The MCP refusal names the tool by Pi's name (the name the model called) or by Claude's name; upstream uses the called name, which is Claude's form there.
4. A model switch during the run hands the end-of-run restore to the session level, even when the new model has its own per-model level.
5. Children are not limited (pi-subagents gaps), so a limit can be bypassed by delegation.
6. `Skill` mapped to refusing `run_plugin_command` and the read of a staged `SKILL.md`.
7. The ROADMAP note's `MODEL_MAP` lift conflicts with CONTEXT's "no field for a later phase".
8. Activation by text match at `message_start`, with a fail-closed fallback at `before_agent_start`.
9. The custom entry is visible in JSON mode.
10. The clamp copies pi-ai's rule instead of importing an undeclared runtime dependency.
11. A user who picks the skill's own level during the run gets the session level back at the end.
12. FMRUN-03 lists "compacted" as a way a run ends; D-RG5-01 keeps the settings through compaction.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The PowerShell refusal text follows the Bash pattern | Pattern 5 | One scenario row's text |
| A2 | No other extension transforms our input text later in common setups | Pattern 2 | The fallback opens the record at `before_agent_start`; low |
| A3 | The adapter proxy's `input.tool` names the adapter's full tool name or a bare tool with `input.server`; exact spelling not read | Pattern 5 | Proxy refusals miss a spelling; plan 05-04 must read `<ADAPTER>/index.ts` call resolution first |
| A4 | The upstream path-rule anchor for a skill's own `Read(/x)` rule (relative to what) is not verified | Open Question 2 | Wrong anchoring of `/`-rooted path rules |

## Open Questions

1. **`Skill` and `Skill(<name>)`.** Known: upstream refuses the start (texts in the probe table). Unclear: whether a project-specific mapping is wanted. Recommendation: implement in 05-05, refusing `run_plugin_command` (by its `command` input, Claude form `<plugin>:<name>`) and a `read` of a staged bridged `SKILL.md` (by the skill's Claude name), with upstream's two texts; drop it if 05-05 runs over budget and record "unknown name, nothing" instead.
2. **Path rules.** Recommendation: judge `Read/Edit/Write(<path>)` with the existing path compiler, upstream's text, and refuse before PreToolUse (early handler), recording that as a refinement of D-RG5-03; anchors as the `if` field uses them (`cwd` for relative, `//` absolute, `~/` home). If the maintainer prefers fewer cases, refuse the whole tool (fail closed).
3. **`Agent(<type>)`.** Recommendation: refuse a single child whose agent type matches, with upstream's text `Agent type '<type>' has been denied by permission rule 'Agent(<type>)' from command.`, and record that no PostToolUseFailure runs (Pi gap: a blocked call has no result event).
4. **Model switch.** Recommendation: as in Pattern 3; alternative is to keep Pi's post-switch level and drop the record's level.
5. **Which name in the MCP refusal text.** Recommendation: the name the model called (Pi's), since the text tells the model what it cannot call.
6. **Children.** Recommendation: named gaps plus one own BACKLOG item (Q1.1).
7. **Proxy call target that cannot be resolved.** Recommendation: refuse while an MCP limit is open.
8. **`MODEL_MAP`.** Recommendation: leave it for Phase 7 and fix the ROADMAP note in 05-06.
9. **FMRUN-03 wording.** Recommendation: 05-06 rewrites it to D-RG5-01's rule and lists compaction as a continuation.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | yes | v26.15.0 (engines allow it; CI runs 24) | -- |
| Pi | runtime, scenarios | yes | 1.9.1 | -- |
| pi-ai (dev) | harness, conformance test | yes | 1.9.1 | -- |
| pi-subagents (test peer) | Agent scenarios | yes | 0.89.2 | -- |
| pi-mcp-adapter (test peer) | adapter profile | yes | 7.0.1 | -- |
| @cucumber/cucumber | scenarios | yes | 13.3.0 | -- |
| Claude Code | research probes only | yes | 2.1.348 | not needed by the plans |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit pairs, integration) and `@cucumber/cucumber` 13.3.0 (behavioral, `adapter` and `builtin` profiles) |
| Config file | `cucumber.json`, `scripts/cucumber.mjs`, `scripts/test-coverage-direct.mjs` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>`; `npm run test:coverage:direct -- <path>`; `npm run test:cucumber:profile -- --profile <adapter or builtin> <feature paths>` |
| Full suite command | `npm run check` |

### Phase Requirements to Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FMRUN-01 | typed skill/command effort reaches the model call, session level returns | cucumber + unit | `npm run test:cucumber:profile -- --profile adapter features/skill/<new>.feature` | no (Wave 0) |
| FMRUN-01 | `run_plugin_command` and `SKILL.md` read start the effort | cucumber | same, `features/slash-command/`, `features/skill/` | no |
| FMRUN-01 | effort parse, clamp-down, `${CLAUDE_EFFORT}` value | unit pairs | `node --import ... --test test/domain/<effort>.test.ts` | no |
| FMRUN-02 | built-in, Bash rule, Agent, MCP (both implementations), proxy, codemode refusals and texts | cucumber + unit | both profiles | no |
| FMRUN-03 | abort, failure, SIGKILL + continue, session switch, compaction, nested | cucumber | both profiles | no |
| FMRUN-08 (part) | install warnings | cucumber + unit | `features/skill/frontmatter.feature`, `features/slash-command/frontmatter.feature` | yes (update) |

### Sampling Rate
- **Per task commit:** the pre-commit hook (`check:commit`) plus the owner tests and the touched feature files on one profile.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `features/lib/scripted-model/extension.ts` and `script.ts`: log `thinkingLevel` per call (shared test support, so the hook runs all pairs).
- [ ] A step `the model call {int} runs at the thinking level {string}` (and a table form).
- [ ] Feature files for run settings under `features/skill/` and `features/slash-command/`, named per the cucumber skill.
- [ ] Integration conformance test: the copied supported-level rule against pi-ai's `getSupportedThinkingLevels` over sample models.

## Security Domain

### Applicable ASVS Categories (level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | no | -- |
| V4 Access Control | yes | The limit is an access rule set by the plugin author; it must fail closed (unreadable rule, judge error, unresolved proxy target, stale bridge generation) |
| V5 Input Validation | yes | Frontmatter values are untrusted: typed checks (`typeof`), bounded string work, the existing linear parsers; the custom entry's `data` validated with typebox at heal |
| V6 Cryptography | no | -- |
| V7 Error Handling and Logging | yes | `hookDebugLog` only, redacted; no paths in the custom entry |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| PreToolUse hook rewrites a call into a limited one | Elevation | Late handler judges the rewritten input (r2 copy scenario) |
| Call through codemode or another tool | Elevation | Handlers see nested calls (`parentToolCallId`) |
| Call through pi-mcp-adapter's proxy | Elevation | Early handler judges the outer proxy call; unresolved target refused while an MCP limit is open |
| Delegation to a pi-subagents child | Elevation | Not mitigated in this phase; named gap (Q1.1) |
| A foreign tool named `subagent` | Spoofing | D-RG4-01 source proof |
| Case or spelling tricks in the limit | Tampering | Claude names are case-sensitive upstream; Pi names come from the fixed table |
| Crash leaves the skill's level | Tampering / Denial | Custom entry and `session_start` heal |
| Forged custom entry in a session file | Tampering | typebox check; heal only restores a level, never widens a limit |
| A throw in a handler | Denial | try/catch, refuse when a limit is open (NFR-2) |

## Sources

### Primary (HIGH confidence)
- Pi 1.9.1 dist: `agent-session.js` (398-418, 459-487, 803-818, 1247-1254, 2261-2280, 3417-3423, 3520-3556), `session-manager.js` (146-164), `sdk.js` (121-143), `extensions/types.d.ts` (405-419, 1326, 1364), `extensions/codemode/execute.js:496`; pi-agent-core `agent-loop.js` (95-142, 381-442); pi-ai `models.js` (716-747), `types.d.ts:253-263`, `providers/faux.d.ts:38`.
- Extension source at HEAD b40a5681 (files and lines cited inline).
- pi-subagents 0.89.2 `schemas.js`, `docs/models.md`, `child-tool-plan.js`; pi-mcp-adapter 7.0.1 `index.ts:680-720`.
- Sandboxed Claude Code 2.1.348 probes r1, r2plain, r2allow; `05-UPSTREAM-PROBE.md` (2.1.347).

### Secondary (MEDIUM confidence)
- Claude Code documents (hooks, permissions, skills), downloaded copies in the probe rig.

### Tertiary (LOW confidence)
- The `[ASSUMED]` rows of the Assumptions Log.

### Not verified
- Upstream timing of a sibling parallel call in the same message as the start of a skill.
- Upstream anchor of a `/`-rooted path rule in a skill's own `disallowed-tools`.
- The PowerShell refusal text.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new package; Pi APIs read.
- Architecture: MEDIUM-HIGH -- event order read in Pi's code; the plan shape is a recommendation.
- Pitfalls: HIGH for the Pi mechanics, MEDIUM for the proxy resolution (A3).

**Research date:** 2026-12-16
**Valid until:** 2027-01-15, or the next Pi or pi-subagents floor bump
