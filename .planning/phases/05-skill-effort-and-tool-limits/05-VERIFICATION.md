---
phase: 05-skill-effort-and-tool-limits
verified: 2026-12-17T12:00:00Z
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
  - "extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/run-settings.ts"
  - "extensions/pi-claude-marketplace/domain/tool-list.ts"
  - "extensions/pi-claude-marketplace/edge/run-settings.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts"
  - "features/skill/run-effort.feature"
  - "features/skill/run-tool-limits.feature"
  - "features/slash-command/run-effort.feature"
  - "features/slash-command/run-tool-limits.feature"
covered_digest: "v4:sha256:51d2f02c8e8ab8cbf2e5704ed0d45c26da8aca1a011c5983d7f25531f1929510"
behavior_unverified: 0
overrides_applied: 0
gaps: []
deferred: []
---

# Phase 5: Skill Effort and Tool Limits Verification Report

**Phase Goal:** A skill or command whose frontmatter sets `effort` or `disallowed-tools` runs with that setting, and the session gets its own setting back on every way the run can end.
**Verified:** 2026-12-17 at code head `c9ca5691` (HEAD `081ecbd5` differs from it by three planning files only: REVIEW, REVIEW-DISPOSITION, SECURITY)
**Status:** passed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (the four roadmap criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A typed skill or command whose frontmatter sets `effort` runs at that level, and the session's own level is back when the run ends. The same holds when the model starts the command through `run_plugin_command` (FMRUN-01) | VERIFIED | Code: `domain/run-settings.ts` (`parseSkillEffort`, `runSettingsOf`: five effort words, `med`, trimmed, any case; anything else gives no setting). `edge/skill-aliases.ts:135` and `edge/command-invocation.ts:126` call `record.expect(text, settings)`; `edge/run-settings.ts` `message_start` calls `record.messageStarted`, which calls `start` in `orchestrators/run-settings/run-record.ts`: it sets the level through `pi.setThinkingLevel` after `thinkingLevelAtOrBelow` (down, never to `off`, R20). `edge/command-tool.ts:118` and `edge/skill-read.ts:58` call `record.start` for the two model paths. `settle` (from `agent_settled`) gives the level back only while the current level is the one the record set. Wiring in `index.ts`: `createRunRecord` line 158, `registerSkillAliases`, `registerCommandInvocation`, `registerSkillReadFill`, `registerCommandTool` take the record (lines 445 to 455), `registerRunSettings` last (461). Scenarios (all in the full check at `c9ca5691`, 2776 adapter and 255 builtin scenarios passed): "A typed skill with an effort runs each model call of its run at that thinking level", "A typed command with an effort ...", "The prompt after a skill with an effort runs at the session thinking level", "A command the model runs with run_plugin_command sets its effort from the next model call", "A skill the model reads sets its effort from the next model call", "A skill effort that the model lacks goes down to the nearest level it supports", "A typed skill with an effort leaves the level of a model that cannot think alone", "A skill body shows the effort of its own frontmatter". Red evidence per scenario is in the 05-01 SUMMARY (before the change, or by named mutation where the behavior held before). |
| 2 | While a skill or command with `disallowed-tools` runs, the model cannot call the named tools, under either MCP implementation. The tools are available again when the run ends (FMRUN-02) | VERIFIED | Code: `orchestrators/run-settings/limit-rules.ts` (`compileLimit`: Claude names to Pi tools by `CLAUDE_TO_PI_TOOL_NAMES`, MCP, `Agent`/`Task`, `Skill`, `Workflow`; an unreadable specifier limits the whole tool), `tool-limits.ts` (`createToolLimitJudge`: `early` before the hooks bridge for MCP, proxy, path rules; `late` after it for whole tools, command rules, `Agent`, `Skill`, `Workflow`, and the second pass on the hooks' rewrite), `mcp-limits.ts`, `start-limits.ts`, `domain/tool-list.ts` (`toolListEntries`: string or YAML list). `edge/run-settings.ts` `toolLimitHandler` judges while the record or the inherited value holds rules and refuses when the judge throws. `index.ts:167` registers the early handler before `registerHooksBridge` (line 236); line 461 registers the late one after it. The tool list is never changed, so nothing needs to be given back; `record.limits()` is empty after `close`. "Either implementation": `@mcp` scenario "A skill that limits an MCP tool has the call refused before its PreToolUse hooks" runs under the adapter and the builtin profile (cucumber.json: builtin runs `@mcp` and `@builtin-only` but not `@adapter-only`); the proxy scenarios are `@adapter-only` because only the adapter has a proxy. Other scenarios: "A skill that limits Write has its write call refused while write stays offered", "The limits of a skill end with its run", "A command typed or run with run_plugin_command refuses the tool it limits until its run ends", the command-rule, path-rule, `Agent`, `Agent(<type>)`, `Skill`, `Skill(<name>)`, `Workflow`, and background-child scenarios (28 in the skill feature). Run here: "A command typed or run with run_plugin_command refuses the tool it limits until its run ends" and "A background child refuses a tool that the run which started it limits" both pass (1 scenario, 0 failed). |
| 3 | The session gets its own settings back when a run finishes, is stopped with Escape, fails, or ends in a session switch. A compaction does not end a run. When one skill starts another, the last effort wins, the tool limits add up, and all of it ends with the run (D-RG5-01). A session that a user resumes after a crash keeps none of a skill's settings (FMRUN-03) | VERIFIED | Code: `run-record.ts` `settle` (`agent_settled`), `runStarting` (closes a record a failed run left open at the next `before_agent_start`), `sessionStarted` (drops the record and the variable, and heals from the last `claude-run-settings` entry only when the current level is still the recorded one), `modelSelected` (D-RG5-02), `start` (writes the open entry before it sets the level; limits are a `Set`, the last effort wins). `run-entry.ts` accepts two closed shapes and only the last entry. `edge/run-settings.ts` registers nothing on `agent_end`, `agent_before_settle`, `session_before_compact`, or `session_compact` (grep: only `agent_settled`, `message_start`, `before_agent_start`, `model_select`, `session_start`, `input`, `tool_call`). Scenarios: "The level comes back after the user stops the run of a skill with Escape" (run here, passes), "... after the run of a skill fails", "A skill level does not outlive a pi process killed during the run of the skill", "A model switch during the run of a skill still gives the session its level back", "A message queued during the run of a skill keeps its level", "A skill typed while a run goes on starts its level at its own message", "A Stop hook block keeps the level of the skill for the continued run", "A level the user chooses during the run of a skill stays after it", "A compaction during the run of a skill keeps the level and the limits of the skill", "Two skills of one run hold both limits at the later level until the user stops the run with Escape", "A new session started during the run of a skill has the session level and no limit of the skill". The session-switch scenario proves the behavior but does not guard our code (Pi gives the new session its level itself, 05-VALIDATION); the old session heals through its open entry when resumed. FMRUN-03 and criterion 3 carry the "last wins, limits add up" wording, replacing "nested skills restore in order" (D-RG5-01 records the ruling). |
| 4 | Install no longer warns that `effort` or `disallowed-tools` is dropped, and each behavior has a cucumber scenario that fails without the change | VERIFIED | `domain/invocation-frontmatter.ts` (`invocationFieldWarnings`): the dropped list no longer holds the two fields; a non-effort `effort` value gives `[<source>] unknown effort value <value> -- the session's thinking level applies` (`shownEffort`, hidden characters shown by code point). Unit: `invocation-frontmatter.test.ts` 27 of 27 pass here. Scenarios in `features/skill/frontmatter.feature` and `features/slash-command/frontmatter.feature`. Red evidence: 05-01 to 05-07 SUMMARY "Red evidence" tables (a red run before the change, or a named one-line mutation where the behavior held before; 05-VALIDATION's audit shows seven added cases each red when its source line was broken, one exception stated). |

**Score:** 4/4 truths verified. 0 present-but-behavior-unverified: every behavior-dependent truth (restore on each end, order of refusal against the hooks, ending with the run) has a passing scenario in the full check log and the named ones run here.

### Requirements Coverage

| Requirement | Source Plans | Status | Evidence |
| --- | --- | --- | --- |
| FMRUN-01 | 05-01, 05-05, 05-08 | SATISFIED | truth 1 |
| FMRUN-02 | 05-03, 05-04, 05-05, 05-06, 05-08 | SATISFIED | truth 2 |
| FMRUN-03 | 05-01, 05-02, 05-08 | SATISFIED | truth 3; the requirement text was changed to the recorded D-RG5-01 rule |

No orphaned requirement: REQUIREMENTS.md maps exactly FMRUN-01, FMRUN-02, FMRUN-03 to Phase 5 and marks them Complete. FMRUN-08 maps to Phase 17 and is only partly served here (install, D-RG5-06), as the roadmap says.

### Required Artifacts and Wiring

| Artifact | Status | Details |
| --- | --- | --- |
| `domain/run-settings.ts`, `domain/tool-list.ts` | VERIFIED | read in full; lifted from `bridges/agents/convert.ts`; used by the record, the frontmatter, and the judges |
| `orchestrators/run-settings/run-record.ts` (284 lines) | VERIFIED | read in full; `run-record.test.ts` 62 of 62 pass |
| `orchestrators/run-settings/run-entry.ts` | VERIFIED | read in full; typebox-closed shapes, last entry only |
| `orchestrators/run-settings/tool-limits.ts`, `limit-rules.ts`, `mcp-limits.ts`, `start-limits.ts` | VERIFIED | `tool-limits` and `limit-rules` read in full; units pass here: tool-limits 103, mcp-limits 57, start-limits 191, limit-rules 26 |
| `orchestrators/run-settings/child-limits.ts` | VERIFIED | read in full; size check before parse, three cases (none, rules, unreadable); 16 of 16 pass |
| `edge/run-settings.ts` | VERIFIED | read in full; each handler catches (NFR-2), `toolLimitHandler` refuses when the judge throws; 34 of 34 pass |
| `index.ts` wiring | VERIFIED | `isSubagentChild` gates `readChildLimits` (line 153); record, name cache, and judge are created once; early registration at 167 precedes `registerHooksBridge` (236); late registration at 461 follows the bridge |
| Documents | VERIFIED | `docs/skills-commands-compatibility.md` "Effort and tool limits" read in full and checked against the code (tool name table, `Glob` to `find`, early and late order, the rewrite text, the child lane and its exclusions); `docs/hooks-compatibility.md` line 35; `docs/env-vars.md` line 253; `docs/research/claude-skill-run-settings.md` exists with no machine path (one `../home/keys/a` table row is a test path, not a machine path); PROJECT.md rows D-RG5-01 to D-RG5-07 and BACKLOG `SKEFFCHILD-01` exist |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| `edge/skill-aliases.ts`, `edge/command-invocation.ts` | `record.expect` then `message_start` then `record.start` | pending start keyed on the returned text | WIRED |
| `edge/command-tool.ts`, `edge/skill-read.ts` | `record.start` | result of `run_plugin_command`, read of a staged `SKILL.md` | WIRED |
| `agent_settled`, `before_agent_start`, `session_start` | `record.settle`, `runStarting`, `sessionStarted` | `edge/run-settings.ts` | WIRED |
| main Pi record | background child | `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` written by `writeChildLimits`, read by `readChildLimits` only under `PI_SUBAGENT_CHILD=1` | WIRED |
| early and late `tool_call` handlers | `createToolLimitJudge` | one judge per load; early before the hooks bridge, late after | WIRED |

### Divergences from Claude Code

Each one has a recorded decision or a named gap.

| Divergence | Covered by |
| --- | --- |
| Nested skills: last effort wins and limits add up, with no restore in between | not a divergence: Claude Code does the same; the old FMRUN-03 text was wrong and D-RG5-01 replaces it |
| An effort the model lacks goes down and never to `off`; Claude Code goes down to its highest level, Pi without a lower level picks itself | D-RG5-02, R3, R20 |
| A level the user chooses during a run applies at the next model call, not the next turn; choosing the skill's own level is lost | D-RG5-02, R12 (documented) |
| A skill that the model reads starts at the read result, for any read of the file; a limited call in the same message is not limited | D-RG5-05, R13 (documented) |
| Refusal texts carry no `<tool_use_error>` tag | R23 (documented) |
| `PostToolUseFailure` does not run after an `Agent(<type>)` refusal | R7, Pi gap (a blocked call has no result event), documented in the hooks doc |
| An unreadable rule or an unclosed `Bash(` limits the whole tool where Claude Code limits nothing; an unreadable shell call is refused | D-RG5-04, documented; tmp items 5.34 and 5.49 |
| `Workflow(<name>)` limits every workflow | D-RG5-04, documented (the specifier reading is not known) |
| Agents inside a pi-dynamic-workflows workflow, a child in pi's own process, a child with an `extensions` list, and a remote child get no limits | SAGAP-01 and D-RG5-07 for in-process children; the rest named in "Children" of the compatibility document |
| No child gets the skill's effort | `SKEFFCHILD-01` (own open item, BACKLOG) |
| A `SKILL.md` read through a link, another letter case, or `cat` starts nothing | documented as such; R1-IN-05 disposed by the document |
| A user agent's `aliases` and `package` names do not match `Agent(<type>)` | Pi gap (pi-subagents' list is not visible), documented |
| A search inside a limited folder is not refused | documented as unknown upstream |

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` marker in `orchestrators/run-settings/`, `edge/run-settings.ts`, `domain/run-settings.ts`, `domain/tool-list.ts`, `domain/invocation-frontmatter.ts`, or `bridges/hooks/if-field/` (grep, no match). No stub: every artifact read has real logic and a caller. 05-SECURITY.md: `threats_open: 0`, six accepted risks (AR-05-01 to AR-05-06). 05-REVIEW-DISPOSITION.md: 38 findings of four passes, all fixed (two by document).

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Run record, ends, heal, variable | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/run-settings/run-record.test.ts` | 62 pass, 0 fail | PASS |
| Handlers and fail-closed | same, `test/edge/run-settings.test.ts` | 34 pass, 0 fail | PASS |
| Judge | same, `tool-limits.test.ts` | 103 pass, 0 fail | PASS |
| MCP, proxy | same, `mcp-limits.test.ts` | 57 pass, 0 fail | PASS |
| Agent, Skill, Workflow | same, `start-limits.test.ts` | 191 pass, 0 fail | PASS |
| Rules | same, `limit-rules.test.ts` | 26 pass, 0 fail | PASS |
| Child variable | same, `child-limits.test.ts` | 16 pass, 0 fail | PASS |
| Effort words | same, `test/domain/run-settings.test.ts` | 30 pass, 0 fail | PASS |
| Install lines | same, `test/domain/invocation-frontmatter.test.ts` | 27 pass, 0 fail | PASS |
| Escape restores the level | `npx cucumber-js --profile adapter --name '^The level comes back after the user stops the run of a skill with Escape$'` | 1 scenario passed | PASS |
| Command limit through typed and tool paths | `... '^A command typed or run with run_plugin_command refuses the tool it limits until its run ends$'` | 1 scenario passed | PASS |
| Background child inherits limits | `... '^A background child refuses a tool that the run which started it limits$'` | 1 scenario passed | PASS |
| Full check | not re-run; log `check-05-final3.log` read to its end | `CHECK_EXIT=0`, adapter 2776 of 2776, builtin 255 of 255, 436 direct coverage records, at `c9ca5691` | PASS (cited) |

### Probe Execution

No probe is declared by the phase. Step skipped.

### Human Verification Required

None. Every behavior has a test or a reading. The decisions D-RG5-01 to D-RG5-07 wait for the maintainer's review, which is no verification item.

## Gaps Summary

No gap. Items for the orchestrator and maintainer, none blocking:

1. `.planning/ROADMAP.md` line 135 still shows Phase 5 as `[ ]` although its plans are `8/8` and checked; the phase-complete step sets it.
2. A foreground child and an in-process workflow child get no tool limit (SAGAP-01). The Phase 5 documents say this is a pi-subagents gap. The uncommitted decision list (`tmp/runtime-gaps-questionable-decisions.md`, item 6.7) says Phase 6 found a lane and corrects it; plan 06-03 carries the work. This is a correct deferral with a carrier, and the Phase 5 text is true at this code head.
3. Item 5.18 of that uncommitted list says a session switch and a compaction have no scenario. Both have one now. The list is stale on that item; no committed document says it.
4. The fourth review pass found two warnings in the new shell reader and no fifth pass followed. The fixes follow 114 recorded verdicts of Claude Code 2.1.348 held by unit tests, and the orchestrator read them. Residual risk, not a gap.

## Questionable decisions

In plain words, for the maintainer's review (they are the D-RG5 rows and rulings, all settled autonomously):

- A limited tool stays in the model's tool list and its call is refused, instead of hiding the tool (D-RG5-03). This follows Claude Code for built-in tools.
- A rule the code cannot read, such as an unclosed `Bash(`, forbids the whole tool, where Claude Code forbids nothing. A shell call whose text cannot be read is also refused under any command limit. This is stricter than upstream on purpose (D-RG5-04).
- `Workflow(<name>)` forbids every workflow, because the way Claude Code reads the name is unknown.
- Reading any staged `SKILL.md` starts that skill's settings, even if the model read it for another reason (D-RG5-05). Reading it through a link, or with `cat`, starts nothing.
- A background subagent gets the run's tool limits through one environment variable, and refuses every call if it cannot read the variable (D-RG5-07). Anything that runs Bash in the main Pi can see that variable.
- No subagent gets the skill's effort (`SKEFFCHILD-01`).
- A user's thinking-level choice during a run stays, except choosing the skill's own level, which is lost at the end.
- The shell reader copies Claude Code's blind spots, for example `R=rm; (R=ls); $R a` is not seen, and a `bash -c` script is read only when it deletes files. The hooks that use an `if` on a command now run less often than in the last release, as in Claude Code.
- `Agent(<type>)` forbids every `schedule.create` and a `refine` under `Agent(reviewer)`. A whole `Agent` limit refuses any pi-subagents action it does not know yet.
- The refusal texts omit Claude Code's `<tool_use_error>` tag, and an effort install warning in our own words is new.

---

_Verified: 2026-12-17_
_Verifier: Claude (gsd-verifier)_
