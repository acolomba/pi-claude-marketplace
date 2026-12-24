---
phase: 17-close
verified: 2026-12-24T07:05:27Z
status: gaps_found
score: 75/77 must-haves verified
covered_files:
  - .planning/BACKLOG.md
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/CONCERNS.md
  - .planning/codebase/CONVENTIONS.md
  - .planning/codebase/STACK.md
  - .planning/codebase/STRUCTURE.md
  - .planning/codebase/TESTING.md
  - .planning/milestones/withdrawn-pi-requests/pi-extension-trust-paths.md
  - .planning/milestones/withdrawn-pi-requests/pi-input-transform-expand.md
  - .planning/milestones/withdrawn-pi-requests/pi-input-transform-expand.patch
  - .planning/phases/17-close/17-01-PLAN.md
  - .planning/phases/17-close/17-01-SUMMARY.md
  - .planning/phases/17-close/17-02-PLAN.md
  - .planning/phases/17-close/17-02-SUMMARY.md
  - .planning/phases/17-close/17-03-PLAN.md
  - .planning/phases/17-close/17-03-SUMMARY.md
  - .planning/phases/17-close/17-04-PLAN.md
  - .planning/phases/17-close/17-04-SUMMARY.md
  - .planning/phases/17-close/17-05-PLAN.md
  - .planning/phases/17-close/17-05-SUMMARY.md
  - .planning/phases/17-close/17-06-PLAN.md
  - .planning/phases/17-close/17-06-SUMMARY.md
  - .planning/phases/17-close/17-07-PLAN.md
  - .planning/phases/17-close/17-07-SUMMARY.md
  - .planning/phases/17-close/17-08-PLAN.md
  - .planning/phases/17-close/17-08-SUMMARY.md
  - .planning/phases/17-close/17-09-PLAN.md
  - .planning/phases/17-close/17-09-SUMMARY.md
  - .planning/phases/17-close/17-10-PLAN.md
  - .planning/phases/17-close/17-10-SUMMARY.md
  - .planning/phases/17-close/17-CONTEXT.md
  - .planning/phases/17-close/17-REINSTALL-DATA.md
  - .planning/phases/17-close/17-REVIEW-FIX.md
  - .planning/phases/17-close/17-REVIEW.md
  - .planning/phases/17-close/17-SECURITY.md
  - .planning/phases/17-close/17-TERMINAL-CHECK.md
  - .planning/upstream/pi-subagents-background-wake.md
  - .planning/upstream/pi-subagents-child-lifecycle-events.md
  - .planning/upstream/pi-subagents-hook-lifecycle.md
  - .planning/upstream/pi-subagents-launch-approval.md
  - .planning/upstream/pi-subagents-runtime-agent-collision.md
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/agents-compatibility.md
  - docs/competitive-analysis/pi-code.md
  - docs/dependency-resolution.md
  - docs/hooks-compatibility.md
  - docs/mcp-compatibility.md
  - docs/output-catalog.md
  - docs/prd/parity-gaps-prd.md
  - docs/prd/pi-claude-marketplace-prd.md
  - docs/research/claude-agent-tool-lists.md
  - docs/research/claude-hook-config-syntax.md
  - docs/research/claude-hook-handler-types.md
  - docs/research/claude-hooks-vs-pi-events.md
  - docs/research/claude-mcp-tool-hooks.md
  - docs/research/claude-skill-fields-without-effect.md
  - docs/research/claude-skill-hooks.md
  - docs/research/claude-skill-run-settings.md
  - docs/research/claude-subagent-hooks.md
  - docs/research/parity-gaps/hooks.md
  - docs/research/parity-gaps/skills-commands.md
  - docs/research/parity-gaps/subagents.md
  - docs/skills-commands-compatibility.md
  - docs/workflows-compatibility.md
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
  - extensions/pi-claude-marketplace/bridges/agents/skill-preload.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/skills/frontmatter-degrade.ts
  - extensions/pi-claude-marketplace/bridges/skills/stage.ts
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/skill-tokens.ts
  - extensions/pi-claude-marketplace/domain/tool-list.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/discover-names.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
  - extensions/pi-claude-marketplace/shared/errors-bridges.ts
  - extensions/pi-claude-marketplace/shared/frontmatter-repair.ts
  - features/agent/frontmatter.feature
  - features/agent/invocation.feature
  - features/hook/agent-install.feature
  - features/hook/agent-isolation.feature
  - features/hook/failures.feature
  - features/lib/real-subagent-child.ts
  - features/mcp-server/agent-grants.feature
  - features/mcp-server/options.feature
  - features/plugin/options.feature
  - features/plugin/reinstall-earlier-installation.feature
  - features/plugin/subagent-child.feature
  - features/skill/hooks.feature
  - features/skill/run-tool-limits.feature
  - features/slash-command/listing.feature
  - features/slash-command/run-tool-limits.feature
  - features/step_definitions/plugin/publishing.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/workflow/agent-restrictions.feature
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/fixtures/reconcile-applied.ts
  - test/bridges/agents/convert.test.ts
  - test/bridges/agents/frontmatter.test.ts
  - test/bridges/agents/skill-preload.test.ts
  - test/bridges/commands/stage.test.ts
  - test/bridges/commands/staged-command.test.ts
  - test/bridges/hooks/dispatch-prompt.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/invocation-frontmatter.test.ts
  - test/domain/skill-discovery.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/domain/skill-source-frontmatter.test.ts
  - test/domain/skill-tokens.test.ts
  - test/domain/tool-list.test.ts
  - test/fork-child.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/plugin/discover-names.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-flow-dependency-ledger.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/delisted-plugins.test.ts
  - test/orchestrators/run-settings/limit-rules.test.ts
  - test/orchestrators/run-settings/mcp-limits.test.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
  - test/shared/errors-bridges.test.ts
  - test/shared/frontmatter-repair.test.ts
covered_digest: "v4:sha256:1e59405dbe53c0159664e63c4328420cb6ebf5524f677862c66d8c895721a94c"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 75/77
  gaps_closed: []
  gaps_remaining:
    - "The output catalog's account of the D-RG17-09 refusal (plan 17-08, SC4, GAPS-03)"
  regressions: []
gaps:
  - truth: "The output catalog holds each notice, install line and refusal of this milestone, in the words of the code, with its source and its test (plan 17-08; SC4; GAPS-03)"
    status: partial
    reason: "fadbd537 added a paragraph with the right text, source and test, but it states a cause chain and outcomes that the code does not produce. The link 'command \"<name>\" of plugin \"<plugin>\" could not be staged' does not stand before this text. It stands only before the YAML error of a command. 'Nothing of the plugin is installed' is false for update and reinstall, where the earlier install stays, and reinstall shows {unreadable} with no cause line."
    artifacts:
      - path: "docs/output-catalog.md"
        issue: "The paragraph 'A skill or command whose frontmatter a filled value would change ...': the outer-link sentence is false, and the sentences before it hold for install only"
      - path: "extensions/pi-claude-marketplace/bridges/commands/stage.ts"
        issue: "contextualStagingError wraps only errors that have a string code. BridgeStagingError has none, so it passes through without the outer link"
    missing:
      - "Say that the outer link stands before the YAML error of a command, and not before the refusal text"
      - "Limit 'nothing of the plugin is installed' to install, and say what enable, update and reinstall show (see Gaps summary)"
deferred:
  - truth: "The milestone summary lists each requirement that closed in state 2 or 3 with its decision ID or its named gap (SC3, second half; GAPS-01)"
    addressed_in: "Milestone close of runtime-gaps"
    evidence: "D-RG17-03 and the text above the closing table in REQUIREMENTS.md: the milestone summary takes over each row that holds a 2 or a 3 when the milestone closes"
---

# Phase 17: Close Verification Report

**Phase goal:** The milestone's closing fixes and evidence pages: an earlier install gets its hooks back, install warns only for fields it does not honor, every requirement has a closing state, the documents describe what ships, and floors are raised where a capability needs it.
**Verified:** 2026-12-24T07:05:27Z, at `fadbd537`
**Status:** gaps_found, 75/77, with 19 flagged prohibitions (see below)
**Re-verification:** Yes, after `fadbd537`. The first run was at `222c0896`

The behavior is in the code and runs. The gap stays open, smaller than before: the catalog now holds the refusal text, but two of the things it says about it are wrong.

D-RG17-01 to D-RG17-09 were settled autonomously and wait for the maintainer's review. So do the accepted risks T-17-06, T-17-07, T-17-09 and T-17-25 of 17-SECURITY.md. This report does not treat any of them as approved.

## Re-verification

`fadbd537` changes `docs/output-catalog.md`, `CHANGELOG.md` and the closing table, and commits the first report. It changes no source and no test.

Each statement of the new paragraph, against the code and real installs in a scratch copy:

| Statement | Result | Evidence |
| --- | --- | --- |
| The text reads `skill "<name>" ...` or `command "<name>" ...` | True | Installs gave `skill "demo-guard" cannot be staged, ...` and `command "demo:guard" cannot be staged, ...` |
| For a skill, no link stands before it | True | The same skill install; `stageNamedSkill` wraps only frontmatter node errors |
| For a command, the link `... of plugin "<plugin>" could not be staged` stands before it | **False** | The command install, `enable` and `update` show the refusal text alone. `contextualStagingError` wraps only errors with a string `code`; `BridgeStagingError` has none |
| When the filled frontmatter does not parse, the YAML error stands in place of this text | True, incomplete | For a command the outer link does stand before the YAML error, which has a `code`. For a skill it does not |
| Nothing of the plugin is installed | True for install only | After a refused `update`, `list` shows the plugin `upgradable` at 1.0.0. After a refused `reinstall`, `installed` at 1.0.0 |
| It fails the same way, with this cause | Not for `reinstall` | `reinstall` shows `(failed) {unreadable}` with no cause line: `isRenderedCause` in `reinstall-record.ts` leaves this error out. `update` shows `(failed) {unreadable manifest}` with the cause. `enable` shows the cause with no reason |
| The value is a plugin option or a path; `fillSkillSource` builds the text; the test locks it | True | The code and `skill-source-frontmatter.test.ts` |

The CHANGELOG line is true: an option value that would change the fields of a skill or command refuses the plugin.

HEVT-05, HEVT-06 and FMRUN-02 now read `1 + 2`, which fits. State 2 is a recorded decision in PROJECT.md. D-RG4-04 records that the main session only observes a foreground child, and that no start context or block reaches it. D-RG17-06 records the server-rule gap under pi-mcp-adapter. Both decisions still wait for review.

Other user-visible text of `20cde773`, `610c55c7`, `1f96d986` and `ac1c510c`: the refusal is the only new text. `ac1c510c` changed three messages. The catalog holds two of them (the missing-script notice and the unreadable-options load warning). The third, `Plugin option "<key>" can't be read: ... Disable and enable the plugin to restore them.` (`UnreadablePluginOptionsError`), is not in the catalog and never was. It is older than this milestone and neither new nor removed, so it is no gap.

## Goal achievement

### Observable truths

`SC` rows are the ROADMAP success criteria. `Plan 17-NN` rows group the `must_haves.truths` of that plan. The score counts 5 criteria and 72 plan truths.

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | A plugin installed by an earlier release without its hooks gets them through the recorded command, and the README and the hook guide name it | VERIFIED | `features/plugin/reinstall-earlier-installation.feature:7` passes, and fails when the `reinstall` step is removed. README.md and README.es.md (`plugin reinstall`) and `docs/hooks-compatibility.md`, "Plugins that an earlier release installed", name `/claude:plugin reinstall` and `/reload`, warn that the data folder is deleted, and give disable and enable as the way to keep it |
| SC2 | Install warns for each skill and command field that is not honored and for none that is. The model's own read is a named Pi gap | VERIFIED | `invocation-frontmatter.ts` `UNHONORED_FIELDS` is `paths` for a skill and `hooks`, `paths` for a command, called from `bridges/skills/stage.ts` and `bridges/commands/staged-command.ts`. The 20-field table test passes. SKILLMODEL-01 and the skills guide name the gap |
| SC3 | Every requirement has a closing state, and each drafted request is a file under `.planning/upstream/` that names the companion, the missing API and the capability; none names Pi | VERIFIED, summary half deferred | 45 requirements, 45 rows, no difference between the two sets; each scenario title, evidence path, decision ID, draft and backlog ID that a row cites exists. No file under `.planning/upstream/` asks for a change to Pi. The milestone summary does not exist yet (see `deferred`) |
| SC4 | The documents describe what the milestone delivered, the BACKLOG entries say how they closed, and `Interrupt` and `PreSkillShellCommand` have entries | FAILED | All of it holds except the wrong account of one refusal in `docs/output-catalog.md` (see Gaps summary). The six backlog entries and INTERRUPTHOOK-01 and SKILLSHELLHOOK-01 are in place |
| SC5 | A raised companion floor is raised everywhere, by an amendment of D-CPR-01 or D-CPR-02 | VERIFIED | No floor rose in this phase (D-RG17-05). `package.json`, the lock and `optional-peer-suite-versions.json` are unchanged since the merge base, and `test/architecture/peer-floor.test.ts` passes |
| 17-01 (6) | A skill's `once` prompt hook stops after `ok: true` or an impossible Stop, and stays after a denial, a failure or an unreadable reply | VERIFIED | `features/skill/hooks.feature` "... that allows a call checks the first tool call only" and "... that finds the stop condition impossible ..." pass, and fail on the base source. `dispatch-prompt.test.ts` pins the decisions with and without `succeeded` |
| 17-02 (9) | `*` and `mcp__*` limit every tool and every MCP tool, in the session, a fork, a child and an agent check | VERIFIED | The new limit scenarios of `features/skill`, `features/slash-command`, `features/hook/agent-isolation.feature` and `features/plugin/subagent-child.feature` pass and fail on the base source. `limit-rules`, `tool-limits`, `mcp-limits`, `hook-guard` and `fork-child` tests pass |
| 17-03 (7) | An agent's deny list with `*` or `mcp__*` | VERIFIED | The agent, grant and workflow-note scenarios pass and fail on the base source. `convert.test.ts` D-RG17-08 blocks pass |
| 17-04 (7) | Reinstall with no name restores hooks in both scopes; dropped-field lines; research pages | VERIFIED | SC1 and SC2 evidence. No change to `STATE_SCHEMA_VERSION` |
| 17-05 (7) | Drafts and backlog entries | VERIFIED | Each pi-subagents and pi-mcp-adapter draft says nothing was sent. The three Pi requests are under `.planning/milestones/withdrawn-pi-requests/` |
| 17-06 (8) | The hook guide | VERIFIED | One section for earlier installs with 9 links to it; the check keeps only its result tool; `once: true`; links to the drafts; `Interrupt` and `PreSkillShellCommand` rows |
| 17-07 (8) | Skills, agents and MCP guides, READMEs, changelog | VERIFIED | Rows for `*` and `mcp__*`, the server-rule exception, the model-read gap, `metadata`, `license`, `compatibility`. Both commits that touch README.md also touch README.es.md |
| 17-08.1 | The catalog holds each notice, install line and refusal of this milestone | FAILED | The refusal is listed, with a cause chain that the code does not produce. See Gaps summary |
| 17-08.2 to 17-08.7 | Catalog states, PROJECT.md rows, codebase maps, table encoding | VERIFIED | Each D-RG17 row says pending review. The paths the maps name exist. All texts of the 28-row non-notification table are in the source |
| 17-09 (6) | The footer in a real terminal, and the `http` hook | VERIFIED on a recorded run | 17-TERMINAL-CHECK.md records two runs on `ccd0b3b3`. I did not repeat them, and the driver is not committed. `orchestrators/run-settings/` did not change after `ccd0b3b3`, and scenarios in `features/skill/run-model.feature` and `run-effort.feature` cover the return after Escape, a failure and a killed Pi |
| 17-10 (7) | 45 rows with their states, floors unchanged, nothing ticked early | VERIFIED | The script check of SC3. No requirement is ticked. See the warning about HEVT-05, HEVT-06 and FMRUN-02 |

**Score:** 75/77.

### Advisory (new scope, unevidenced)

None. The one open finding is in a file that changed after the first report, and a run reproduces it.

### Required artifacts

`verify.artifacts` passed for all ten plans (34 of 34). Exist, substantive and wired.

### Key link verification

`verify.key-links` could not match 17 of 26 links by path text. I checked them by hand.

| Links | Status | Evidence |
| --- | --- | --- |
| Source imports of 17-01, 17-02, 17-03 (`spendOnceHooks`, `createLimitCompiler`, `namedRules`, `disallowedToolTokens`, `softDepStatus`, `createToolLimitJudge`) | WIRED | Each import and call is in the named file |
| Document to document links of 17-05, 17-06, 17-07, 17-10 | WIRED | Each target is named in the source document |
| Feature to `reinstall-targets.ts` (17-04) | WIRED | The scenario runs the command |
| Catalog to `hook-labels.ts` (17-08) | WIRED | The notice table carries its texts |
| Terminal record to `run-record.ts` and `pi-tui.ts` (17-09) | Not checkable | The link is through the driver, which is not committed |

### Data-flow trace

| From | To | Status |
| --- | --- | --- |
| A skill or command's `disallowed-tools` | The refused tool result that the model receives | FLOWING |
| An agent's `disallowedTools` | The generated agent file and the real child's tool list | FLOWING |
| Frontmatter fields | The `dropped fields` install line | FLOWING |

## Failing controls

I ran in a copy under `/var/tmp/rg`. The source tree was not changed.

| Control | Result |
| --- | --- |
| The 24 new scenarios on `222c0896` | 24 of 24 passed, 361 steps |
| The same scenarios with `extensions/` of `503da0b9` | 18 failed, 6 passed |
| "limits every MCP tool ... before its PreToolUse hooks", `builtin` profile, base source | Failed (it passes there only under `adapter`) |
| The two reinstall-earlier scenarios without the command they document | Both failed |
| "a limit an option value would replace is refused", source of `759b4bea` (before its fix) | Failed |
| The two disable and enable scenarios of `options.feature`, without those steps | Both failed. No source changed for them; they guard the remedy that the new messages name |

So each of the 24 scenarios was seen to fail without its change or without the step it proves.

## Checks run

| Check | Result |
| --- | --- |
| Logs in `p17c/` at `222c0896` | `integ`, `unpaired`, `static`, `cov` exit 0 (497 coverage records). `cuc.log`: 3,458 of 3,459 adapter scenarios, one 25-second limit at `failure-messages.feature:169`. `cuc2.log`: 3,459 adapter and 271 builtin passed |
| Logs in `p17/`, `p17b/`, `w5/` | `p17` (`ec0a5705`): unpaired, cov, static, cuc exit 0, no `integ` line in `res`; `own1.log` holds one failed run of the child-hook integration test. `p17b` (`29200669`): all five exit 0 |
| `failure-messages.feature:169`, run by me | Passed |
| "a main load stops the waiting hook of a child whose Pi died", run by me | Passed, 29.7 s |
| 17 unit test files of the phase, with `isolated-pi-home` | Exit 0 |
| 192 combinations of source form and option value through the command staging of `1f96d986` | No staged result changed a tool limit; refusals match the documented cases. The skill path I saw only through its unit tests |
| `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, skipped scenarios in added lines of `extensions`, `test`, `features`, `scripts` | None |
| Plan tasks | All 27 carry an `<automated>` verify block; no `<human-check>` block |

Added at `fadbd537`:

| Check | Result |
| --- | --- |
| Throwaway scenarios in the scratch copy: a refused skill and command install (refusal text and YAML error), `enable`, `update`, `reinstall`, and `list` after the last two | The results of the Re-verification table |
| `test/architecture/catalog-uat/*.test.ts` and `hooks-notice-notify.test.ts` | 89 passed |
| `p17c/unp3.log`, `test:unpaired` run by the caller | It holds the command line only, as the quiet reporter leaves it, and no exit code. I did not run the whole set |

No plan names a shell probe. I ran no full suite.

## Fixes after the summaries

| Commit | Change | Checked by |
| --- | --- | --- |
| `20cde773`, `2e47b5f0`, `610c55c7` | Review findings on filled frontmatter | Unit tests and the two new scenarios, which pass |
| `ac1c510c`, `e2b20ec2` | Messages and guides no longer cost a plugin's data without a warning | Catalog updated; the two guard scenarios pass |
| `1f96d986` | Exactly the author's tool limits are staged | No formal review. My probe above and the unit tests. It reworded the refusal |
| `fadbd537` | Catalog paragraph, CHANGELOG line, three rows as `1 + 2` | The Re-verification section |

## Flagged prohibitions

**19 prohibitions are unverified-prohibition: human review recommended.** 15 are judgment tier. 4 are test tier with no wired test. The verdict is mine from reading, and it is not authoritative.

| Plan | Prohibition | Tier | Verdict | What I read |
| --- | --- | --- | --- | --- |
| 17-01 | Never call the two `once` differences a mistake of Claude Code | judgment | Holds | A word search of the research page |
| 17-02 | Never write that a fork, child or check under `*` was measured in Claude Code | judgment | Holds | The added runs on the research page each typed a skill in the main session |
| 17-03 | Never write that `mcp__*` takes a user's direct tool without the prefix from an agent | judgment | Holds | The agents guide names it as the tool that stays |
| 17-04 | Never change `STATE_SCHEMA_VERSION` | judgment | Holds | The diff |
| 17-04 | Never write a measured result without version and day | judgment | Holds, spot check | Each changed research page carries dates or versions |
| 17-05 | Never send a draft or open an issue | judgment | Holds as far as the tree shows | Each draft says nothing was sent. I had no network |
| 17-05 | Never word an upstream file as a request to Pi | judgment | Holds | Reading and search |
| 17-06 | Never describe a hook as a protection when the action goes on | judgment | Holds, spot check | The changed guide sections |
| 17-06 | Never tell a user to run a command that repairs nothing | judgment | Holds | The section says what `update` and `apply` do not repair |
| 17-07 | Never write that a limit covers what it does not reach | judgment | Holds, spot check | The limit and deny-list rows name their exceptions |
| 17-07 | Never change README.md without README.es.md | test, no test wired | Holds | Git history of the phase |
| 17-08 | Never write that the maintainer approved an autonomous decision | test, no test wired | Holds | Each D-RG17 row says pending review |
| 17-08 | Never edit AGENTS.md | judgment | Holds | No commit of this phase touches it |
| 17-08 | Never write a text that the code does not produce | test, partly wired | **Does not hold** | The non-notification table holds. The new refusal paragraph states a link that the code does not add |
| 17-09 | Never report a case that did not hold as passed | test, no test wired | Cannot be checked again | The record only |
| 17-09 | Never signal a program the driver did not start | judgment | Cannot be checked | The driver is not committed |
| 17-09 | Never commit the driver, a picture or a recording | judgment | Holds | No such file is tracked |
| 17-10 | Never give a requirement a state its evidence does not support | judgment | Holds, except the GAPS-03 row until the gap is closed | The three rows of the first run now read `1 + 2` |
| 17-10 | Never tick a requirement by hand | judgment | Holds | The seven are unticked |

The other five test-tier prohibitions (17-01, two of 17-02, 17-03, and the floors of 17-10) are enforced by unit tests, scenarios, types or `peer-floor.test.ts`.

## Requirements coverage

Every ID in the PLAN frontmatter is accounted for: HSRC-06, FMRUN-02, FMRUN-06, FMRUN-08, GAPS-01 to GAPS-05. REQUIREMENTS.md maps no other ID to Phase 17.

| Requirement | Plans | Status | Evidence, and what is missing |
| --- | --- | --- | --- |
| HSRC-06 | 04, 06, 07, 10 | SATISFIED | SC1. Supports state 1 |
| FMRUN-08 | 04, 07, 10 | SATISFIED | SC2. Supports `1 + 3`. `allowed-tools` gives no line because Pi asks for no permission, which the guide says |
| FMRUN-02 (Phase 5) | 02 | SATISFIED with a recorded exception | This phase's change is verified. Supports `1 + 2`: under pi-mcp-adapter a rule for a user's own server or tool misses some calls (OWNSERVERLIMIT-01, D-RG17-06) |
| FMRUN-06 (Phase 10) | 01 | SATISFIED | The `once` change is verified |
| GAPS-01 | 01, 02, 09, 10 | PARTLY | The closing table is complete. Missing: the milestone summary, and the audit that fails on a requirement with no state. Do not tick before close |
| GAPS-02 | 05, 10 | SATISFIED | SC3. A draft for pi-dynamic-workflows also exists, from before this milestone and not filed. The requirement names two companions; the third does not breach D-RG-02 |
| GAPS-03 | 03, 04, 06, 07, 08, 10 | BLOCKED | The catalog entry for the D-RG17-09 refusal exists and is partly wrong |
| GAPS-04 | 05, 10 | SATISFIED | SC4, backlog part |
| GAPS-05 | 10 | SATISFIED | SC5. State 2 with D-RG17-05 is supported |

## Sign-off lines of 17-VALIDATION.md

I did not tick or edit them.

| Line | Judgment | Note |
| --- | --- | --- |
| Each task has an automated or justified manual check | Supported | 27 of 27 tasks have an automated block; the manual checks are listed in the test map |
| Each new scenario was seen to fail without its change | Supported | See Failing controls. Two of the scenarios guard behavior that no source change made |
| Each wave passes the combined `npm run check` | Not supported as written | After the first wave (`ccd0b3b3`) one integration test timed out and cucumber was stopped. The final tree passed every part, but cucumber only on its second run. That load caused both timeouts is an inference; each test passed when I ran it alone |
| Every requirement has a closing state with evidence that exists | Supported | 45 of 45 rows, each cited item exists. The label question of the first run is closed. The GAPS-03 row says 1, which holds only after the gap is closed |

## Warnings and notes

1. **Warning.** One failure message of `update-swap.ts` still says to run `/claude:plugin reinstall` with no data warning, and so does a debug line of `skill-hooks.ts`. 17-SECURITY.md and 17-REINSTALL-DATA.md record them.
2. **Warning, for the maintainer to judge.** A refused `reinstall` shows only `{unreadable}`, and a refused `update` shows `{unreadable manifest}`. Neither token names the cause, and `reinstall` prints no cause line. Both come from the existing fallbacks for an unclassified error.
3. **Note.** 17-REVIEW-FIX.md says some first test runs of the second review pass did not load the isolated home. It says no file under `~/.pi` changed and that a real `ssh -T` could have started, which was not checked.
4. **Note.** ROADMAP.md still shows Phase 17 as not started.

## Human verification required

None. Each success criterion can be shown on this machine. The flagged prohibitions and the pending decisions are for the maintainer's review.

## Gaps summary

One gap, in one paragraph of `docs/output-catalog.md`, the one that starts "A skill or command whose frontmatter a filled value would change". Its text, source and test are right. Its outer-link sentence is false, and "fails the same way, and nothing of the plugin is installed" holds for `install` only.

A wording that matches what I observed:

> A skill or command whose frontmatter a filled value would change is refused (D-RG17-09). The value is a plugin option or a path. Its cause reads `skill "<name>" cannot be staged, because writing plugin options, paths and names into its frontmatter would change its keys or its tool limits`, or `command "<name>"` in place of the skill. When the filled frontmatter does not parse, the YAML error stands in place of this text, and for a command the link `command "<name>" of plugin "<plugin>" could not be staged` stands before it. `install` fails the same way as above, and nothing of the plugin is installed. `enable` fails the same way, and the plugin stays disabled. `update` shows `(failed) {unreadable manifest}` with the cause, and `reinstall` shows `(failed) {unreadable}` with no cause line. Both keep the earlier install. `fillSkillSource` in `extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts` builds the text, and `test/domain/skill-source-frontmatter.test.ts` locks it.

I observed the `enable`, `update` and `reinstall` outcomes with a command and the refusal text, not with the YAML error or a skill.

---

_Verified: 2026-12-24T07:05:27Z_
_Verifier: Claude (gsd-verifier)_
