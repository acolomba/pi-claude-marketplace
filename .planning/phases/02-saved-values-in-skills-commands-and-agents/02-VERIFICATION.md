---
phase: 02-saved-values-in-skills-commands-and-agents
verified: 2026-12-26T23:35:39Z
status: passed
score: 11/11 must-haves verified
covered_files: [".planning/phases/02-saved-values-in-skills-commands-and-agents/02-01-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-01-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-02-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-02-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-03-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-03-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-04-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-04-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-05-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-05-SUMMARY.md", "CHANGELOG.md", "docs/agents-compatibility.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/agents/convert.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts", "extensions/pi-claude-marketplace/bridges/agents/index.ts", "extensions/pi-claude-marketplace/bridges/agents/option-body.ts", "extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts", "extensions/pi-claude-marketplace/bridges/agents/stage.ts", "extensions/pi-claude-marketplace/bridges/agents/types.ts", "extensions/pi-claude-marketplace/bridges/commands/stage.ts", "extensions/pi-claude-marketplace/bridges/commands/staged-command.ts", "extensions/pi-claude-marketplace/bridges/commands/types.ts", "extensions/pi-claude-marketplace/bridges/hooks/start-error.ts", "extensions/pi-claude-marketplace/bridges/skills/stage.ts", "extensions/pi-claude-marketplace/bridges/skills/types.ts", "extensions/pi-claude-marketplace/domain/argument-substitution.ts", "extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts", "extensions/pi-claude-marketplace/domain/context-injection.ts", "extensions/pi-claude-marketplace/domain/file-mentions.ts", "extensions/pi-claude-marketplace/domain/option-fill.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/command-invocation.ts", "extensions/pi-claude-marketplace/edge/command-tool.ts", "extensions/pi-claude-marketplace/edge/skill-aliases.ts", "extensions/pi-claude-marketplace/edge/skill-read.ts", "extensions/pi-claude-marketplace/index.ts", "extensions/pi-claude-marketplace/orchestrators/command-invocation.ts", "extensions/pi-claude-marketplace/orchestrators/content-fill.ts", "extensions/pi-claude-marketplace/orchestrators/content-options.ts", "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts", "extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts", "extensions/pi-claude-marketplace/persistence/agents-index-schema.ts", "extensions/pi-claude-marketplace/shared/errors-bridges.ts", "extensions/pi-claude-marketplace/shared/vars.ts", "features/agent/options.feature", "features/hook/tool-use.feature", "features/lib/real-subagent-child.ts", "features/lib/subagent-launch-stand-in.ts", "features/plugin/options.feature", "features/skill/fork.feature", "features/skill/model-reads.feature", "features/skill/options.feature", "features/skill/run-tool-limits.feature", "features/slash-command/fork-background.feature", "features/slash-command/fork.feature", "features/slash-command/model-runs.feature", "features/slash-command/options.feature", "features/slash-command/run-tool-limits.feature", "features/step_definitions/agent/listing.steps.ts", "features/step_definitions/hook/tool-use.steps.ts", "features/step_definitions/session.steps.ts", "features/step_definitions/skill/aliases.steps.ts", "features/step_definitions/skill/fork.steps.ts", "features/support/world.ts", "test/bridges/agents/agent-grant-seeds.ts", "test/bridges/agents/convert.test.ts", "test/bridges/agents/grant-forms.test.ts", "test/bridges/agents/grant-rewrite.test.ts", "test/bridges/agents/index.test.ts", "test/bridges/agents/option-body.test.ts", "test/bridges/agents/skill-preload.test.ts", "test/bridges/agents/stage.test.ts", "test/bridges/commands/stage.test.ts", "test/bridges/commands/staged-command.test.ts", "test/bridges/commands/types.test.ts", "test/bridges/skills/stage.test.ts", "test/bridges/skills/types.test.ts", "test/domain/argument-substitution.test.ts", "test/domain/components/hooks/builtin-mcp-tool-names.test.ts", "test/domain/context-injection.test.ts", "test/domain/file-mentions.test.ts", "test/domain/option-fill.test.ts", "test/domain/skill-source-frontmatter.test.ts", "test/edge/command-tool.test.ts", "test/edge/skill-aliases.test.ts", "test/edge/skill-read.test.ts", "test/index.test.ts", "test/orchestrators/command-invocation.test.ts", "test/orchestrators/content-fill.test.ts", "test/orchestrators/content-options.test.ts", "test/orchestrators/fork/run-fork.test.ts", "test/orchestrators/mcp/agent-grants-step.test.ts", "test/orchestrators/mention-attachments.test.ts", "test/orchestrators/plugin/enable-disable.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/reinstall-flow.test.ts", "test/orchestrators/plugin/update-flow.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/run-settings/mcp-limits.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/orchestrators/skill-invocation.test.ts", "test/persistence/agents-index-io.test.ts", "test/persistence/agents-index-schema.test.ts", "test/shared/errors-bridges.test.ts", "test/shared/vars.test.ts"]
covered_digest: "v4:sha256:8883fd94b59999fb8cef0a2cfd5a0142870bcbeab090d8a533370823e1f83010"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 15
---

# Phase 2: Saved Values in Skills, Commands, and Agents Verification Report

**Phase Goal:** A plugin's skills, commands, and agents show a saved value as plain text, and every component follows a changed value after `/reload`.
**Verified:** 2026-12-26T23:35:39Z
**Status:** passed, complete with 15 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** No, initial verification

## Goal Achievement

The goal holds. Saved values with commands, references, marks, `$` forms and non-ASCII text reached the model or the child unchanged on every start that was tried, and no command in them ran. After a changed value and one `/reload`, all five component kinds used the new value under both MCP implementations.

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (OPTUSE-02): a typed skill, a typed command, a skill that the model reads, and a plugin agent show the saved value where the content holds `${user_config.KEY}`; a sensitive option shows Claude Code's placeholder | VERIFIED | `domain/option-fill.ts` puts the placeholder before every refusal; `orchestrators/content-fill.ts`, `skill-invocation.ts`, `command-invocation.ts`, `bridges/agents/option-body.ts` are wired from `index.ts`. Own probe: all lanes showed the value. Scenarios at `features/skill/options.feature:7`, `features/skill/model-reads.feature:220`, `features/agent/options.feature` |
| 2 | SC2 (OPTUSE-03): `$ARGUMENTS`, `$1`, `${CLAUDE_PLUGIN_ROOT}`, or a `` !`cmd` `` in a saved value reaches the model letter for letter, and the command does not run, on every start of a skill, a command, or an agent | VERIFIED | Own probe on typed skill, alias, typed command, whole and partial model read, `run_plugin_command`, skill fork, command fork, agent body, and preloaded skill: 48 occurrences equal code point for code point, no marker file. Own background-fork probe with a real child: `{previous}` variants unchanged |
| 3 | SC3 (OPTUSE-05): after `configure` or a hand edit and `/reload`, hooks, MCP servers, skills, commands, and agents use the new value, with no reinstall and no restart | VERIFIED | `features/plugin/options.feature:589` and `:669` passed here under the `adapter` and `builtin` profiles. Own probe: an agent file followed two, three, removal (reference again), five, disable and enable, reinstall, and then eight; a project-scope agent followed a hand edit |
| 4 | SC4: each behavior has a cucumber scenario that fails without the change | VERIFIED | The 44 scenarios that the phase added or renamed ran against the `extensions/` tree of `9f2f8139`: 39 failed. The 5 that passed guard behavior that must not change (user-edited agent file, agent back to the reference, default after reinstall, unset option in a command, limit with a `#`) |
| 5 | D-PO2-03: the author's command gets the value as it is; `$(`, a backtick, or a line end stops the start; a failed command shows the author's text and no output | VERIFIED | `domain/option-fill.ts`, `domain/context-injection.ts`; `features/skill/options.feature:248`, `:290`, `:381` |
| 6 | D-PO2-04: a value with `@path` attaches the file, stays as text, and no debug line holds the path | VERIFIED | `orchestrators/mention-attachments.ts`; `features/skill/options.feature:534` and its unit tests |
| 7 | D-PO2-06: no frontmatter field takes a value; a limit that names an option limits nothing; a path value that would change keys, limits, or agent still refuses | VERIFIED | The stage fill is `substituteClaudeVars` with paths only (no caller of `substituteClaudeContent` is left); `features/slash-command/run-tool-limits.feature:127`, `:170`, `features/skill/options.feature:695`; stage unit tests |
| 8 | D-PO2-07: a skill or command with a refused or unreadable option does not start and says why; an agent keeps the reference | VERIFIED | `orchestrators/content-fill.ts` judges the whole content; `features/skill/options.feature:333`, `features/skill/model-reads.feature:264`, `features/slash-command/model-runs.feature:255`, `features/agent/options.feature` |
| 9 | D-PO2-05: the agent file is written again only when the body changed, a user-edited body stays, an untrusted project and a background child are left alone | VERIFIED | `bridges/agents/grant-rewrite.ts`, `option-body.ts`, `orchestrators/mcp/agent-grants-step.ts`; unit tests; `features/agent/options.feature` |
| 10 | D-PO2-08: content that release 0.24.0 staged follows the saved value after one reinstall | VERIFIED | `features/skill/options.feature:636`, which failed against the old source |
| 11 | Plan 02-05: the documents state the rules and the differences from Claude Code; `PROJECT.md` holds D-PO2-01 to D-PO2-08 and each amended row names them; cited lines are scenario titles | VERIFIED | Read `docs/env-vars.md`, `docs/skills-commands-compatibility.md`, `docs/agents-compatibility.md`; the amended rows name the new ones; all 68 line references that the phase added or changed in `docs/` and `PROJECT.md` point at a `Scenario` line |

**Score:** 11/11 truths verified (0 present, behavior-unverified)

### Required Artifacts

`gsd-tools query verify.artifacts` on the five plans: 6/6, 5/5, 5/5, 6/6, 5/5 passed. The central new modules (`domain/option-fill.ts`, `orchestrators/content-options.ts`, `orchestrators/content-fill.ts`, `bridges/agents/option-body.ts`) are substantive and imported.

### Key Link Verification

`gsd-tools query verify.key-links` on the five plans: 5/5, 4/4, 4/4, 3/3, 4/4 verified. `contentOptions.load` runs in `resources_discover`, `followAfter` wraps the foreground and background update runs, and the agent step runs in `session_start`.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `orchestrators/content-options.ts` | option values of a skill or command | user `claude-plugins.json` through `readSavedOptions`, joined by `recordedOptionsOf` | Yes (probe values reached the model) | FLOWING |
| `bridges/agents/grant-rewrite.ts` | agent body | index template plus the same values | Yes (probe files changed per edit) | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| New value for all five kinds | `npx cucumber-js --profile adapter --name 'every part of a plugin uses the new value'` | 2 scenarios, 46 steps passed | PASS |
| Same, built-in MCP | the same with `--profile builtin` | 2 scenarios, 46 steps passed | PASS |
| Values with commands and references, per lane | throwaway feature files in the scratchpad | actual texts equal the saved text; no marker file | PASS |
| Repeated agent changes; project scope | throwaway feature files | passed; project agent file held the new value | PASS |

The complete `npm run check` ran on `d50013b` with exit 0 (3682 adapter and 295 builtin scenarios, 516 direct coverage records). `git diff --stat d50013b -- . ':!.planning'` shows only one sentence in `docs/skills-commands-compatibility.md`, so the result is reused under the local-verification policy.

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Prohibitions

All are judgment tier. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**.

| Plan | Prohibition (short) | Verdict | Basis |
| --- | --- | --- | --- |
| 02-01 | A command in a saved value never runs at a typed start | held | marks with a random token; own probe |
| 02-01 | No message, debug line, or test title repeats a saved value | held | the four new error classes carry the key and a reason; debug lines carry a name or a cause; test titles read |
| 02-01 | Model text never holds a sensitive value | held | `chooseOption` order; unit and scenario |
| 02-01 | A typed start never uses a value saved after the last load, unless the record changed | held | `currentValues` by `updatedAt`; `features/skill/options.feature:423` |
| 02-02 | A refused read starts no settings, hooks, or fork | held | `edge/skill-read.ts`; `features/skill/model-reads.feature:264` |
| 02-02 | A child of Pi's own process never gets untrusted project values | held | `projectScopeLoads` with the main session's trust; unit test |
| 02-02 | Text that a hook wrote in place of a read is never filled | held | D-CF5-11 path; unit tests |
| 02-03 | No rewrite of a user-edited body, none outside the agents folder | held | hash test and `assertRowContained`; scenario and unit |
| 02-03 | An agent file never holds a sensitive value | held | `fillAgentOptions` uses the same order; unit |
| 02-03 | No rewrite in an untrusted project or a background child | held | `agentGrantsStep` returns early; unit |
| 02-04 | A load never rewrites a staged skill or command | held | only the agent step writes, under `agentsDir` |
| 02-04 | A path value never changes keys, limits, or agent without a refusal | held | unchanged D-RG17-09 checks; stage tests |
| 02-04 | A staged file never holds a saved value | held | the stage has no option input |
| 02-05 | No document promises a behavior that nothing shows | held | claims sampled; unit-only proofs are listed as such |
| 02-05 | No point of the "Not verified" list is shown as Claude Code's behavior | held | list compared; see the first note below |

### Requirements Coverage

| Requirement | Source plans | Status | Evidence |
| --- | --- | --- | --- |
| OPTUSE-02 | 02-01, 02-02, 02-03, 02-04, 02-05 | SATISFIED | truths 1, 7 |
| OPTUSE-03 | 02-01, 02-02, 02-03, 02-04, 02-05 | SATISFIED | truths 2, 5 |
| OPTUSE-05 | 02-01, 02-03, 02-04, 02-05 | SATISFIED | truths 3, 10 |

`REQUIREMENTS.md` maps only these three IDs to Phase 2. No ID is orphaned. They still read "Pending" there.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in added lines. No new `eslint-disable`, `fallow-ignore`, or `console` call in `extensions/`. No package or gate configuration changed.

### Notes (not blocking)

| Item | Severity | Detail |
| --- | --- | --- |
| `docs/skills-commands-compatibility.md`, "An option value inside a command" | Info | "as in Claude Code" covers a backtick too, but `docs/research/claude-plugin-options.md` section D3 records the refusal only for `$(…)` and a line break |
| Agent rewrite and a held scope lock | Info | When another process holds the lock at `session_start`, the step skips with a debug line only (T-02-22), so the agent keeps the old value until the next `/reload`. `docs/agents-compatibility.md` does not say this. Read from the code, not probed |
| AR-02-15 | Info | Two narrow interrupted-swap cases can leave an old non-secret value in an agent file until a reinstall (accepted in `02-SECURITY.md`) |

### Human Verification Required

None. Each must-have can be shown by a command or by reading.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-26T23:35:39Z_
_Verifier: Claude (gsd-verifier)_
