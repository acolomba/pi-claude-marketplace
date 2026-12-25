---
phase: 05-skill-effort-and-tool-limits
verified: 2026-12-24T10:29:12Z
status: passed
score: 4/4 must-haves verified
covered_files:
  - ".planning/phases/05-skill-effort-and-tool-limits/05-01-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-01-SUMMARY.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-02-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-02-SUMMARY.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-03-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-03-SUMMARY.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-04-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-04-SUMMARY.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-05-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-05-SUMMARY.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-06-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-06-SUMMARY.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-07-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-07-SUMMARY.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-08-PLAN.md"
  - ".planning/phases/05-skill-effort-and-tool-limits/05-08-SUMMARY.md"
  - "docs/skills-commands-compatibility.md"
  - "extensions/pi-claude-marketplace/bridges/commands/staged-command.ts"
  - "extensions/pi-claude-marketplace/bridges/skills/skill-names.ts"
  - "extensions/pi-claude-marketplace/bridges/skills/stage.ts"
  - "extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/run-settings.ts"
  - "extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/skill-tokens.ts"
  - "extensions/pi-claude-marketplace/domain/tool-list.ts"
  - "extensions/pi-claude-marketplace/edge/command-invocation.ts"
  - "extensions/pi-claude-marketplace/edge/command-tool.ts"
  - "extensions/pi-claude-marketplace/edge/run-settings.ts"
  - "extensions/pi-claude-marketplace/edge/skill-aliases.ts"
  - "extensions/pi-claude-marketplace/edge/skill-read.ts"
  - "extensions/pi-claude-marketplace/fork-child.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts"
  - "extensions/pi-claude-marketplace/shared/frontmatter-repair.ts"
  - "features/skill/frontmatter.feature"
  - "features/skill/run-effort.feature"
  - "features/skill/run-tool-limits.feature"
  - "features/slash-command/frontmatter.feature"
  - "features/slash-command/run-effort.feature"
  - "features/slash-command/run-tool-limits.feature"
covered_digest: "v4:sha256:69c08c722601b768e44709814127fe9896ca0e4d497ef1d4c13c40e55de8d1d6"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 4/4
  gaps_closed: []
  gaps_remaining: []
  regressions: []
gaps: []
deferred: []
---

# Phase 5: Skill Effort and Tool Limits Verification Report

**Phase Goal:** A skill or command whose frontmatter sets `effort` or `disallowed-tools` runs with that setting, and the session gets its own setting back on every way the run can end.
**Verified:** 2026-12-24, third refresh at HEAD `5b4ab53c` (the earlier ones judged `bed8b0a9` and `0a9bfbaf`)
**Status:** passed
**Re-verification:** Yes. The covered files changed after the report of 2026-12-17 (`286db247`).

## Re-verification

**What changed** in the covered files since `286db247`:

- Forked skills (Phase 6): a `context: fork` skill or command runs in a child, which gets its effort and limits.
- Skill and command model (Phase 7): `run-record.ts` also switches and gives back the model, and the run entry holds the models. `settle`, `runStarting`, and `sessionStarted` are now asynchronous.
- Typed refusal and D-RG8-06 (Phase 8), skill hooks (Phase 10), agent hooks (Phase 13), shared scope roots (D-SI-01).
- D-RG17-06: `*` limits every tool and `mcp__*` every MCP tool.
- D-RG17-09: YAML-refused frontmatter of a skill or command is repaired, and values filled in at install cannot change the limits.

**Traced again:** all four truths, with the most attention on D-RG17-06 and D-RG17-09. **Run:** the focused unit tests, the phase's feature files, the two install feature files, three fork scenarios, and one throwaway probe of the repair (table below). No full suite.

### Second refresh (`bed8b0a9` to `0a9bfbaf`)

Source changed in two fixes: `f4480939` (D-RG17-10: install rewrites references to the plugin's own names only in the body, `description`, `when_to_use` and `argument-hint`) and `6303b5e1` (D-RG17-09 as amended: the staged file must hold the author's tool limits and `agent`, and a lone carriage return counts as a line end).

**Traced again:** only the parts of truth 2 that run through install (the rows "A refused line does not drop the limit" and "A filled value or a rewrite cannot change the limits"), and the closing rows of FMRUN-01 and FMRUN-02 with the document sentence on a child's effort. `bridges/skills/stage.ts` and `bridges/commands/staged-command.ts` both call `fillSkillSource` with the author's values and then `assertLimitsAndAgent` on the final staged frontmatter, so a staged file with other limits refuses the install. `rewriteSourceReferences` leaves `disallowed-tools` and `agent` as written. Truths 1, 3 and 4 are carried over: no file that sets the level, restores settings or words the install warnings changed.

**Run:** no test of my own. The full check at `ed2064a1` (logs in `/home/acolomba/.claude/jobs/cfe5edaa/tmp/p17e/`): integration, static, unpaired and direct coverage exit 0, cucumber 3460 adapter and 271 builtin scenarios passed. `git diff ed2064a1..HEAD` of `extensions`, `test`, `features`, `scripts` and `docs` is empty. The unit tests and probe listed below are from the first refresh.

### Third refresh (`0a9bfbaf` to `5b4ab53c`)

One change in the covered files: `cba8ecf1` adds the scenario "A command whose limit is a YAML alias of its argument hint refuses the plugin command that the hint names (D-RG17-09)" to `features/slash-command/run-tool-limits.feature`. No source changed.

**Judged:** it proves truth 2 through install and a run. It passes at HEAD. On the source of `57b64762` (a copy in `/var/tmp/rg/reverify/5/old57/`, with the new feature file) it fails: the plugin command runs where the limit must refuse it. Both runs are mine, `adapter` profile, that scenario only. The closing rows of FMRUN-01 and FMRUN-02 were read again.

## Goal Achievement

### Observable Truths (the four roadmap criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A typed skill or command whose frontmatter sets `effort` runs at that level, and the session's own level is back when the run ends. The same holds when the model starts the command through `run_plugin_command` (FMRUN-01) | VERIFIED | Call sites: `edge/skill-aliases.ts:159` and `edge/command-invocation.ts:148` call `record.expect`; `edge/command-tool.ts:138` and `edge/skill-read.ts:116` call `record.start`. `run-record.ts` `start` sets the level through `pi.setThinkingLevel` after `thinkingLevelAtOrBelow`; `closeRecord` gives it back only while the current level is the one the record set, also after a model switch (D-RG7-04). A forked skill's effort is its child agent's `thinking` (D-RG6-04, scenario "A typed skill that forks with an effort runs its child at that thinking level", passes). `effort` survives the repair of a refused block (probe, D-RG17-09). |
| 2 | While a skill or command with `disallowed-tools` runs, the model cannot call the named tools, under either MCP implementation. The tools are available again when the run ends (FMRUN-02) | VERIFIED | See "Truth 2 traced again" below. One recorded exception stays open: under pi-mcp-adapter, a rule for one server that the user configured, or for one of its tools, misses some calls (D-RG17-06, OWNSERVERLIMIT-01). |
| 3 | The session gets its own settings back when a run finishes, is stopped with Escape, fails, or ends in a session switch. A compaction does not end a run. When one skill starts another, the last effort wins, the tool limits add up, and all of it ends with the run (D-RG5-01). A session that a user resumes after a crash keeps none of a skill's settings (FMRUN-03) | VERIFIED | `run-record.ts` `settle`, `runStarting`, `sessionStarted`, `modelSelected` were read again in full. `close` takes the record before its first await, so a second close cannot restore twice, and `closeAtRunStart` keeps a failed close from dropping the next run's limits. `run-entry.ts` still accepts only closed shapes and the last entry. `edge/run-settings.ts` registers nothing on `agent_end` or a compaction event. All scenarios of `features/skill/run-effort.feature` pass, among them Escape, a failed run, a killed Pi, a compaction, a `Stop` block, a queued message, and two skills of one run. Criterion 3 now also covers the model (D-RG7-04, Phase 7's truth). |
| 4 | Install no longer warns that `effort` or `disallowed-tools` is dropped, and each behavior has a cucumber scenario that fails without the change | VERIFIED | `domain/invocation-frontmatter.ts` `invocationFieldWarnings`: neither field is in the dropped list; a value that is no effort word still gives `unknown effort value`. 35 of 35 scenarios of the two `frontmatter.feature` files pass. The new D-RG17-06 and D-RG17-09 behaviors have their own scenarios. The red evidence of the original scenarios is in the 05-01 to 05-07 SUMMARY files and was not repeated. |

**Score:** 4/4 truths verified. 0 present-but-behavior-unverified.

### Truth 2 traced again (D-RG17-06 and D-RG17-09)

| Point | Code | Proof that fails without it |
| --- | --- | --- |
| `*` stands for the rule of every named tool, plus an `every` limit for the others | `limit-rules.ts` `namedRules`, `createLimitCompiler`; `tool-limits.ts` `everyToolRefusal` is the last step of the late judge | scenario "A skill that limits every tool has each call of its run refused, and the next prompt calls them again"; the command form with a bare `*` |
| `mcp__*` limits every MCP tool, also an adapter tool with no `mcp__`, and a proxy call that names its server | `mcp-limits.ts` `limitsEveryServer`, `isAdapterTool`, `proxyPassesLimit` | the `@mcp` scenario (adapter and builtin) and the two `@adapter-only` scenarios, all pass |
| Background child | `tool-limits.ts` `inheritedWholeRefusal` refuses on `every` before any hook | scenario "A background child that inherits a limit on every tool has a call refused before its PreToolUse hooks" |
| Waiting fork's child and agent hook's child | `fork-child.ts` uses the same judge; `hook-guard.ts` passes `namedRules` and not `*`, so the result tool stays | unit tests in `test/fork-child.test.ts` only, for the fork |
| A refused line does not drop the limit | `parseSkillSourceFrontmatter` calls `repairFrontmatter` and parses again | scenarios "... with a bare * ... (D-RG17-09)" and "A skill whose argument hint YAML refuses still limits each tool of its list" |
| A filled value or a rewrite cannot change the limits or keys | `fillSkillSource` takes the author's limits and agent and writes them over any field that reads others; `assertLimitsAndAgent` checks the final staged file; `rewriteSourceReferences` (`domain/skill-tokens.ts`) rewrites only the text fields; `withoutSkillRecord` drops a record the author wrote | scenarios "Installing a command whose limit an option value would replace is refused" and "A command whose two limits name a folder with a # from an option refuses a write into it"; unit tests "D-RG17-09 keeps the tool limits and the agent of a skill ..." and "... of a command ..." |
| A rule name under `Skill(...)` in a shared store | `start-limits.ts` `loadedNames` uses `projectScopeLoads` (D-SI-01) | `start-limits.test.ts` passes |

Probe of the source reading and staging (`/var/tmp/rg/reverify/5/probe.mjs`): a bare `*` beside a refused line, `mcp__*`, `[Read, *, Bash]`, CRLF, a block list beside a refused line, and a repeated key all give the expected limits. `[*]` gives none, and a block list item `- *` leaves the block unreadable, so the body runs with no limit. Claude Code 2.1.357 did the same for both (`docs/research/claude-skill-run-settings.md`, `[probe t]`).

### Truths that a later decision changed

| Old statement | New statement | Decision |
| --- | --- | --- |
| An unknown name in `disallowed-tools` limits nothing | `*` and `mcp__*` are exceptions and limit every tool and every MCP tool | D-RG17-06 |
| `mcp__<server>` rules hold under either implementation | For a server that the user configured under pi-mcp-adapter, some calls pass | D-RG17-06 (recorded as open) |
| A refused frontmatter block gives a body with no limit | The block is repaired first; only a block that stays unreadable has no limit | D-RG17-09 |
| Any model read of a staged `SKILL.md` starts its settings | Not for a skill with `disable-model-invocation: true` | D-RG8-06 |
| The settings apply to the session's own run | A `context: fork` skill or command applies them in its child | D-RG6-01, D-RG6-04 |
| No child gets the skill's effort | A fork's child gets it | D-RG6-04 |
| A child in pi's own process lacks limits because of pi-subagents | It is this project's own open work, except that a waiting fork's child has its limits | D-RG6-04, BACKLOG SAGAP-01 |

### Requirements Coverage

| Requirement | Source Plans | Status | Evidence |
| --- | --- | --- | --- |
| FMRUN-01 | 05-01, 05-05, 05-08 | SATISFIED | truth 1 |
| FMRUN-02 | 05-03, 05-04, 05-05, 05-06, 05-08 | SATISFIED, with the recorded exception | truth 2 |
| FMRUN-03 | 05-01, 05-02, 05-08 | SATISFIED | truth 3 |

No orphaned requirement for this phase.

**Closing states (REQUIREMENTS.md).** Read again in the third refresh.

- FMRUN-01 (states 1 + 2): supported. The row names the missing effort of a child that is no fork (`SKEFFCHILD-01`) and the alias of the `name` line that can change `effort` (D-RG17-11; read from the code, not run).
- FMRUN-02 (states 1 + 2): supported. The children without limits are now state 2. One imprecision: the row says D-RG5-07 records the agents of a pi-dynamic-workflows workflow too, and that decision names only pi-subagents' own children. The compatibility document records the workflow agents.
- FMRUN-03 (state 1): supported.

### Required Artifacts and Wiring

| Artifact | Status | Details |
| --- | --- | --- |
| `domain/run-settings.ts`, `domain/tool-list.ts`, `domain/skill-source-frontmatter.ts`, `domain/skill-tokens.ts`, `shared/frontmatter-repair.ts` | VERIFIED | the one reading of source frontmatter; staging calls `fillSkillSource` and `assertLimitsAndAgent` from `bridges/skills/stage.ts` and `bridges/commands/staged-command.ts` |
| `orchestrators/run-settings/*` | VERIFIED | record, entry, judge, rules, MCP, starts, child variable |
| `edge/run-settings.ts` | VERIFIED | each handler catches (NFR-2); `judgedToolCall` refuses when the judge throws |
| `index.ts` wiring | VERIFIED | `readChildLimits` 196, `createRunRecord` 206, `registerTypedRefusal` 256, `registerRunSettingsEarly` 261, `registerHooksBridge` 334, the four start registrations 574 to 599, `registerRunSettings` 605 |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| typed skill and command handlers | `record.expect`, then `message_start`, then the start | pending start keyed on the returned text | WIRED |
| `run_plugin_command`, read of a staged `SKILL.md` | `record.start` | `edge/command-tool.ts`, `edge/skill-read.ts` | WIRED |
| `agent_settled`, `before_agent_start`, `session_start` | `settle`, `runStarting`, `sessionStarted` | `edge/run-settings.ts` | WIRED |
| main Pi record | background child | `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`, `child-limits.ts` | WIRED |
| fork start | child's thinking level and limits | `run-fork.ts` `launchRules`, `childDefinition` | WIRED |
| early and late `tool_call` handlers | `createToolLimitJudge` | early before the hooks bridge, late after | WIRED |

### Divergences from Claude Code

Each one has a recorded decision or a named gap. The full list is "Where this extension departs" in `docs/research/claude-skill-run-settings.md`.

| Divergence | Covered by |
| --- | --- |
| An effort the model lacks goes down and never to `off`; with no lower level Pi chooses | D-RG5-02 |
| A level the user chooses during a run applies at the next model call; choosing the skill's own level is lost | D-RG5-02 |
| A skill the model reads starts at the read result; a limited call in the same message is not limited | D-RG5-05 |
| Refusal texts carry no `<tool_use_error>` tag, and `PostToolUseFailure` does not run after a refusal | D-RG5 rulings, Pi gap |
| An unreadable rule or shell call limits more than Claude Code | D-RG5-04 |
| `"[Read, Write, Bash]"` limits all three, where Claude Code limits only `Write` | D-RG5-04 |
| `Read # Write` beside a refused value limits only `Read`, where Claude Code also limits `Write` | D-RG17-09, AGTREPAIRSET-01 |
| Some calls to a user-configured server pass a per-server rule | D-RG17-06, OWNSERVERLIMIT-01 |
| The children named under FMRUN-02 above get no limits | D-RG5-07, SAGAP-01 |
| A child the model starts during the run gets no effort | SKEFFCHILD-01 |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` marker in `orchestrators/run-settings/`, `edge/run-settings.ts`, `domain/run-settings.ts`, `domain/tool-list.ts`, `domain/invocation-frontmatter.ts`, `domain/skill-source-frontmatter.ts`, `shared/frontmatter-repair.ts`, `index.ts`, or `bridges/hooks/if-field/` (grep, no match).

None in the second refresh. The sentence in `docs/skills-commands-compatibility.md` that said no child gets the skill's effort now says that only a fork does (line 222).

### Behavioral Spot-Checks

All runs on 2026-12-24 on this machine. Logs are in `/var/tmp/rg/reverify/5/`.

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Run record, judges, rules, child variable, handlers, effort words, install lines, tool list | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` on `test/orchestrators/run-settings/*.test.ts`, `test/edge/run-settings.test.ts`, `test/domain/{run-settings,invocation-frontmatter,tool-list}.test.ts` | 780 pass, 0 fail | PASS |
| Repair, staging, fork child, hook guard | same, `test/domain/skill-source-frontmatter.test.ts`, `test/shared/frontmatter-repair.test.ts`, `test/bridges/skills/stage.test.ts`, `test/bridges/commands/staged-command.test.ts`, `test/fork-child.test.ts`, `test/orchestrators/fork/hook-guard.test.ts` | 360 pass, 0 fail | PASS |
| The callers that start the settings | same, `test/orchestrators/{skill-invocation,command-invocation}.test.ts`, `test/edge/{skill-read,command-tool,skill-aliases,command-invocation}.test.ts` | 327 pass, 0 fail | PASS |
| The four phase feature files | `npm run test:cucumber:profile -- --profile adapter` on `run-effort.feature` and `run-tool-limits.feature` of `features/skill` and `features/slash-command` | 59 of 59 scenarios | PASS |
| Their `@mcp` scenarios | same files, `--profile builtin` | 2 of 2 scenarios | PASS |
| Install lines and refusals | `--profile adapter` on the two `frontmatter.feature` files | 35 of 35 scenarios | PASS |
| Fork effort and limits | `--profile adapter features/skill/fork.feature --name ...` | 3 of 3 scenarios | PASS |
| Full check | not re-run; logs of `222c0896` in `/home/acolomba/.claude/jobs/cfe5edaa/tmp/p17c/` | integration, static, unpaired, coverage exit 0; first cucumber run 1 failure (a 25-second limit in `features/marketplace/failure-messages.feature`, reported as passing in three repeats); second run 3459 adapter and 271 builtin scenarios passed | PASS (cited) |

### Probe Execution

No probe is declared by the phase. Step skipped.

### Human Verification Required

None.

### Advisory (New Scope, Unevidenced)

None.

## Gaps Summary

No gap. Items for the orchestrator and maintainer, none blocking:

1. The FMRUN-02 closing row cites D-RG5-07 for the agents of a pi-dynamic-workflows workflow, which that decision does not name.
2. Under `*` and `mcp__*`, the waiting fork's child is proven by unit tests only, with no scenario. The compatibility document says so.
3. RUNFIELDALIAS-01 (backlog, and D-RG17-11 in the uncommitted `PROJECT.md`): install compares only the limits and `agent` of a staged skill, so a YAML anchor on the `name` line can still change another field that decides how it runs. "No other run field" includes `effort`, which the row does not list; I did not run it. No published plugin with such a file is known.

## Questionable decisions

The decisions of this milestone were settled autonomously and most await the maintainer's review. This report approves none of them.

- A limited tool stays in the model's tool list and its call is refused (D-RG5-03).
- A rule or shell call that the code cannot read is refused, which is stricter than Claude Code (D-RG5-04).
- Reading a staged `SKILL.md` starts that skill's settings, even for another reason (D-RG5-05). Reading it through a link, or with `cat`, starts nothing.
- A background child gets the limits through one environment variable, which anything that runs Bash in the main Pi can see (D-RG5-07).
- Under pi-mcp-adapter, a limit on one of the user's own MCP servers is left with a known hole (D-RG17-06). Only `mcp__*` closes it.
- A broken frontmatter block is repaired so that a limit holds; a block that the repair cannot read still runs with no limit (D-RG17-09).

---

_Verified: 2026-12-24_
_Verifier: Claude (gsd-verifier)_
