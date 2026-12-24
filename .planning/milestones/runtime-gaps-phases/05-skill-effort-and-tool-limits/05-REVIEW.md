---
phase: 05-skill-effort-and-tool-limits
reviewed: 2026-12-17T07:01:00Z
depth: standard
iteration: 4
re_reviewed: 2026-12-17T09:38:51Z
re_review_range: 4ff103d4..bd5c1729
files_reviewed: 69
files_reviewed_list:
  - docs/env-vars.md
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/commands/stage.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/domain/argument-substitution.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/run-settings.ts
  - extensions/pi-claude-marketplace/domain/tool-list.ts
  - extensions/pi-claude-marketplace/edge/command-invocation.ts
  - extensions/pi-claude-marketplace/edge/command-tool.ts
  - extensions/pi-claude-marketplace/edge/input-transform.ts
  - extensions/pi-claude-marketplace/edge/run-settings.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - features/lib/pi-rpc.ts
  - features/lib/real-subagent-child.ts
  - features/lib/running-tool-marker.ts
  - features/lib/scripted-model/extension.ts
  - features/lib/scripted-model/rpc-turn.ts
  - features/lib/scripted-model/script.ts
  - features/lib/upstream/mcp.ts
  - features/lib/upstream/subagents.ts
  - features/plugin/subagent-child.feature
  - features/skill/frontmatter.feature
  - features/skill/run-effort.feature
  - features/skill/run-tool-limits.feature
  - features/slash-command/frontmatter.feature
  - features/slash-command/run-effort.feature
  - features/step_definitions/companion.steps.ts
  - features/step_definitions/hook/tool-failure.steps.ts
  - features/step_definitions/model.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/step_definitions/session.steps.ts
  - features/support/world.ts
  - test/architecture/hermetic-git-environment.test.ts
  - test/architecture/no-factory-time-probe.test.ts
  - test/bridges/commands/stage.test.ts
  - test/bridges/commands/staged-command.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/components/hooks/builtin-mcp-tool-names.test.ts
  - test/domain/invocation-frontmatter.test.ts
  - test/domain/run-settings.test.ts
  - test/domain/tool-list.test.ts
  - test/edge/command-invocation.test.ts
  - test/edge/command-tool.test.ts
  - test/edge/run-settings.test.ts
  - test/edge/skill-aliases.test.ts
  - test/edge/skill-read.test.ts
  - test/index.test.ts
  - test/integration/pi-ai-thinking-level-conformance.test.ts
  - test/orchestrators/command-invocation.test.ts
  - test/orchestrators/run-settings/child-limits.test.ts
  - test/orchestrators/run-settings/run-entry.test.ts
  - test/orchestrators/run-settings/run-record.test.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/platform/pi-api.test.ts
  - test/platform/pi-model-seed.ts
findings:
  critical: 1
  warning: 1
  info: 5
  total: 7
  necessity: 1
findings_iteration_1:
  critical: 4
  warning: 3
  info: 9
  total: 16
  closed: 16
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-17T07:01:00Z
**Depth:** standard
**Files Reviewed:** 69
**Status:** issues_found

## Summary

I reviewed the change `13982c90..098841b3` (branch `features/runtime-gaps`): the run record, the session entry and its heal, the child-limits variable, the two tool-limit judges, the typed and model starts, the install lines, and the tests and scenarios. I read the pi-mcp-adapter 7.0.1, pi-subagents 0.89.2, and Pi 1.9.1 sources where a finding depends on them. The recorded divergences in `05-CONTEXT.md` are not reported as defects.

The run record and the effort path hold up. These all close the record or keep it open as recorded: a finished run, Escape, a failed `before_agent_start` (the next run closes the record), a session start after a kill (the heal), retries, a Stop block, compaction, and steer and follow-up messages. `pi.setThinkingLevel` does not persist the default (`agent-session.js:2261`, no `persist`). The level copy matches pi-ai's `getSupportedThinkingLevels` (`models.js:717`). `STATE_SCHEMA_VERSION` stays 4 (`persistence/state-io.ts:438`), and the change does not touch `persistence/`. No source comment, test title, or scenario names a phase, plan, wave, or ruling number. The factory reads no Pi API, and each handler catches its own throws.

The tool-limit judge is where the defects are. Four inputs that the model controls pass a limit that should refuse them. I confirmed the first two with a probe against the real `createToolLimitJudge` (scratch test files, not committed):

- **CR-01:** a pi-mcp-adapter proxy call that names a limited tool whose own name contains `__` passes both single-tool and whole-server limits.
- **CR-02:** a namespace proxy call that carries any `action` key passes, and the namespace tool ignores `action` and runs the tool.
- **CR-03:** `Skill(<name>)` compares a command's Pi name against Claude Code's name. A command whose name was shortened (D-141-01), and every command on Windows, passes.
- **CR-04:** `Agent(<type>)` compares the raw `agent` input. pi-subagents trims it, so `"demo:runner "` starts the limited agent.

**The proxy and nested calls (item 1).** 05-RESEARCH.md says a proxy call to a server tool makes no nested Pi call. That is not true of pi-mcp-adapter 7.0.1. `createProxyHandOff` (`pi-mcp-adapter/index.ts:974-1018`) hands a proxied server-tool call to `ctx.executeTool` under the registered direct name, so `tool_call` fires again and the early judge sees an ordinary direct call. The handoff only happens when four things hold: the deferred registry is live, the direct tool is registered and active, the surface is not frozen, and the adapter could evaluate the argument schema (`proxy-modes.ts:1786-1797`). When any of them fails, for example for a proxy-only (namespace) server, a hidden direct tool, or a schema dialect the adapter cannot read, the server is called from inside the proxy and only the outer call is judged. So CR-01 and CR-02 are closed by the nested judge only by chance, and only for servers whose direct tools are active. A script tool reached through `mcp({tool})` runs in Pi's codemode, and its inner `tools.*` calls are nested `ctx.executeTool` calls, which the judges see. The adapter's `pi-mcp-adapter:runtime-tool-call:v1` event bus path calls servers with no `tool_call`, but nothing in this stack emits it.

**Item 13 (splitting `tool-limits.ts`).** See IN-01. The file does not load the hooks runtime (`runtime.ts` and `dispatch.ts` are not in its graph). It does load `orchestrators/skill-invocation.ts` and `orchestrators/command-invocation.ts`, together with their prompt-shell and context-injection imports, only to get one constant and two pure path functions.

## Critical Issues

### CR-01: A proxy call that names a limited MCP tool whose own name contains `__` passes the limit

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:480-518`
**Issue:** With no `input.server`, `proxyPassesLimit` passes a call when `carriesOtherPrefix(tool, key)` is true. The bare-name branch (`:491-492`) reads everything up to the first `__` as another server's key. A tool whose own MCP name holds `__` (such as `files__read`), or starts with `mcp__`, is therefore read as "another server" and passes before `endsInLimitedTool` is even asked. This happens under a single-tool limit and under a whole-server limit, which R10 says must refuse a bare name. pi-mcp-adapter then resolves the bare original name across all servers (`getEnabledOriginalToolMatches`, `proxy-modes.ts:132-140`, used at `:1469`) and runs the limited tool. Probe output (scratch file `/tmp/claude-1000/s/146450685420/scratchpad/probe/proxy-dunder.test.ts`; both judges answered `undefined`):

```
mcp__plugin_demo_srv__files__read {"tool":"files__read"} early: undefined late: undefined
mcp__plugin_demo_srv              {"tool":"files__read"} early: undefined late: undefined
mcp__plugin_demo_srv__*           {"tool":"files__read"} early: undefined late: undefined
```

The nested handoff refuses it only when the adapter hands the call to an active direct tool (see the Summary). Otherwise the server tool runs.

**Fix:** A bare `<x>__<y>` is ambiguous: it can be another server's prefixed name or a tool name of this server. Keep it from proving anything on its own. Ask the single-tool test first, and accept only an explicit server, or an `mcp__`-prefixed spelling whose kept part cannot be this server's, as proof of another server:

```ts
function proxyPassesLimit(limit: McpLimit, scope: ProxyScope, tool: string): boolean {
  const key = `${limit.server}_`;
  const inScope = scopeIsServer(scope, key);
  if (inScope === false) {
    return true;
  }

  if (limit.tool !== undefined && endsInLimitedTool(tool, key, limit.tool)) {
    return false;
  }

  if (inScope === undefined && folded(tool).startsWith(MCP_TOOL_PREFIX) && carriesOtherPrefix(tool, key)) {
    return true;
  }

  return limit.tool !== undefined; // a whole-server limit refuses any other bare name (R10)
}
```

Update the test rows `{ tool: "plugin_demo_other__pong" } -> undefined` (`test/orchestrators/run-settings/tool-limits.test.ts`) to say whether a bare `<server>__<tool>` spelling is still accepted as proof. Add rows for a limited tool whose own name contains `__` and for one that starts with `mcp__`.

### CR-02: A namespace proxy call with any `action` key passes every MCP limit and still runs the tool

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:539-542`, `:546-560`
**Issue:** `isProxyShaped` requires `action === undefined`. For the `mcp` gateway that is safe, because the adapter checks `action` before it calls (`pi-mcp-adapter/index.ts:2862-2906`). A namespace proxy `mcp__<server>_` has no `action` parameter. Its parameters are `Type.Object({ tool, args })` with no `additionalProperties: false` (`namespace-tools.ts:178-184`), so Pi's validator keeps the extra key. Its `execute` ignores `action` and calls `executeCall(state, params.tool, …)` (`namespace-tools.ts:132-174`). The judge then treats the call as direct. `directMcpRefusal` places `mcp__plugin_demo_srv_` with `view.identify`, which no single-tool literal and no `mcp__<server>__` prefix names, so the call passes. Probe output (scratch file `/tmp/claude-1000/s/146450685420/scratchpad/probe/proxy-action.test.ts`):

```
mcp__plugin_demo_srv_ mcp__plugin_demo_srv__pong {"tool":"pong"}               early: {"block":true,…}
mcp__plugin_demo_srv_ mcp__plugin_demo_srv__pong {"tool":"pong","action":"x"}  early: undefined late: undefined
mcp__plugin_demo_srv_ mcp__plugin_demo_srv       {"tool":"pong","action":"x"}  early: undefined late: undefined
```

Namespace proxies exist for proxy-only servers (`namespace-tools.ts:12-24`). The proxy still offers a handoff (`namespace-tools.ts:171-173`), but the handoff runs only when the server tool is an active Pi tool (`index.ts:989-990`). For a proxy-only server it usually is not, so nothing else judges the real call. A null `action` passes the same way, unless Pi's coercion removes it first.

**Fix:** Give `action` meaning only on the `mcp` gateway:

```ts
function isProxyShaped(event: ToolCallEvent): boolean {
  const { tool, action } = event.input as { readonly tool?: unknown; readonly action?: unknown };
  return (
    isMcpProxyToolName(event.toolName) &&
    tool !== undefined &&
    (event.toolName !== "mcp" || action === undefined)
  );
}
```

Add a test row: a namespace proxy call with `action` is refused under a single-tool limit and under a whole-server limit.

### CR-03: `Skill(<name>)` compares a command's Pi name with Claude Code's name, so it misses shortened names and every command on Windows

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:647-650`, `:667-670`, `:253-267`
**Issue:** For a `run_plugin_command` call, `skillStart` takes the call's `command` text, which is Pi's prompt name (`locateStagedCommand` matches `entry.name === request.name`, `orchestrators/command-invocation.ts:156-158`), and uses it as the Claude-form name. Those two names differ in two cases:

- `generatedCommandName` drops the plugin prefix (D-141-01, `domain/name.ts:557-559`). So `commands/demo-lint.md` is `demo:lint` in Pi but `demo:demo-lint` in Claude Code (`claudeCommandName`, D-PG11-01). `Skill(demo:demo-lint)`, which is the upstream name as D-RG5-04 requires, never refuses it. The bare `Skill(demo-lint)` misses it as well.
- On Windows the separator is `.` (`platform/os.ts:18-20`), so the Pi name is `demo.lint`. Every `Skill(<plugin>:<command>)` rule and every bare-name rule then fails to match (`claudeName.indexOf(":")` is `-1`, so the bare form compares the whole name).

Skills avoid this because they go through the plugin name table (`pluginNames.get(...).skills`). Commands do not.

**Fix:** Have `loadPluginNames` return the Claude Code name of each loaded command, keyed by its Pi name (the stored `readCommandRecord` name, then the frontmatter-`name` aliases). Then look a command up there, as the code already does for a skill:

```ts
if (event.toolName === RUN_PLUGIN_COMMAND_TOOL) {
  const piName = commandCallName(event);
  return piName === undefined ? undefined : {
    claudeName: async () =>
      (await pluginNames.get(ctx.cwd, ctx.isProjectTrusted())).commandClaudeNames.get(piName),
  };
}
```

Add tests for an elided command (`demo:lint` / `demo:demo-lint`) and for the Windows separator.

### CR-04: `Agent(<type>)` compares the raw `agent` input, which pi-subagents trims before it resolves the agent

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:600-607`
**Issue:** `agentRefusal` refuses only when `limit.agentType === agent`. pi-subagents resolves the name with `name.trim()`, then by `localName`, then by `aliases` (`pi-subagents/src/agents/agents.js:450-479`; `subagent-executor.js:191`). So `subagent({"agent":"demo:runner ","task":"…"})` under `disallowed-tools: Agent(demo:runner)` passes the judge and starts the limited child. `isAgentSubagentCall` still counts the call as an Agent call (a non-empty string). The same holds for `subagent_launch`, whose `agent` goes through the same resolver (`subagent-executor.js:3431`).

**Fix:** Compare the trimmed value, and refuse a typed limit's call when the agent cannot be read as a string:

```ts
const { agent } = event.input as { readonly agent?: unknown };
const name = typeof agent === "string" ? agent.trim() : undefined;
const typed = limits.find((limit) => name === undefined || limit.agentType === name);
```

An agent that has pi-subagents `aliases` or a `localName` can still be called by those names. Bridged plugin agents have neither, but a user agent may. Either record that as a known gap or resolve the name through the agent list before the comparison.

## Warnings

### WR-01: `disallowed-tools: Agent` does not stop children that a `tasks` or `chain` call starts, and nothing documents this

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:585-590`; `extensions/pi-claude-marketplace/domain/components/hooks/agent-call.ts:50-59`
**Issue:** `startsAgent` counts a `subagent` call only when `isAgentSubagentCall` holds. D-RG4-02 classifies a non-empty `tasks` or `chain` as "not an Agent call", and pi-subagents asks for `subagent_launch` approval only for workflow-script children (`subagent-executor.js:5992`, `:6330`). So under a whole `Agent` limit the model can still call `subagent({"tasks":[{"agent":"x","task":"…"}]})` and start children. A foreground child loads no extension (SAGAP-01), so it then runs with none of the run's limits. When the limits are too large for the variable (`agentLimitLost`), a background `tasks` child is not refused either and inherits nothing. D-RG5-04 does tie `Agent` to the D-RG4-02 count, but neither `docs/skills-commands-compatibility.md` nor `docs/env-vars.md` tells a user that `disallowed-tools: Agent` does not block these calls, even though in Claude Code every child start is an `Agent` call.
**Fix:** Either refuse every `subagent` call that starts at least one child (anything but a management `action`) under a whole `Agent` limit and under `agentLimitLost`, or record the gap. The second option means a row in PROJECT.md, a line in the compatibility doc, and a BACKLOG entry beside SAGAP-01.

### WR-02: A failed source proof lets the `Agent` call through, though the header says it refuses

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:21-23`, `:613-626`, `:641`
**Issue:** The module header says: "A source proof that fails, or a read of Pi's tools that throws, refuses the call, because a limit must not fail open." `isProvenAgentTool` refuses only on a throw. `view.agentTool` answers `false`, which means "pass", when the nearest `package.json` read is refused, truncated, unparseable, or missing (`bridges/hooks/agent-tool-source.ts:64-80`, `:95-102`). A read that fails transiently, such as `EMFILE` or `EACCES` during a reinstall, therefore lets a limited `Agent` call pass.
**Fix:** Have the judge ask a three-way proof (`own` / `other package` / `unknown`), and refuse on `unknown` while an Agent limit is open. If that is not done, correct the header to say what the code does.

### WR-03: The install line for a bad `effort` escapes only C0 controls, so C1 and bidi controls reach the terminal

**File:** `extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts:28-47`, `:81-85`
**Issue:** `shownEffort` relies on `JSON.stringify`, which escapes U+0000-U+001F, `"`, and `\` only. C1 controls (U+0080-U+009F, including the 8-bit CSI U+009B), bidi overrides (U+202A-U+202E, U+2066-U+2069), and U+2028/U+2029 pass through raw into `ctx.ui.notify`. The comment says "a control character or an escape sequence shows escaped". The project already guards plugin-supplied text against bidi and control forgery in rendered sentences (T-06-02 / T-08-06, `domain/dependencies.ts:40-100`), and the effort value is written by the plugin author.
**Fix:** Escape every code point in `\p{Cc}`, `\p{Cf}`, U+2028, and U+2029 as `\u{…}` after `JSON.stringify`, or show only the kind and length of a value that holds one. Add a unit case with U+009B and U+202E.

## Info

### IN-01: Split `tool-limits.ts` (836 lines) before a later phase imports the judge

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:73-114`
**Issue:** The module holds six concerns: rule compilation (`:145-348`), texts (`:350-438`), MCP direct and proxy judging (`:440-581`), Agent judging (`:583-642`), Skill judging (`:644-715`), and the judge assembly (`:734-836`). It imports `../skill-invocation.ts` and `../command-invocation.ts` only for `RUN_PLUGIN_COMMAND_TOOL`, `skillReadPath`, and `stagedSkillName`. Those two modules pull in `platform/prompt-shell.ts` (a `child_process` chokepoint), `domain/context-injection.ts`, and `mention-attachments.ts`. The hooks runtime is not in the graph, but `mcp-tool-view.ts` pulls in `shared/notification-run.ts`.
**Fix:** Move `RUN_PLUGIN_COMMAND_TOOL`, `skillReadPath`, `readSkill`, and `stagedSkillName` into a leaf such as `orchestrators/staged-skill-file.ts`. Then split the judge into `run-settings/limit-rules.ts` (types plus `compileLimit`, about 200 lines), `run-settings/mcp-limits.ts` (about 200), `run-settings/start-limits.ts` (Agent and Skill, about 150), and a small `tool-limits.ts` that assembles the judge and is the entry file a later phase imports. Cost: `test/orchestrators/run-settings/tool-limits.test.ts` (1,831 lines) has to split along the same lines to keep the source-test pairs and 100% direct coverage, and fallow's boundary zones need no change.

### IN-02: Each tool call compiles every rule again and can write the rule text to the debug log

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts:322`, `:333-348`, `:801`, `:813`
**Issue:** `compileLimits` runs `compileIfPredicate` for every rule on every tool call while a limit is open, in both judges. For a rule the compiler cannot read, that call writes `compileIfPredicate: unrecognized if shape "<rule>"; falling open` (`bridges/hooks/if-field/index.ts:332`, `:374-381`). That puts the rule text in the log twice per tool call, and the words "falling open" are false here, because the limit refuses. The debug log is redacted (D-SG-35), but a `Bash(<rule>)` can still carry a token shape that the redactor does not know.
**Fix:** Compile each record's rules once, when the record changes (cache them on the record's limits snapshot), and pass a quiet flag, or a judge-specific wrapper, so the compiler does not log the rule text.

### IN-03: A model with no thinking gets two useless "open" session entries for each skill start

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:175-188`
**Issue:** When `model.reasoning` is false, `thinkingLevelAtOrBelow` answers `undefined`, so `level = settings.effort` (for example `high`). Pi clamps the level to `off`, which equals `current`, so nothing changes. The record still appends `{open, restore: off, set: high}` and `{open, restore: off, set: off}`, and then a `closed` entry. In JSON mode Pi prints all three.
**Fix:** If `thinkingLevelAtOrBelow` answers `undefined` and `supportedThinkingLevels(model)` is `["off"]`, leave the level alone and append nothing.

### IN-04: Two new scenarios keep the tool running with `sleep 3`, a margin that depends on the machine

**File:** `features/skill/run-effort.feature:262`, `:292`
**Issue:** "A message queued during the run of a skill keeps its level" and "A skill typed while a run goes on starts its level at its own message" depend on a `sleep 3` bash call to keep the run busy until the `steer` request is queued. The step asserts the disposition `queued`. On a loaded runner, if the tool ends first, the steer starts a new run and the step fails. The same phase added `features/lib/running-tool-marker.ts` to remove exactly this race.
**Fix:** Use the marker loop (`touch tool-running; while [ -e tool-running ] …`) and have the steer step remove the marker after the request is queued.

### IN-05: A `SKILL.md` read through a symbolic link, or with another letter case, starts nothing and passes a `Skill` limit

**File:** `extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts:343-348`, `:370-387`
**Issue:** `skillReadPath` and `readSkill` compare the resolved path as a string, with no `realpath`, and check the base name `SKILL.md` with its exact case. A read through a link to the staged file, or of `skill.md` on a case-insensitive file system, gives the model the skill's text with no run settings started (D-RG5-05), and `Skill` / `Skill(<name>)` do not refuse it (R8). In an untrusted project, `Skill(<name>)` also misses a project skill's read, because the name table leaves out project skills (`tool-limits.ts:686-687`). This follows the D-CF1-03 fill rule, so it is a gap and not a regression.
**Fix:** Record the gap next to R13 in the compatibility doc, or resolve the path with `realpath` for the `Skill` limit only (the read is about to happen anyway).

### IN-06: A non-string item of a `disallowed-tools` YAML list is silently dropped

**File:** `extensions/pi-claude-marketplace/domain/tool-list.ts:84-96`
**Issue:** `- Bash(git push: origin)` parses as a mapping, and `- 7` parses as a number. Both are filtered out, so the limit they were meant to set does not apply, with no install line. An unbalanced `(` (`Bash(git push, Write`) also merges the rest of the list into one entry, which loses `Write`. Claude Code's handling of these inputs is not probed.
**Fix:** Name dropped or merged entries in an install line (D-RG5-06 already adds one for `effort`), or probe upstream and record its behavior.

### IN-07: `docs/env-vars.md` omits that an oversized limit list refuses the run's `Agent` calls

**File:** `docs/env-vars.md:251-255` (at `098841b3`)
**Issue:** The section says that the extension "removes the variable instead" of writing a list over 65,536 bytes. It does not say that the run's `Agent` calls are then refused (`run-record.ts:167-169`, `edge/run-settings.ts:179-181`), a refusal that a user sees.
**Fix:** Add one sentence: "While that run lasts, each `Agent` call is refused, because its limits could not reach a background child."

### IN-08: 05-RESEARCH.md says a proxy call makes no nested Pi call, which is wrong for pi-mcp-adapter 7.0.1

**File:** `.planning/phases/05-skill-effort-and-tool-limits/05-RESEARCH.md:127`, `:300`
**Issue:** The adapter hands a proxied server-tool call to `ctx.executeTool` when the direct tool is registered and active (`pi-mcp-adapter/index.ts:966-1018`, `proxy-modes.ts:1786-1797`). The comment moved into `domain/components/hooks/builtin-mcp-tool-names.ts:70-75` says the reverse: "The adapter runs the real tool as a nested Pi call", without that condition. Neither statement is true in every case, and CR-01 and CR-02 turn on the difference.
**Fix:** Correct the research note and the `isMcpProxyCall` comment: the nested call happens only under the handoff conditions, and the outer call is the only judged call otherwise.

### IN-09: Impossible-state guard: a try/catch around `record.inputArrived`

**File:** `extensions/pi-claude-marketplace/edge/run-settings.ts:107-115`
**Category:** necessity
**Issue:** `inputArrived` only runs `pending.length = 0` behind a boolean test (`run-record.ts:226-230`). It calls no port and cannot throw, so the try/catch and its debug line guard nothing. The other handlers' guards are needed, because they call `getThinkingLevel`, `setThinkingLevel`, or `appendEntry`.
**Fix:** Optional: drop the try/catch, or keep it as a uniform NFR-2 shape and say so in a short comment.

---

_Reviewed: 2026-12-17T07:01:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Iteration 2

**Reviewed:** 2026-12-17T09:38:51Z
**Scope:** the fixes `4ff103d4..bd5c1729` (15 commits, 52 files), against pi-mcp-adapter 7.0.1 and pi-subagents 0.89.2 as installed under `node_modules/.cache/optional-peers/`.
**Method:** I read the diff and the four split modules in full. I ran two probe files from the scratchpad (not committed): one passed 18 proxy spellings through `mcpRefusal`, and one passed 10 starts through `judgeAgentCall`. I ran the four run-settings test files alone (92 + 56 + 88 + 25 = 261 cases, all pass) and `fallow dead-code --no-production --circular-deps --re-export-cycles` (no cycle). I did not run `npm run check` or the cucumber suite.

### Status of the iteration 1 findings

| ID | Status | Proof |
| --- | --- | --- |
| CR-01 | Closed | `mcp-limits.ts:209-222` `proxyPassesLimit`: with no `server`, a whole-server limit returns false, and a one-tool limit lets a call pass only when its name is an `mcp__` name of another server (`namesOtherServer`) or does not end in the limited name (`endsInLimitedTool`). Probe under `mcp__plugin_demo_srv__pong`: `pong`, `plugin_demo_srv__pong`, `mcp__plugin_demo_srv__pong`, the `_mcpns_` spelling, `server:""`, `server:0`, and `server:null` are all refused. Under `mcp__plugin_demo_srv__po-ng`, `po_ng` is refused. `Pong` and `po.ng` pass, and the adapter does not resolve them either, because its matching is case-sensitive and the legacy fold applies to registered names only. |
| CR-02 | Closed | `mcp-limits.ts` `proxyCall`: a namespace proxy (`mcp__…`) is judged whatever its `action` or `server` holds, and a gateway call with `action` or `cancelTask` is `none`. This matches the adapter's order at `index.ts:2861-2930`. Probe: `mcp__plugin_demo_srv_` with `{tool:"pong",action:"x"}` and with `server:"other"` are refused. |
| CR-03 | Closed | `start-limits.ts:258`: a `run_plugin_command` call is judged by `commandClaudeNames.get(piName) ?? piName`, and `skill-alias-state.ts:406` fills it from the command claims. The scenario `run-tool-limits.feature` covers the shortened name and the frontmatter `name`. See R2-WR-01 for skills installed by an earlier release. |
| CR-04 | Closed | `start-limits.ts` `requestedAgents` trims each string `agent`, and `limit-rules.ts:140` adds `pluginAgentAlias` (the `generatedAgentName` alias that `convert.ts:1023` writes). The aliases of a user's own agents are documented as a Pi gap (`docs/skills-commands-compatibility.md:157`). |
| WR-01 | Closed, with one gap | `wholeAgentRefuses` (`start-limits.ts:158`) refuses `workflow` starts when Pi has no `subagent_launch`, and `unasked` actions. The `refine` action and a `steer` recovery still start a child: see R2-CR-01. |
| WR-02 | Closed | `agent-tool-source.ts` `proofOf` answers own, foreign, or unknown, and `mayBeAgentTool` (`start-limits.ts:192-205`) refuses anything except `foreign`. The hooks keep `proof === "own"` (`mcp-tool-view.ts:210`). |
| WR-03 | Closed | `shared/hidden-characters.ts:8` now covers `\p{Zl}\p{Zp}` as well, and `invocation-frontmatter.ts:38` runs it over the JSON-quoted value. Its other caller, `bridges/commands/discover.ts:469`, gains only the U+2028 and U+2029 escapes, which is safe. |
| IN-01 | Closed | The split keeps 261 cases (92 + 56 + 88 + 25, measured). The fix report gives 52 and 91 for two of the files; the files hold 56 and 88. The split adds no cycle. Each new export has a consumer or names a type in a public signature. |
| IN-02 | Closed | `limit-rules.ts:255` `createLimitCompiler` caches the last compile by rule text and anchors. `compileLimit` passes its own logger to `compileIfPredicate`, so the judge logs no rule text, and the hooks keep the default logger. |
| IN-03 | Closed | `run-record.ts` `cannotThink` returns before any entry is written. Scenario: `run-effort.feature` "…a model that cannot think alone". |
| IN-04 | Closed | `run-effort.feature` uses the `tool-running` marker step (`model.steps.ts:447-465`). |
| IN-05 | Closed | `docs/skills-commands-compatibility.md` lists the three reads that start nothing. |
| IN-06 | Closed | `tool-list.ts` `toolListEntries` splits each list item on its own, and the result is recorded in `docs/research/claude-skill-run-settings.md`. |
| IN-07 | Closed | `docs/env-vars.md` adds "While that run lasts, each `Agent` call is refused…". |
| IN-08 | Closed | `05-RESEARCH.md` and the `builtin-mcp-tool-names.ts` comment now state the hand-off conditions. |
| IN-09 | Closed | `edge/run-settings.ts:107-110` has no try/catch. |

### Critical Issues

#### R2-CR-01: `disallowed-tools: Agent` does not stop the `refine` action, which starts a `reviewer` child, nor a `steer` that relaunches a paused run

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts:63-71` (`CHILD_STARTING_ACTIONS`), `:84-102` (`agentStart`)
**Issue:** `agentStart` returns `none` for every management action outside `CHILD_STARTING_ACTIONS`, so no Agent limit judges the call. pi-subagents 0.89.2 starts a child for two more actions:
- `refine`: `subagent-executor.js:6719-6740` passes `launchProposalChild`, which calls `execute(randomUUID(), { agent: "reviewer", … })`. `agent-refinements.js:527-531` calls it whenever the named agent has recent evidence. No `subagent_launch` comes first. The child then writes the refinement overlay of the named agent, which changes that agent's later prompts.
- `steer`: on a single async run that does not acknowledge the steer, `async-steering-action.js:191-270` interrupts the run and calls `recover`. `subagent-executor.js:7002` and `:7053` bind `recover` to `resumeAsyncRun`, which relaunches the run. This is the same start as the `resume` action that the set already holds. It is on by default, because only `steeringRecovery: false` turns it off.
Probe: under `Agent`, `{action:"refine",agent:"reviewer"}` and `{action:" refine ",agent:"x"}` pass `judgeAgentCall`, and `Agent(reviewer)` does not refuse a `refine` either. Fixer ruling 5 says that "every child start is an `Agent` call", so a whole limit must stop each one. The `agentLimitLost` refusal (`docs/env-vars.md`) has the same hole. The module header (`start-limits.ts:11-13`) lists the actions that start a child and leaves these two out.
**Fix:** Add `refine` to `CHILD_STARTING_ACTIONS`, and add `steer` unless the call sets `steeringRecovery: false`. Add both to the header and to the `Agent` row of `docs/skills-commands-compatibility.md`, add the unit rows, and extend the "An Agent limit refuses a resume…" scenario with a `refine` call. To keep the next pi-subagents release from adding another hole, consider a deny list: judge every action except the read-only actions of `SUBAGENT_ACTIONS` (`list`, `get`, `status`, `schedule.list`, and so on) as `unasked`.

### Warnings

#### R2-WR-01: A skill or command that an earlier release installed keeps its rewritten `disallowed-tools`, so its `Skill(<plugin>:<name>)` limits never match

**File:** `extensions/pi-claude-marketplace/domain/skill-tokens.ts:106-140` (`limitLines`), with `orchestrators/run-settings/limit-rules.ts:145-159` (`skillNameMatcher`)
**Issue:** Until this change, `rewriteMarkdownReferences` rewrote the whole staged file, frontmatter included. So the staged `disallowed-tools: Skill(demo:review), Skill(demo:demo-lint)` of a plugin that an earlier release installed reads `Skill(/skill:demo-review), Skill(/demo:lint)`. The judge reads the staged frontmatter (`stagedSkillSettings`) and compares Claude Code names (`demo:review`, `demo:demo-lint`). `/skill:demo-review` holds a `:`, so `skillNameMatcher` tests it for equality, and it never matches. The limit fails open until the plugin is updated or reinstalled. `STATE_SCHEMA_VERSION` is still 4 (`state-io.ts:438`), so nothing asks for a reset. Neither the CHANGELOG nor the compatibility document says that a reinstall is needed. The `Bash`, path, MCP, and `Agent` rules are not affected, because the rewrite leaves those tokens alone. Every other field is still rewritten, which is correct: `limitLines` keeps only the key line and its continued lines.
**Fix:** Do one of these:
- In `skillNameMatcher`, also accept the Pi spellings: map `/skill:<generated>` and `/<command>` through the plugin name table to their Claude Code names.
- Add a release note, in the project's usual form: "Run `/claude:plugin reinstall` once for a plugin whose skills set `disallowed-tools`".
The first fixes it without the user. The second is the project's precedent (CHANGELOG `[Unreleased]`, the MCP App UI line).

### Info

#### R2-IN-01: `Agent(<type>)` lets through a `resume`, a schedule, and a workflow's resumed child, with no recorded reason

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts:166-183` (`agentRefusal`); `docs/skills-commands-compatibility.md:158`
**Issue:** Under a typed limit, `unasked` starts are judged only by the `agent` that they name, and a `resume` or a schedule names none. Probe: `{action:"resume",id:"r1"}`, `{action:"schedule.create",workflow:"w"}`, and a `subagent_launch` with `{resume:"r1"}` and no `agent` (`workflowChildLaunchArgs`, `subagent-executor.js:183-221`) all pass `Agent(demo:runner)`. The document states the first two, but it gives no `Reason:` line and no decision ID, which the parity constraint in `AGENTS.md` requires. It also contradicts the module's own rule that "a limit must not fail open". The `subagent_launch` resume case is not documented. The workflow-script gap without `subagent_launch` is recorded in `BACKLOG.md:5870`, so it is not reported here.
**Fix:** Either refuse every `unasked` start, and a `subagent_launch` with `resume` and no `agent`, while a typed `Agent` limit is open, or record the divergence as a decision and add its reason to line 158.

#### R2-IN-02: `asksBeforeWorkflowChildren` reads `getAllTools()`, but pi-subagents asks only when `subagent_launch` is among the callable tools

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts:139-150`
**Issue:** `approveWorkflowChildLaunch` (`subagent-launch-tool.js`) asks only when `ctx.tools` holds `subagent_launch`. `ctx.tools` holds the active direct tools plus every codemode or deferred tool (`agent-session.js:1248-1256`). `getAllTools()` lists every definition. The two agree today, because pi-subagents registers the tool as deferred. If an extension or a user turns the tool into a direct tool and leaves it inactive (`setActiveTools`), `getAllTools()` still lists it, and the whole limit lets the workflow through. pi-subagents then starts each child unasked.
**Fix:** Test callable exposure: the tool is listed and either deferred or among `pi.getActiveTools()`. Or note the assumption in the header.

#### R2-IN-03: `mayBeAgentTool` reads Pi's tool list a second time for nothing

**Category:** necessity
**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts:197`
**Issue:** `pi.getAllTools()` is called and its result discarded, so that a throw is refused. `view.agentToolProof` reads the same list (`mcp-tool-view.ts:163`) and already answers `unknown` when the read throws (`:164-167`), and `unknown` is refused here. The guarded state is already handled one call down. The extra read also makes every test double expect two reads.
**Fix:** Drop the line, and keep the try/catch for a rejected proof.

#### R2-IN-04: An unproved source is now read again at every hook event, and its debug line still calls it foreign

**File:** `extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts:114`, `:140-145`
**Issue:** Before, only a failed `package.json` read went uncached. Now every `unknown` answer does: a relative path, no `package.json`, or a file that is too large. For another extension's single-file `subagent` tool, each `tool_call` and `tool_result` of the hooks (`event-adapters.ts:391`, `dispatch.ts:1715`, `subagent-lifecycle.ts:332`) walks the directories up to the root again. The answer cannot change within one load, except for the read-failure case that the old cache already handled. The debug line still reads "is foreign", which contradicts the new three-valued model.
**Fix:** Cache the stable `unknown` verdicts (relative path, no `package.json`, a file that does not parse, a file that is too large), and keep only `package.json read failed` uncached, as before. Then reword the line to "proves nothing".

#### R2-IN-05: Comments that the fixes moved or left behind

**Files:**
- `features/step_definitions/session.steps.ts:145`: the new step was inserted between `// HAR-03: the turn keeps every record and log line from the prompt on.` and the `When("the user prompts {string}")` step that the comment describes. The HAR-03 comment now sits above the D-RG5-02 step. Move it back down.
- `extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts:3`: the header cites `D-RG4-01 / D-RG4-02` for a judge whose decisions are `FMRUN-02 / D-RG5-04`, which the comments below it cite. Lead with D-RG5-04, and keep D-RG4-01 for the source proof.
- `extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts:96` exports `SEGMENT_SEPARATOR`, a copy of the private constant at `domain/components/hooks/builtin-mcp-tool-names.ts:35`. Export the domain constant once instead.

### Iteration 2 summary

All 16 iteration 1 findings are closed. Seven findings are new: 1 Critical, 1 Warning, and 5 Info.

I checked these areas and found no regression:
- **Hidden-character helper:** its other caller gains only the U+2028 and U+2029 escapes.
- **Plugin name table:** it is loaded once per session per trust state, cleared at `session_start` (`edge/skill-aliases.ts:188`), and read lazily, only under a `Skill(<name>)` limit. An untrusted project's commands are not loaded by Pi (`orchestrators/discover.ts:21`), so they cannot reach `run_plugin_command`.
- **Phase 4 hooks:** they still answer `proof === "own"`, so their behavior is unchanged. Only the caching is affected (R2-IN-04).
- **Split:** no cycle, and the headers match the code except as noted in R2-CR-01 and R2-IN-05.

The adapter's case-sensitive lookup means that `Pong` and `po.ng` pass a `pong` limit, which is correct.

---

_Iteration 2 reviewed: 2026-12-17T09:38:51Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Iteration 3: the changes after the security and test audits (`51c7fa04..4b084dec`)

Reviewed 2026-12-17, adversarial, deep on `bridges/hooks/if-field/{bash,glob,index}.ts`, `bridges/hooks/tool-input.ts`, `orchestrators/run-settings/{start-limits,tool-limits,limit-rules,mcp-limits}.ts`, `bridges/hooks/{mcp-tool-view,agent-tool-source}.ts`, `orchestrators/skill-invocation.ts`, and the new tests and scenarios.

Method: I ran the old parser (`git show 51c7fa04:.../bash.ts`) and the new one side by side on 130 commands (scripts in `<scratch>/cmp/`: `compare.ts`, `more.ts`, `heredoc.ts`, `q.ts`, `q2.ts`), with the rules `Bash(rm *)`, `Bash(git push *)`, `Bash(git *)`, `Bash(npm *)`, `Bash(ls *)`. "Hook" is `parseBashSubcommands(c, false)` through `bashSubcommandFires`, with `!ok` counted as a fire, which is what `commandArmFires` does. "Limit" is the same with `limit = true`, plus `parseShellScripts`. I also ran a cost script (`perf.ts`), a differential fuzz of the old and new glob matchers (`fuzz.ts`), and a win32 simulation of `toolPath` against Pi 1.9.1's `resolvePath` (`win.mjs`). No `npm run check`, no cucumber, and nothing under `coverage/`.

Summary: the glob rewrite is sound. 1.2 million random pattern and text pairs gave the same answer from the old and new matchers, and the cost is linear. The `Workflow` limit and its source proof work as the docs describe. I found no defect there. The shell parser is the weak point. It adds a "name that cannot be read" rule on top of a splitter that does not know heredocs, comments, or which quotes hold data. Since this range, any line of a heredoc body, or any single-quoted backtick, whose first word holds `$` or a backtick makes every hook with a `Bash(...)` `if` run. That covers the usual `git commit -m "$(cat <<'EOF' ...)"` call. Several real command forms still slip past a limit, and the limit also borrows the hooks' "run on interpolation" rule, which refuses harmless calls.

### Critical Issues

#### R3-CR-01: The text of a heredoc body, a single-quoted backtick, or an array assignment is read as a command, so every `Bash(...)` `if` hook runs on such a call

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts:684-698` (`readCommandName` throws), applied to the pieces from `splitOnCompoundSeparators` (`:321-358`, which splits heredoc bodies at each newline and arrays at each paren) and `pushRecursed` (`:388-423`, which ignores quotes).

**Input and wrong result** (hook with `if: Bash(rm *)`; the old parser at `51c7fa04` did not run the hook on any of these):

| Command | Old hook | New hook | Reason the new parser gives |
| --- | --- | --- | --- |
| ``git commit -m "$(cat <<'EOF'\nfix: rename the helper\n\n`helper` now takes a path.\nEOF\n)"`` | no | **runs** | a command cannot be read |
| `git commit -m "$(cat <<'EOF'\nfix: price\n\n$5 per seat\nEOF\n)"` | no | **runs** | the same |
| ``cat > README.md <<'EOF'\n# Title\n\n`npm test` runs the tests.\nEOF`` | no | **runs** | the same |
| `cat > a.sh <<'EOF'\n#!/bin/sh\n$HOME/bin/tool run\nEOF` | no | **runs** | the same |
| ``git commit -m 'docs: open it with `$EDITOR`'`` | no | **runs** | the same |
| ``grep -rn '`$x`' src`` | no | **runs** | the same |
| `files=($(ls *.txt)); echo ${#files[@]}` | no | **runs** | the same: `(` splits off `$(ls *.txt)` as a command |
| `args=("$1" "$2"); echo ok` | no | **runs** | the same |

The quoted heredoc (`<<'EOF'`) and the single-quoted text are data, and the shell runs nothing in them. The array is an assignment. Claude Code's parser reads heredoc bodies and quoted strings as data, so its hooks do not run here. I did not probe this; the addendum's "cannot be read" rows are all about a command's name. This extension now runs every `if: Bash(...)` hook on these calls, whatever its pattern. A guard hook such as `if: Bash(rm *)` with exit code 2 then blocks a commit or a file write that has nothing to do with `rm`. The model writes these forms all the time: the heredoc commit message is the default commit form of Claude-style agents.

**Smallest fix:** in `splitOnCompoundSeparators`, after an unquoted `<<` or `<<-` and its delimiter word, skip the body lines up to the line that equals the delimiter, and emit no pieces for them. If the delimiter is quoted, the body has no expansion. If it is unquoted, pass only its `$(...)` and backtick bodies to `pushRecursed`. Make `pushRecursed` skip single-quoted regions (reuse `consumeQuoteChar`, and only look for `$(` and backticks outside single quotes). Do not split at a `(` that directly follows `NAME=` (an array assignment). Add the rows above to the `index.test.ts` table with `hook: false`.

#### R3-CR-02: An apostrophe in a comment or a heredoc body hides every later command from the limit and from the hooks

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts:321-358` (`splitOnCompoundSeparators` has no comment or heredoc state, so `'` opens a single-quoted region that runs to the end of the command). The splitter is older than this range. The new limit path (`commandLimitFires`, `index.ts:518`) depends on it, and the module now claims to read commands "as the shell reads it".

**Input and wrong result** (`disallowed-tools: Bash(rm *)` and a hook with `if: Bash(rm *)`):

| Command | Shell runs | Limit | Hook |
| --- | --- | --- | --- |
| `# clean up, don't keep build\nrm -rf build` | `rm -rf build` | **passes** | **does not run** |
| `echo a; # don't\nrm -rf b` | `rm -rf b` | **passes** | **does not run** |
| `cat <<'EOF' > notes.txt\nRemember: don't rm anything\nEOF\nrm -rf build` | `rm -rf build` | **passes** | **does not run** |
| `cat <<EOF\nit's\nEOF\nrm a` | `rm a` | **passes** | **does not run** |

The run puts the whole tail into one piece: `["# clean up, don't keep build\nrm -rf build"]`. A model often writes a comment line with an apostrophe before the command, so the limit fails open on ordinary output, against D-RG5-04 ("a limit must not fail open"). The reverse also happens: a heredoc body line that starts with `rm ` makes a limit refuse a harmless `cat > file <<EOF`.

**Smallest fix:** in `splitOnCompoundSeparators`, outside quotes, treat `#` at the start of a word as a comment and skip to the next newline. Skip heredoc bodies as described in R3-CR-01. Add `features/skill/run-tool-limits.feature` rows for a comment with an apostrophe before `rm -f nofile`, so the scenario fails without the fix.

### Warnings

#### R3-WR-01: A command limit uses the hooks' "run on interpolation" rule, so `Bash(git push *)` refuses `echo $HOME`, and `Bash(rm a)` refuses `$R a`, which the docs say passes

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts:498-509` (`bashArm` binds `fires` to `bashSubcommandFires`) and `:518-526` (`commandLimitFires`), which reaches `bash.ts:860-874` (`hasInterpolation && !glob.isCommandNameOnly` gives true for every form).

**Input and wrong result:** with `disallowed-tools: Bash(git push *)`, these calls are refused with `Permission to use Bash with command ... has been denied.`: `echo $HOME`, `echo '$HOME'` (the regex ignores quotes), `ls $(pwd)`, `docker run --rm -v $(pwd):/w img`, `x=$(mktemp) && rm $x`. With `Bash(rm a)`, `$R a` is refused (run: `"$R a" | rm a | limitCmd=true`). `docs/skills-commands-compatibility.md:156` says: "A name that holds any other expansion, such as `$R a` ... cannot be read, and the command passes, as in Claude Code." The `commandLimitFires` comment says the same. The hooks table (`docs/hooks-compatibility.md`) records the "fail-open fire" rule for hooks only. The same rule also reaches `scriptLimitFires`, so `sh -c 'rm a; echo $HOME'` is refused under `Bash(git push *)` with the shell `-c` text.

**Smallest fix:** for a limit, test the glob only: in `bashArm`, when `limit` is true, use `fires: (subcommand) => predicate.bashGlob.test(subcommand)`. Add a unit row for `echo $HOME` under `Bash(git push *)` (limit false).

#### R3-WR-02: A redirection before the command name hides the command

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts:714-740` (`commandRest` takes the first word as the name).

**Input and wrong result:** `>out rm a`, `<in rm a`, and `2>/dev/null rm a` all run `rm a`. Both the limit `Bash(rm *)` and the hook `if: Bash(rm *)` miss them, because the forms are `[">out rm a"]` and `["<in rm a"]`. For `2>&1 rm a`, the splitter cuts at the `&` and gives `["2>", "1 rm a"]`. The old parser did the same, so the hook has not regressed. The limit fails open.

**Smallest fix:** in `commandRest`, skip a leading word that matches `^\d*(?:>>?|<<?|<>|>&|&>)` (with its target word when the operator stands alone), then read the next word as the name. In `separatorAt`, do not split an `&` that follows `>` or `<`, or that comes before `>`.

#### R3-WR-03: A backslash-newline before a command name gives the name `\n`

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts:467-499` (`wordCharEnd` and `shellWords` keep `\<newline>` as a word) and `:584-587` (`wordStep` reads it as the text `"\n"`).

**Input and wrong result:** `sudo \<NL>  rm -rf build` gives the forms `["sudo \\\n rm -rf build", "\\\n rm -rf build", "\n rm -rf build"]`, so `Bash(rm *)` neither refuses it nor runs its hook. `timeout 600 \<NL>  npm test` misses `Bash(npm *)` in the same way, and `r\<NL>m a` reads as the name `r\nm`. The shell removes a backslash-newline before it reads words, and models write wrapped commands this way often.

**Smallest fix:** in `splitOnCompoundSeparators` and `shellWords`, treat a backslash-newline outside single quotes as a blank (or delete it from the piece before `shellWords` runs). In `wordStep`, read `\` followed by a newline as `""`.

#### R3-WR-04: `env -`, a short-option cluster of `sudo`, and `function NAME {` hide the command; a unit test pins the `env -` miss

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts:511-521` (`wrapperWordLength` treats a lone `-` as the command, and a short-option cluster as one option without a value), `:95-105` (no `function` head). Test: `test/bridges/hooks/if-field/bash.test.ts`, "judges the command behind env, sudo, command, and exec, ...", expects `"- npm test"`.

**Input and wrong result** (limit `Bash(rm *)` passes, and the hook does not run):

- `env - rm a`: `env -` empties the environment and runs `rm a`. The forms are `["env - rm a", "- rm a"]`. The test pins `"- npm test"` as the right answer.
- `sudo -iu root rm a`: the forms are `["sudo -iu root rm a", "root rm a"]`, so `root` is read as the command.
- `function f { rm a; }; f`: the forms are `["function f { rm a", "}", "f"]`. Claude Code refuses `f() { rm a; }` (addendum), and the `function` keyword is the other way to write it.

**Smallest fix:** treat `-` as an option of `env` (length 1). For a short-option cluster `-xyz`, take the next word when the last letter, written as `-z`, is in `spec.valued`. Add `function` as a head that skips its name word, with `{` read as the next head. Change the pinned expectation to `["env - npm test", "npm test"]`.

#### R3-WR-05: A variable's value is trusted across subshells and branches, so `R=rm; (R=ls); $R a` passes `Bash(rm *)`

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts:629-645` (`noteAssignments` writes one map for the whole call) and `:762-771` (the pieces are read in text order, with no subshell depth).

**Input and wrong result:** `R=rm; (R=ls); $R a`: the shell runs `rm a`, because the subshell's `R=ls` does not reach the parent. The parser reads `ls a`, so the limit passes and the hook does not run. `R=rm | true; $R a` goes the other way: the pipeline runs `R=rm` in a subshell, so the shell runs `a`, but the parser reads `rm a`. The addendum covers only `R=rm; $R a` and `R=ls; $R a`. With no tracking at all, `$R` would be unreadable, so the hook would run and the limit would judge `$R a` as written. Tracking turns an "unknown" into a confident wrong value. It takes a deliberate command to hit this, but D-RG5-04 says a limit must not fail open.

**Smallest fix:** forget a variable (delete it from the map) when it is assigned inside a subshell piece or a pipeline, or assigned more than once in the call. A name read through such a variable then stays unreadable.

#### R3-WR-06: Each head copies the rest of the command into a new form, so many heads in one piece cost quadratic time and memory, once for each rule and each hook

**File:** `extensions/pi-claude-marketplace/bridges/hooks/if-field/bash.ts:747-759` (`commandForms` pushes `words.join(" ")` once per head) and `:714-740` (`commandRest` pushes up to two more joins per head). Each form then runs through `matchCommandGlob` (two passes, `glob.ts:341-355`).

**Measured** (one `parseBashSubcommands(c, true)` plus one `Bash(rm *)` test):

| Command | Size | Time | Form bytes |
| --- | --- | --- | --- |
| 1,000 prefix assignments `V0=x V1=x ... rm a` | 6.9 KB | 97 ms | 3.5 MB |
| 4,000 prefix assignments | 31 KB | 1,047 ms | 64 MB |
| 8,000 prefix assignments | 63 KB | 3,912 ms | 256 MB |
| 4,000 × `env ` then `rm a` | 16 KB | 1,995 ms | 32 MB |
| 8,000 × `! ` then `rm a` | 16 KB | 1,440 ms | 64 MB |

The old parser was linear here. The work is synchronous in Pi's `tool_call` handler. It repeats for each hook entry with a `Bash` `if`, and twice for each command limit (`commandLimitFires`, then `scriptLimitFires`, which parses again through `parseShellScripts`), because no parse result is shared. A model is unlikely to write thousands of heads, but a generated command with a few hundred `NAME=value` words already costs tens of milliseconds for each rule. A 100 KB heredoc stays linear: 71 ms new against 28 ms old.

**Smallest fix:** cap the number of heads that one piece may take (64, for example). Past the cap, throw, so the hook runs and the limit refuses. Or build the forms from one joined string and a list of word offsets, and parse the command once per event in `commandArmFires`'s callers.

#### R3-WR-07: On Windows a path rule never matches, and `toolPath` misses the Windows spellings that Pi's tools open, so every path limit fails open there

**File:** `extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts:23-55` (`requestedPath` and `toolPath`). The glob side is `if-field/glob.ts:479-494`: `stripBase` takes only a `/` after the base, and `tokenize` splits only on `/`.

**Input and wrong result** (win32 simulation, `win.mjs`, home `C:\Users\me`, cwd `C:\work`):

| Path in the call | Pi 1.9.1 opens (`utils/paths.js` `normalizePath`) | `toolPath` gives |
| --- | --- | --- |
| `~\secret\a.txt` | `C:\Users\me\secret\a.txt` | `C:\work\~\secret\a.txt` |
| `/c/Users/me/secret/a.txt` | `C:\Users\me\secret\a.txt` | `C:\c\Users\me\secret\a.txt` |
| `/mnt/c/Users/me/secret/a.txt` | `C:\Users\me\secret\a.txt` | `C:\mnt\c\Users\me\secret\a.txt` |

Even for `~/secret/a.txt`, which `toolPath` resolves right, `stripBase("C:\Users\me", "C:\Users\me\secret\a.txt")` leaves the tail `\secret\a.txt`. That tail does not start with `/`, so `Read(~/secret/**)` never refuses on Windows. The glob side is older than this range. This range's `toolPath` claims to give "the file that a path names when one of Pi's tools opens it", and the docs (`skills-commands-compatibility.md:158`) say the same with no Windows exception. The `Skill` start through `skillReadPath` misses a `~\...\SKILL.md` read in the same way.

**Smallest fix:** in `requestedPath`, on win32, apply Pi's `normalizeWindowsShellPath` and expand `~\` as Pi does. Better, call `resolveToCwd` through `platform/pi-api.ts` if Pi exports it. In `matchPathGlob`, convert `absPath` and `absoluteBase` to `/` separators (`split(path.sep).join("/")`) before the tail comparison. Add a unit test that runs the matcher through `path.win32`.

### Info

#### R3-IN-01: Each unclosed `$(`, `<(`, or `>(` scans to the end of the command

**File:** `bash.ts:249-257` (`substitutionEnd` calls `readBalancedParens` at every opener, and an unclosed one scans to the end). 8,000 unclosed `<(` (16 KB) took 565 ms, and 2,000 unclosed `$(` took 73 ms new against 34 ms old. The opener scan existed in `pushRecursed` before; the splitter now does it a second time. It is rare in real input. **Fix:** after the first opener that does not close, remember that every later opener with the same quote state cannot close either, and skip the scan.

#### R3-IN-02: `command -pv rm` is read as running `rm`

**File:** `bash.ts:164` (`stops` holds only the exact words `-v` and `-V`). The forms are `["command -pv rm", "rm"]`, so `Bash(rm *)` refuses this harmless lookup and runs its hook. **Fix:** stop when a short-option cluster of `command` holds `v` or `V`.

#### R3-IN-03: The `if` path arm reads `homedir()` while the judge takes an injected `home`

**File:** `if-field/index.ts:490-492`. `createToolLimitJudge` takes `home` for the `Skill` start (`tool-limits.ts:221`), but the path rules of the same judge call `os.homedir()`. In production both read the same value. A test that injects `home` sees the two disagree. **Fix:** pass the home through `ifFires`'s context, or drop the `home` option.

#### R3-IN-04: Two test titles cite D-RG4-01 for the `Workflow` proof

**File:** `test/orchestrators/run-settings/start-limits.test.ts` ("D-RG4-01: a Workflow limit passes a workflow tool from another source", "D-RG4-01: a Workflow limit passes a workflow_control call that resumes a run of another source"). The `Workflow` proof is D-RG5-04; D-RG4-01 is the `subagent` proof. No title cites a phase, plan, or gap number. No new test covers a heredoc, a comment, a redirection before a command, or a backslash-newline, which is why R3-CR-01, R3-CR-02, R3-WR-02, and R3-WR-03 pass the suite.

### Compared commands that differ between the old and the new parser

Hook = `if` with the rule. Limit = this extension's tool limit after the change. "Correct" means that it matches the addendum (Claude Code 2.1.348) or the shell. Commands on which the old and new hook agree are not listed, except the ones that still read wrong (marked "same").

| Command | Rule | Old hook | New hook | New limit | Verdict |
| --- | --- | --- | --- | --- | --- |
| `(cd src && git push)` | `git push *` | no | runs | refuses | correct (subshell) |
| `{ git push; }` | `git *` | no | runs | refuses | correct |
| `nice git push` | `git *` | no | runs | refuses | correct (the old parser took `git` as the niceness) |
| `nice -n 5 git push` | `git *` | no | runs | refuses | correct |
| `sudo -u root rm -rf /tmp/x` | `rm *` | no | runs | refuses | correct (addendum) |
| `sudo -E rm a`, `sudo --user=root rm a` | `rm *` | no | runs | refuses | correct |
| `env FOO=1 git push`, `env --unset=X rm a` | `git *` / `rm *` | no | runs | refuses | correct |
| `FOO=1 BAR=2 git push`, `GIT_DIR=x git push`, `a=1 b=2 rm a` | `git *` / `rm *` | no | runs | refuses | correct |
| `R=rm; $R a` | `rm *` | no | runs | refuses | correct (addendum) |
| `export R=rm; $R a` | any | no | runs | passes | follows the "cannot be read" rule; `export` not probed |
| `if true; then R=rm; else R=ls; fi; $R a` | any | no | runs | passes | acceptable (`then R=rm` is not noted, so `$R` is unknown) |
| `R=rm \| true; $R a` | `rm *` | no | runs | refuses | wrong (the pipeline subshell drops `R`); harmless refusal |
| `for f in *.log; do rm "$f"; done` | `rm *` | no | runs | refuses | correct |
| `case $x in a) rm b;; esac` | `rm *` | no | runs | refuses | correct |
| `f() { rm a; }; f`, `! rm a`, `time { rm a; }` | `rm *` | no | runs | refuses | correct |
| `until git push; do sleep 1; done` | `git *` | no | runs | refuses | correct |
| `exec git push`, `stdbuf -oL git push`, `nohup nice -n5 rm a`, `nice --adjustment=5 rm a` | `git *` / `rm *` | no | runs | refuses | correct |
| `/bin/rm a` | `rm *` | no | no | refuses | correct (addendum) |
| `\rm a`, `"rm" a`, `'git' push`, `g\it push` | `rm *` / `git *` | no | runs | refuses | correct (addendum) |
| `eval $CMD`, `bash -c "$X"` | any | no | runs | passes | correct (addendum) |
| `bash -c 'rm a'`, `sh -c 'ls a; rm b'` | `rm *` | no | no | refuses (script text) | correct (addendum) |
| `sh -c "ls a; $(rm b)"` | `ls *` | no | runs | passes | correct (the code holds an expansion) |
| `$GIT push`, `${GIT} push`, `$EDITOR file.txt`, `"$PYTHON" -m pytest`, `$(which python) -m pytest`, `./node_modules/.bin/$TOOL lint`, `for f in *.txt; do "$f"; done` | any | no | runs | passes | correct (addendum: a name that cannot be read) |
| `cat > f <<EOF\n$(rm a)\nEOF` | `git *` | no | runs | n/a | correct (an unquoted heredoc runs `$(rm a)`) |
| `command -pv rm` | `rm *` | no | runs | refuses | wrong, harmless (R3-IN-02) |
| heredoc commit message with a `` `word` `` or `$5` line | any | no | runs | n/a | **wrong (R3-CR-01)** |
| `cat > README.md <<'EOF' ... `` `npm test` `` ... EOF`, `cat > a.sh <<'EOF' ... $HOME/bin/tool ... EOF`, `cat > notes.md <<'EOF' ... $(not run) ... EOF` | any | no (except `npm *`) | runs | n/a | **wrong (R3-CR-01)** |
| ``git commit -m 'docs: open it with `$EDITOR`'``, ``echo 'cost: `$5`'``, ``grep -rn '`$x`' src``, ``sed -n '1,5p' f # see `$HOME` `` | any | no | runs | n/a | **wrong (R3-CR-01)** |
| `files=($(ls *.txt)); ...`, `args=("$1" "$2"); echo ok` | any | no | runs | passes | **wrong (R3-CR-01)** |
| `echo $HOME`, `echo '$HOME'`, `ls $(pwd)`, `docker run --rm -v $(pwd):/w img` | `git push *` | runs | runs | **refuses** | hook as documented; **limit wrong (R3-WR-01)** |
| `$R a` | `rm a` | runs | runs | **refuses** | **limit contradicts the docs (R3-WR-01)** |
| `# clean up, don't keep build\nrm -rf build`, `echo a; # don't\nrm -rf b`, heredoc with `don't` then `rm -rf build` | `rm *` | no | no | passes | same, **wrong (R3-CR-02)** |
| `>out rm a`, `<in rm a`, `2>/dev/null rm a`, `2>&1 rm a` | `rm *` | no | no | passes | same, **wrong (R3-WR-02)** |
| `sudo \<NL> rm -rf build`, `timeout 600 \<NL> npm test`, `r\<NL>m a` | `rm *` / `npm *` | no | no | passes | same, **wrong (R3-WR-03)** |
| `env - rm a`, `sudo -iu root rm a`, `function f { rm a; }; f` | `rm *` | no | no | passes | same, **wrong (R3-WR-04)** |
| `R=rm; (R=ls); $R a` | `rm *` | no | no | passes | same, **wrong (R3-WR-05)** |
| `coproc rm a`, `builtin rm a` | `rm *` | no | no | passes | same; rare, not probed |
| `echo ok # ; rm a` | `rm *` | runs | runs | refuses | same; harmless refusal (the comment is split) |

### Questionable decisions

- The parser reads a name "as the shell reads it" (quotes, backslashes, variables), but the layer under it is still a line splitter that does not know heredocs, comments, or array assignments. The name rule is precise. It sits on pieces that are often not commands at all, so it gives confident wrong answers: hooks run on data (R3-CR-01), and commands after a comment disappear (R3-CR-02). Either teach the splitter heredocs and comments first, or skip the "cannot be read" rule for a piece that does not start a line of real shell code.
- The limit borrows the hooks' "run on interpolation" rule. That rule exists so a hook runs when the parser is unsure. A limit then refuses any command with a `$`, which the docs say it does not do (R3-WR-01). Nothing in the addendum or D-RG5-04 asks for it.
- Variable tracking is all-or-nothing across the call. It ignores subshells, pipelines, and branches, so it can turn an unknown name, which is safe, into a wrong known name, which is not (R3-WR-05).
- `Workflow(<anything>)` limits the whole tool, and `workflow_control resume` counts as running a workflow. Both are this project's own choices, and both are recorded in `docs/skills-commands-compatibility.md`. They fail closed, which is reasonable. I note them only because Claude Code has no `workflow_control` tool to compare with.
- Path rules on Windows (R3-WR-07) have never matched, and no test runs the matcher with win32 paths. Since this range, the docs promise the path that Pi's tool opens, with no platform exception.

## Iteration 4: the new shell reader (`b98c8a77..83261f72`)

Reviewed 2026-12-17. Scope: `git diff b98c8a77..HEAD -- extensions features test`, mainly `bridges/hooks/if-field/shell-lexer.ts` and `bash.ts`, with `if-field/{index,glob}.ts`, `tool-input.ts`, and `run-settings/{limit-rules,tool-limits}.ts`.

Method: every command went only through the parser. "Hook" is `parseBashSubcommands(c)` through `bashSubcommandFires`, with `ok: false` counted as a run, as `commandArmFires` does. "Limit" is `commandLimitFires || scriptLimitFires` on a compiled `Bash(<rule>)`. The old reader is `51c7fa04:bash.ts` (`<S>/cmp/old-bash.ts`). Scripts and output are in `<S>/05e/`: `harness.ts`, `cases1.ts` to `cases7.ts` (about 290 commands that coding agents write, none from the committed tables), `corpus.ts` (1,234 real shell scripts from the repository and `/usr`), `perf.ts`, `scale.ts`, `deep.ts`, `deep2.ts`, `win.ts`, `in03.ts`, `closure.ts`, and `f1.ts`. Rules: `rm *`, `git push *`, `npm *`, and `git *`. The unit files `shell-lexer.test.ts` (120 tests) and `bash.test.ts` (86 tests) pass. I ran no `npm run check`, no cucumber, and nothing that writes `coverage/`.

Summary: all 13 R3 points are closed. The limit is strong. 82 of 83 calls that run `rm`, `git push`, or `npm` were refused (the one that passed is `bash -c 'git push'`, as in Claude Code). 0 of 183 harmless calls were refused. The lexer read 1,232 of 1,234 real scripts (the two failures are both copies of `zdiff`), and the cost stays linear. I found two warnings and no critical issue.

### Closure of the R3 findings

| R3 | Status | Where | Run (`closure.ts`) |
| --- | --- | --- | --- |
| CR-01 | closed | `shell-lexer.ts` `readHeredocBodies` (a quoted body is skipped, an unquoted one goes through `lexExpansions`), `quotingPart`/`readSingle` (no backquote in single quotes or a heredoc), `wordParen`/`readArray` | heredoc commit message, `<<'EOF'` README, ``'docs: `$EDITOR`'``, ``grep -rn '`$x`' src``: hook `no`, limit `passes`. The two array rows now run the hook, which the second addendum (row 336) records for Claude Code |
| CR-02 | closed | `listStep` `#` to `skipComment`, heredoc skip | all four rows: hook `RUNS`, limit `REFUSES`. `cat > f <<EOF\nrm -rf x\nEOF`: limit `passes` (the reverse case) |
| WR-01 | closed | `index.ts` `bashArm`: `limit ? glob.test(subcommand) : bashSubcommandFires(...)` | `echo $HOME`, `ls $(pwd)`, `docker run ... $(pwd)...`, `x=$(mktemp) && rm $x` under `git push *`: limit `passes`. `$R a` under `rm a`: `passes` |
| WR-02 | closed | lexer `redirect`, then `nextHead` skips a redirect head | `>out rm a`, `<in rm a`, `2>/dev/null rm a`, `2>&1 rm a`: `REFUSES` |
| WR-03 | closed | lexer `skipBlanks` drops `\`+newline after a blank | `sudo \<NL>  rm -rf build`: `REFUSES`. `timeout 600 \<NL>  npm test`: `REFUSES`. `r\<NL>m a`: `passes`, which matches Claude Code (addendum 2, row 313) |
| WR-04 | closed | `WRAPPERS` `env` `loneDash`, `clusterLength`, lexer `functionKeyword`; the test now expects `["env - npm a", "npm a"]` (`bash.test.ts:394-420`) | `env - rm a`, `sudo -iu root rm a`, `function f { rm a; }; f`: `REFUSES` |
| WR-05 | closed, by the probe verdict | `setVariable` (a scoped or changed value is not known), lexer `markScoped` and `endCommand` | `R=rm; (R=ls); $R a` and `R=rm \| true; $R a`: hook `RUNS`, limit `passes`. Claude Code ran both (addendum 2, row 318) |
| WR-06 | closed | `MAX_HEADS = 64`, `joinCommand` and `restOf` (one join for each command) | 1,000 / 4,000 / 8,000 prefix assignments: 5.8 / 9.2 / 18.4 ms, `too many heads`, refused. 4,000 `env `: 6.7 ms, refused |
| WR-07 | closed, with a documented gap | `tool-input.ts` `windowsShellPath` and `requestedPath(pathApi)`, `glob.ts` `slashed` and `compilePathGlob(pathApi)` | win32: `~\secret\a.txt`, `/c/...`, `/mnt/c/...`, `/cygdrive/c/...`, `C:/...`, and `file:///C:/...` all give `C:\Users\me\secret\a.txt`, and `Read(~/secret/**)` matches. `c:\Users\...` and `C:\USERS\...` do not match. `skills-commands-compatibility.md` records this ("The letter case of a Windows path still counts") |
| IN-01 | closed | `lexList("paren")` throws at the end of the text, and `enterSubstitution` throws at depth 8 | 8,000 unclosed `<(`: 0.4 ms. 2,000 unclosed `$(`: 0.1 ms. Both are refused |
| IN-02 | closed | `clusterLength` stops at a `stops` letter | `command -pv rm`: hook `no`, limit `passes` |
| IN-03 | closed | `path-tool` predicate `homedir`, `resolveTarget(..., predicate.homedir)`, `createLimitCompiler(inherited, home)` | `in03.ts` with HOME set elsewhere: a rule compiled with `/injected/home` matches `~/s/a`, giving `true` |
| IN-04 | closed | `start-limits.test.ts:1149`, `:1190` | both titles now cite D-RG5-04 |

### Findings

#### R4-WR-01: A variable in a redirection target or an assignment value no longer makes a hook run

**File:** `shell-lexer.ts` `redirect` (it reads the target with `readWord`, which drops the target's variables, and pushes `variables: []`). Also `bash.ts` `checkVariables` (it skips the words before the first word that is not an assignment, and it skips redirect tokens).

**Input and wrong result** (`f1.ts`; old means `51c7fa04`):

| Command | `if: Bash(git push *)` old → now | `if: Bash(rm *)` old → now |
| --- | --- | --- |
| `npm test > "$LOG" 2>&1` | runs → **no** | no → no |
| `echo ok >> "$GITHUB_OUTPUT"` | runs → **no** | no → no |
| `grep -q x <<< "$out"` | runs → **no** | no → no |
| `NODE_ENV=$ENV npm test` | runs → **no** | no → no |
| `OUT="$TMPDIR/a"; ls` | runs → **no** | no → no |
| `export OUT="$TMPDIR/a"; ls` | runs → runs | no → **runs** |
| `echo "$LOG"` | runs → runs | no → runs |

The documented rule (`docs/hooks-compatibility.md:562`) says: "any other variable that is not known, such as `"$x"` ... the hook runs whatever its `if`". The reader applies this rule to arguments, and to declarations such as `export OUT="$TMPDIR/a"`. It does not apply it to `OUT="$TMPDIR/a"`, to `NODE_ENV=$ENV cmd`, or to `> "$LOG"`. So the same value makes every hook run in one form and no hook run in another. Nothing records this exception. No probe row has an unknown variable in a redirection target or in an assignment value (`<S>/05-probe/cases/*/cmds.json` holds only `R=$RMV`, a limit case). These forms are common in agent scripts (`> "$tmp"`, `>> "$GITHUB_OUTPUT"`, `<<< "$json"`, `done < "$f"`). The command that runs is still read, so a hook does not miss a `git push`. What changes is that the hook no longer runs on calls whose values the reader cannot know, which it did before and which the documented rule says it does.

**Smallest fix:** in `redirect`, read the target with `readToken` and push its `variables`. In `checkVariables`, check the variables of every token (the redirect tokens, and the assignment words before the command name), with the same `lone` test. If Claude Code does read these as text, probe one redirection row and one assignment row and record the exception in the hooks table instead. Add unit rows for `npm test > "$LOG"` and `OUT="$x"; ls`.

#### R4-WR-02: `bash -eo pipefail -c 'rm -rf build'` passes `Bash(rm *)`

**File:** `bash.ts` `scriptWord` (unchanged in this range, but it is part of the new reader's `-c` path). It gives `-o` and `+o` their value word only when they stand alone. A cluster that ends in `o`, such as `-eo` or `-euo`, is read as one flag, so `pipefail` ends the option scan and no script is found. `-O extglob` and `-c -- '<script>'` miss in the same way.

**Input and wrong result** (`cases4.ts`, limit `Bash(rm *)`):

| Command | Shell runs | Limit |
| --- | --- | --- |
| `bash -euo pipefail -c 'rm -rf build'` | `rm -rf build` | **passes** |
| `bash -eo pipefail -c 'rm -rf build'` | `rm -rf build` | **passes** |
| `bash --noprofile --norc -eo pipefail -c 'rm -rf build'` | `rm -rf build` | **passes** |
| `bash -O extglob -c 'rm -rf build'` | `rm -rf build` | **passes** |
| `bash -e -o pipefail -c 'rm -rf build'` | `rm -rf build` | refuses |
| `sh -ec 'rm -rf build'` | `rm -rf build` | refuses |

`docs/skills-commands-compatibility.md:157` says that the rule judges the script of a `-c` call "with its options, such as `bash -lc`". `-eo pipefail` is the GitHub Actions shell form, and models copy it. No probe has a cluster that ends in `o`, so Claude Code's verdict is not known. Under D-RG5-04 the limit must not fail open.

**Smallest fix:** in `scriptWord`, a word that matches `^[-+][A-Za-z]*[oO]$` takes the next word as its value (`at += 2`). When it also holds `c`, the script is the word after that value. After a `-c` cluster, skip a `--` word before the script. Add the first four rows above to `bash.test.ts`.

### Cost on 100 KB inputs, and recursion (task 3)

`perf.ts`, Node 26, one parse of about 100 KB, then three hooks and three limits (each limit lexes twice, once in `commandLimitFires` and once in `scriptLimitFires`):

| Input | Hook parse | Limit parse | 3 hooks | 3 limits |
| --- | --- | --- | --- | --- |
| quoted heredoc body | 8 ms | 1 ms | 3 ms | 3 ms |
| unquoted heredoc with `$x`, `$(pwd)` | 32 ms | 47 ms | 39 ms | 168 ms |
| `echo a; ` × 12,800 | 127 ms | 90 ms | 194 ms | 314 ms |
| `$(echo a) ` × 10,000 | 71 ms | 71 ms | 160 ms | 352 ms |
| 7-deep `$(...)` repeated | 110 ms | 87 ms | 265 ms | 651 ms |
| 63 prefix assignments + `rm a`, repeated | 36 ms | 23 ms | 79 ms | 123 ms |
| 100,000 `{ ` groups (128 KB) | 31 ms | 25 ms | 77 ms | 136 ms |

`scale.ts` doubles the size from 50 KB to 400 KB. Every shape grows linearly, at about 1 to 2 ms per KB for each limit rule. Nothing is quadratic. Each rule and each hook still lexes the call again (no result is shared). This is linear, so it is not a finding.

Recursion: only `lexList`, `readDouble`, `readParameter`, `readArithmetic`, `readGroup`, `readArray`, `readConditional`, and `lexExpansions` recurse, and each one goes through `enter` (`MAX_NESTING_DEPTH = 64`). Substitutions are also capped at 8, and `removalScriptForms` at 8. `if`/`{`/`while` nesting uses an array, not recursion. `deep.ts` with `--stack-size=300` gave no overflow: 100,000 `( ` fails at depth 64 and is refused, 100,000 `"${x:-` stops at the depth limit, and 100,000 `{ `, `@(`, and `[[ ( ` all complete with no recursion. The glob matcher is iterative. The worst case I found is an escaped backquote nested 20 deep (about 1 MB), which takes 0.48 s and is then refused.

### Windows path change (task 4)

`win.ts` compared `b98c8a77`'s `toolPath` and `compilePathGlob` with the current ones on POSIX: 33 inputs (`~`, `~/`, `~\x`, `@`, file URLs including a remote host, `/c/...`, `/mnt/c/...`, `C:\x`, Unicode spaces, `a\b`) and 10 rules × 11 paths. There were **0 differences in 143 results**. On POSIX, `windows` is false, `slashed` splits on `/` and so changes nothing, and `fileURLToPath(u, { windows: false })` is the POSIX default. `windowsShellPath` matches Pi 1.9.1's `normalizeWindowsShellPath` line for line.

### Minor and rare forms (not findings)

- `git push\<NL>  origin main` (a backslash-newline with no blank before it) passes `Bash(git push *)`, because the form is `git push\␤ origin main`. This follows the same Claude Code verdict as `r\<NL>m a` (addendum 2, rows 313 and 315).
- `bash <<'EOF'\nrm -rf build\nEOF`, `sh -s <<EOF`, and `cat <<EOF | sh` pass a `Bash(rm *)` limit, and the old reader ran an `rm` hook on the first one. This follows the recorded rule that a heredoc body is text. It was not probed.
- `sh -c "echo \\\"; rm a; echo \\\""` passes `Bash(rm *)`: `readWord` turns `\\` into nothing in a `-c` script, but the shell keeps one `\`. This is contrived.
- `((cd a && make) || true)` and `$((cd a) | wc -l)` are read as arithmetic and throw. This is the only failure in the 1,234-script corpus (`/usr/bin/zdiff` and its `/usr/sbin` copy). The result is a refusal, so it fails closed.
- `git commit -m "$(cat <<'EOF'\nmsg\nEOF)"`, with `EOF)` on one line, throws. Every `Bash` limit refuses the commit, and every `Bash` hook runs. Fails closed.
- A CRLF `then\r`, `do\r`, or `fi\r` throws, so the call is refused. The shell cannot run it either. `npm test\r\n` and a CRLF heredoc read correctly.
- A second heredoc on one line from a different command (`cat <<'A' > a; cat <<'B' > b`) is also read as commands, so its body's apostrophe refuses the call. Claude Code's recorded quirk covers only one command.
- `coproc { rm a; }` throws, so it is refused. Rare.
- A `#` in a `for ... in` word list (`for f in a b # c; rm x`) does not start a comment, so `rm x` is judged. Contrived.
- `$((0xff))` sets `arithmetic-name`, so every hook runs.
- Style: none of note. The new code has no `!` assertions, no `as` casts, and no empty `catch`.
