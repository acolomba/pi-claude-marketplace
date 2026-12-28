---
phase: 02-saved-values-in-skills-commands-and-agents
verified: 2026-12-28T18:18:02Z
status: passed
score: 11/11 must-haves verified
covered_files: [".planning/phases/02-saved-values-in-skills-commands-and-agents/02-01-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-01-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-02-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-02-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-03-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-03-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-04-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-04-SUMMARY.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-05-PLAN.md", ".planning/phases/02-saved-values-in-skills-commands-and-agents/02-05-SUMMARY.md", "CHANGELOG.md", "docs/agents-compatibility.md", "docs/env-vars.md", "docs/hooks-compatibility.md", "docs/mcp-compatibility.md", "docs/output-catalog.md", "docs/skills-commands-compatibility.md", "extensions/pi-claude-marketplace/bridges/agents/convert.ts", "extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts", "extensions/pi-claude-marketplace/bridges/agents/index.ts", "extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts", "extensions/pi-claude-marketplace/bridges/agents/option-body.ts", "extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts", "extensions/pi-claude-marketplace/bridges/agents/stage.ts", "extensions/pi-claude-marketplace/bridges/agents/types.ts", "extensions/pi-claude-marketplace/bridges/commands/stage.ts", "extensions/pi-claude-marketplace/bridges/commands/staged-command.ts", "extensions/pi-claude-marketplace/bridges/commands/types.ts", "extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/start-error.ts", "extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts", "extensions/pi-claude-marketplace/bridges/skills/stage.ts", "extensions/pi-claude-marketplace/bridges/skills/types.ts", "extensions/pi-claude-marketplace/domain/argument-substitution.ts", "extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts", "extensions/pi-claude-marketplace/domain/context-injection.ts", "extensions/pi-claude-marketplace/domain/file-mentions.ts", "extensions/pi-claude-marketplace/domain/option-fill.ts", "extensions/pi-claude-marketplace/domain/option-stores.ts", "extensions/pi-claude-marketplace/domain/option-values.ts", "extensions/pi-claude-marketplace/domain/source-identity.ts", "extensions/pi-claude-marketplace/domain/user-config.ts", "extensions/pi-claude-marketplace/edge/command-invocation.ts", "extensions/pi-claude-marketplace/edge/command-tool.ts", "extensions/pi-claude-marketplace/edge/skill-aliases.ts", "extensions/pi-claude-marketplace/edge/skill-read.ts", "extensions/pi-claude-marketplace/index.ts", "extensions/pi-claude-marketplace/orchestrators/command-invocation.ts", "extensions/pi-claude-marketplace/orchestrators/content-fill.ts", "extensions/pi-claude-marketplace/orchestrators/content-options.ts", "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts", "extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts", "extensions/pi-claude-marketplace/orchestrators/mention-attachments.ts", "extensions/pi-claude-marketplace/orchestrators/plugin-options.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts", "extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts", "extensions/pi-claude-marketplace/orchestrators/secret-values.ts", "extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts", "extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts", "extensions/pi-claude-marketplace/persistence/agents-index-schema.ts", "extensions/pi-claude-marketplace/persistence/option-owner.ts", "extensions/pi-claude-marketplace/persistence/saved-options.ts", "extensions/pi-claude-marketplace/persistence/scope-roots.ts", "extensions/pi-claude-marketplace/persistence/secrets-io.ts", "extensions/pi-claude-marketplace/shared/errors-bridges.ts", "extensions/pi-claude-marketplace/shared/option-remedies.ts", "extensions/pi-claude-marketplace/shared/vars.ts", "features/agent/options.feature", "features/hook/foreground-children.feature", "features/hook/mcp-entry-tools.feature", "features/hook/mcp-reached-tools.feature", "features/hook/mcp-tool-names.feature", "features/hook/options.feature", "features/hook/tool-use.feature", "features/lib/mcp-implementation.ts", "features/lib/real-subagent-child.ts", "features/lib/subagent-launch-stand-in.ts", "features/mcp-server/agent-grants.feature", "features/mcp-server/secrets.feature", "features/plugin/options.feature", "features/plugin/secrets.feature", "features/plugin/shared-scope-roots-components.feature", "features/skill/fork.feature", "features/skill/model-reads.feature", "features/skill/options.feature", "features/skill/run-tool-limits.feature", "features/slash-command/fork-background.feature", "features/slash-command/fork.feature", "features/slash-command/model-runs.feature", "features/slash-command/options.feature", "features/slash-command/run-tool-limits.feature", "features/step_definitions/agent/listing.steps.ts", "features/step_definitions/hook/mcp-tool-hooks.steps.ts", "features/step_definitions/hook/tool-use.steps.ts", "features/step_definitions/mcp-implementation.steps.ts", "features/step_definitions/session.steps.ts", "features/step_definitions/skill/aliases.steps.ts", "features/step_definitions/skill/fork.steps.ts", "features/support/world.ts", "test/bridges/agents/agent-grant-seeds.ts", "test/bridges/agents/convert.test.ts", "test/bridges/agents/grant-forms.test.ts", "test/bridges/agents/grant-rewrite.test.ts", "test/bridges/agents/index.test.ts", "test/bridges/agents/memory-grants.test.ts", "test/bridges/agents/option-body.test.ts", "test/bridges/agents/skill-preload.test.ts", "test/bridges/agents/stage.test.ts", "test/bridges/commands/stage.test.ts", "test/bridges/commands/staged-command.test.ts", "test/bridges/commands/types.test.ts", "test/bridges/hooks/child-lane.test.ts", "test/bridges/hooks/event-router.test.ts", "test/bridges/mcp/option-withhold.test.ts", "test/bridges/skills/stage.test.ts", "test/bridges/skills/types.test.ts", "test/domain/argument-substitution.test.ts", "test/domain/components/hooks/builtin-mcp-tool-names.test.ts", "test/domain/context-injection.test.ts", "test/domain/file-mentions.test.ts", "test/domain/option-fill.test.ts", "test/domain/option-stores.test.ts", "test/domain/option-values.test.ts", "test/domain/skill-source-frontmatter.test.ts", "test/domain/source-identity.test.ts", "test/edge/command-tool.test.ts", "test/edge/skill-aliases.test.ts", "test/edge/skill-read.test.ts", "test/index.test.ts", "test/orchestrators/command-invocation.test.ts", "test/orchestrators/content-fill.test.ts", "test/orchestrators/content-options.test.ts", "test/orchestrators/fork/run-fork.test.ts", "test/orchestrators/mcp/agent-grants-step.test.ts", "test/orchestrators/mention-attachments.test.ts", "test/orchestrators/plugin-options.test.ts", "test/orchestrators/plugin/enable-disable.test.ts", "test/orchestrators/plugin/install-outcome.test.ts", "test/orchestrators/plugin/reinstall-flow.test.ts", "test/orchestrators/plugin/update-flow.test.ts", "test/orchestrators/plugin/update-swap.test.ts", "test/orchestrators/reconcile/option-withhold.test.ts", "test/orchestrators/run-settings/mcp-limits.test.ts", "test/orchestrators/secret-values.test.ts", "test/orchestrators/skill-hooks.test.ts", "test/orchestrators/skill-invocation.test.ts", "test/persistence/agents-index-io.test.ts", "test/persistence/agents-index-schema.test.ts", "test/persistence/option-owner.test.ts", "test/persistence/saved-options.test.ts", "test/persistence/scope-roots.test.ts", "test/persistence/secrets-io.test.ts", "test/shared/errors-bridges.test.ts", "test/shared/option-remedies.test.ts", "test/shared/vars.test.ts"]
covered_digest: "v5:sha256:16a594334ec1ab2d03e67691d230e7db25e1e4ab44f8631ba40bf181ec5225da"
behavior_unverified: 0
overrides_applied: 0
flagged_prohibitions: 15
re_verification:
  previous_status: passed
  previous_score: 11/11
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 2: Saved Values in Skills, Commands, and Agents Verification Report

**Verified:** 2026-12-28T18:18:02Z at `a6875744e`. The evidence below from the previous run still applies except where this review updates it.

The content substitution and agent writers did not change after the audit. The shared-store skill scenario exercises the changed skill-hook lookup in an untrusted project. The hook runs from the one store that loads.

The full `npm run check` passed at `37f59de8` before the handoff. Only Markdown changed since then.

**Phase Goal:** A plugin's skills, commands, and agents show a saved value as plain text, and every component follows a changed value after `/reload`.
**Previous verification:** 2026-12-28T15:35:00Z
**Status:** passed, complete with 15 flagged prohibitions (unverified-prohibition, human review recommended)
**Re-verification:** Yes, regression check at `110f2d6b`, after Phases 3 to 6 changed 75 of the covered files since the report of 2026-12-26 (`224304d9`)

## Goal Achievement

The goal still holds. Each must-have of the last report was found again in today's code and in a scenario that passes today. No scenario of this phase was removed. Later phases added two rules on top: a skill or command that needs an unset required option does not start (D-PO3-04), and a value from the secrets file gives the fixed text of a sensitive option (D-PO4-04).

### Observable Truths

| # | Truth | Status | Evidence in today's code |
| --- | --- | --- | --- |
| 1 | SC1 (OPTUSE-02): a typed skill, a typed command, a skill that the model reads, and a plugin agent show the saved value where the content holds `${user_config.KEY}`; a sensitive option shows Claude Code's placeholder | VERIFIED | `chooseOption` in `domain/option-fill.ts` puts the placeholder before every refusal; `content-fill.ts`, `skill-invocation.ts`, `command-invocation.ts`, `edge/skill-read.ts`, and `bridges/agents/option-body.ts` are wired from `index.ts`. `features/skill/options.feature:7`, `:205`, `:843`; `features/skill/model-reads.feature:220`; `features/slash-command/options.feature:43`; `features/agent/options.feature:57` |
| 2 | SC2 (OPTUSE-03): `$ARGUMENTS`, `$1`, `${CLAUDE_PLUGIN_ROOT}`, or a `` !`cmd` `` in a saved value reaches the model letter for letter, and the command does not run, on every start of a skill, a command, or an agent | VERIFIED | The marks with a random token are filled after every other step. "letter for letter" scenarios for each lane: typed skill and command, model read, `run_plugin_command` (`model-runs.feature:214`), forks (`features/skill/fork.feature:1209`, `:1256`, `:1310`; `features/slash-command/fork.feature:91`, `:129`; `fork-background.feature:48`), agent, and preloaded skill (`features/agent/options.feature:468`) |
| 3 | SC3 (OPTUSE-05): after `configure` or a hand edit and `/reload`, hooks, MCP servers, skills, commands, and agents use the new value, with no reinstall and no restart | VERIFIED | `contentOptions.load` in `resources_discover`; `agentGrantsStep` at `session_start` and `agentGrantsAfterLoad` at the end of the load. `features/plugin/options.feature:606`, `:686` under both profiles |
| 4 | SC4: each behavior has a cucumber scenario that fails without the change | VERIFIED | Three mutations in scratch copies, see Behavioral Spot-Checks |
| 5 | D-PO2-03: the author's command gets the value as it is; `$(`, a backtick, or a line end stops the start; a failed command shows the author's text and no output | VERIFIED | `UNSAFE_IN_COMMAND` and `authored` in `domain/option-fill.ts`, `domain/context-injection.ts`; `features/skill/options.feature:248`, `:290`, `:381` |
| 6 | D-PO2-04: a value with `@path` attaches the file, stays as text, and no debug line holds the path | VERIFIED | `orchestrators/mention-attachments.ts` logs the cause only; `features/skill/options.feature:534` |
| 7 | D-PO2-06: no frontmatter field takes a value; a limit that names an option limits nothing; a path value that would change keys, limits, or agent still refuses | VERIFIED | `bridges/skills/stage.ts` and `bridges/commands/stage.ts` have no option input; `run-tool-limits.feature:127`, `:170`; `features/skill/options.feature:695` |
| 8 | D-PO2-07: a skill or command with a refused or unreadable option does not start and says why; an agent keeps the reference | VERIFIED | `modelContentFill` judges the whole content, and `isStartRefusal` names each error, the new unset-option error included. `features/skill/options.feature:333`, `model-reads.feature:264`, `features/slash-command/options.feature:129`, `model-runs.feature:255`, `features/agent/options.feature:314` |
| 9 | D-PO2-05: the agent file is written again only when the body changed, a user-edited body stays, an untrusted project and a background child are left alone | VERIFIED | `bridges/agents/grant-rewrite.ts`, `option-body.ts`, `orchestrators/mcp/agent-grants-step.ts` and their unit tests; `features/agent/options.feature:107`, `:380` |
| 10 | D-PO2-08: content that release 0.24.0 staged follows the saved value after one reinstall | VERIFIED | `features/skill/options.feature:636` |
| 11 | Plan 02-05: the documents state the rules and the differences from Claude Code; `PROJECT.md` holds D-PO2-01 to D-PO2-08; cited lines are scenario titles | VERIFIED | `docs/env-vars.md`, `docs/skills-commands-compatibility.md`, and `docs/agents-compatibility.md` read again. A script checked all 529 feature-line references in `docs/`, `README.md`, `CHANGELOG.md`, and `PROJECT.md`: 22 point beside a title, all in old parity-gaps research and PRD text, none in a document of this phase |

**Score:** 11/11 truths verified (0 present, behavior-unverified)

### Must-haves that a later decision replaced or extended

| Must-have of Phase 2 | Later decision | What holds today |
| --- | --- | --- |
| The value comes from the entry `<plugin>@<marketplace>` | D-PO-06, D-PO5-07 | From the entry of the plugin and its source: `content-options.ts` and `agent-grants-step.ts` ask `optionOwnerOf` |
| Only a declared sensitive option gives the fixed text | D-PO4-02, D-PO4-04 | Also each option whose value stands in the secrets file (`features/skill/options.feature:843`, `features/agent/options.feature:566`) |
| An option with no value stays as written | D-PO-03, D-PO3-04 | Still so for an optional option and in an agent. A required one stops a skill or command (`features/skill/options.feature:771`) |

### Required Artifacts

`verify.artifacts` on the five plans at HEAD: 6/6, 5/5, 5/5, 6/6, 5/5 passed. The central modules (`domain/option-fill.ts`, `orchestrators/content-options.ts`, `orchestrators/content-fill.ts`, `bridges/agents/option-body.ts`) are substantive and imported.

### Key Link Verification

`verify.key-links` on the five plans at HEAD: 5/5, 4/4, 4/4, 3/3, 4/4 verified. In `index.ts`, `contentStart` reaches the skill, command, skill-read, and command-tool registrations and the offer to children, and `followAfter` wraps the foreground commands and the background update pass.

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
| --- | --- | --- | --- | --- |
| `orchestrators/content-options.ts` | option values of a skill or command | the user's two files through `readSavedOptions`, joined by `recordedOptionsOf` | Yes (mutation A breaks each lane) | FLOWING |
| `bridges/agents/grant-rewrite.ts` | agent body | index template plus the same values | Yes (mutation E breaks the follow-up) | FLOWING |

### Behavioral Spot-Checks

All runs are from this check, at `110f2d6b`, in copies outside the repository.

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| The option scenarios of Phases 1 and 2 (adapter) | `npx cucumber-js --profile adapter` over 20 feature files, the fork files included | 415 of 415 passed | PASS |
| The same files (built-in MCP) | `npx cucumber-js --profile builtin` | 42 of 42 passed | PASS |
| Mutation A: `readSavedOptions` gives nothing | skill/options, model-reads, slash-command/options, model-runs, agent/options | 12, 3, 3, 2, and 7 scenarios failed, one or more for each kind of start tried | PASS |
| Mutation D: values are filled before the commands of the text run | skill/options, slash-command/options | 4 of 29 failed: both "letter for letter, and no command in it runs" scenarios and two of D-PO2-03 | PASS |
| Mutation E: the load does not write an agent file again | agent/options, plugin/options | 7 of 60 failed, both "every part of a plugin uses the new value" scenarios among them | PASS |
| A held scope lock at the load | `features/mcp-server/agent-grants.feature`, 3 scenarios | 3 of 3 passed | PASS |
| Focused unit tests | `node --test` over 45 test files of both phases | 2547 of 2548 passed; the one failure is a Phase 5 test under load, see `01-VERIFICATION.md` | PASS |
| Complete check | `npm run check` on `b43dbb35` (reused) | 4,031 adapter and 337 built-in scenarios, 548 pairs. `git diff b43dbb35 HEAD` shows only `.planning/` and two lines in `docs/prd/` | PASS |

### Probe Execution

The phase declares no probe scripts. SKIPPED.

### Prohibitions

All are judgment tier. These verdicts are the verifier's and are not authoritative: **unverified-prohibition, human review recommended**.

| Plan | Prohibition (short) | Verdict | Basis today |
| --- | --- | --- | --- |
| 02-01 | A command in a saved value never runs at a typed start | held | marks with a random token; mutation D |
| 02-01 | No message, debug line, or test title repeats a saved value | held | the errors carry the key and a reason; a failed mention logs a cause without its path |
| 02-01 | Model text never holds a sensitive value | held | `chooseOption` order; a value from the secrets file counts as sensitive too |
| 02-01 | A typed start never uses a value saved after the last load, unless the record changed | held | `currentValues` by `updatedAt`; `features/skill/options.feature:423` |
| 02-02 | A refused read starts no settings, hooks, or fork | held | `edge/skill-read.ts`; `features/skill/model-reads.feature:264` |
| 02-02 | A child of Pi's own process never gets untrusted project values | held | `projectScopeLoads` with the main session's trust; unit test |
| 02-02 | Text that a hook wrote in place of a read is never filled | held | D-CF5-11 path; unit tests; `model-reads.feature:334` for text that a hook adds |
| 02-03 | No rewrite of a user-edited body, none outside the agents folder | held | hash test and containment check; `features/agent/options.feature:380`; unit tests |
| 02-03 | An agent file never holds a sensitive value | held | `fillAgentOptions` uses the same order. When a value moves to the secrets file, the next load takes it out (`features/agent/options.feature:566`) |
| 02-03 | No rewrite in an untrusted project or a background child | held | the step returns early in both runs; unit tests |
| 02-04 | A load never rewrites a staged skill or command | held | only the agent step writes, under `agentsDir` |
| 02-04 | A path value never changes keys, limits, or agent without a refusal | held | D-RG17-09 checks; stage tests |
| 02-04 | A staged file never holds a saved value | held | the stage has no option input |
| 02-05 | No document promises a behavior that nothing shows | held (sampled) | claims compared with the cited scenarios; unit-only proofs are listed as such |
| 02-05 | No point of the "Not verified" list is shown as Claude Code's behavior | held (sampled) | the list of differences marks what was not measured, the backtick included |

### Requirements Coverage

| Requirement | Source plans | Status | Evidence |
| --- | --- | --- | --- |
| OPTUSE-02 | 02-01, 02-02, 02-03, 02-04, 02-05 | SATISFIED | truths 1, 7 |
| OPTUSE-03 | 02-01, 02-02, 02-03, 02-04, 02-05 | SATISFIED | truths 2, 5 |
| OPTUSE-05 | 02-01, 02-03, 02-04, 02-05 | SATISFIED | truths 3, 10 |

`REQUIREMENTS.md` maps only these three IDs to Phase 2 and marks them "Complete". No ID is orphaned.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER`, and no skipped scenario or test, in the lines added since the last report. The gate files changed only for `print-option.ts` of Phase 5 (a new zone and a rule that limits `writeSync` to it).

### Advisory (New Scope, Unevidenced)

None.

### Notes (not blocking)

| Item | State | Detail |
| --- | --- | --- |
| Open maintainer reviews | Open | D-PO2-01 to D-PO2-08 still say "waits for the maintainer's review" in `.planning/PROJECT.md`, and so do D-PO3-04 and D-PO4-04, which amend them. The accepted risks AR-02-01 to AR-02-15 in `02-SECURITY.md` come from the same autonomous run |
| Backtick "as in Claude Code" (last report) | Closed | `docs/skills-commands-compatibility.md` now says that this was not measured for a backtick |
| Agent rewrite and a held scope lock (last report) | Closed | The end of the load tries again twice, and the notice `Agent not updated.` names each agent that stays behind (D-PO5-04, `features/mcp-server/agent-grants.feature:1293`). `docs/agents-compatibility.md` says so. `02-SECURITY.md` still describes T-02-22 as "no wait" |
| AR-02-15 (interrupted swap) | Info, narrower | The index now names the text to come before the file changes (NFR-3 cases in `grant-rewrite.test.ts`). The risk row was not changed |

### Human Verification Required

None. Nothing new needs a person's judgment first.

### Gaps Summary

No gaps and no regressions.

---

_Verified: 2026-12-28T15:35:00Z_
_Verifier: Claude (gsd-verifier)_
