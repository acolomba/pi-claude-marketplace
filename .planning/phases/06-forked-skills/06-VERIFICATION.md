---
phase: 06-forked-skills
verified: 2026-12-24T11:39:55Z
status: passed
score: 8/8 must-haves verified
covered_files:
  - ".fallowrc.json"
  - ".planning/phases/06-forked-skills/06-01-PLAN.md"
  - ".planning/phases/06-forked-skills/06-01-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-02-PLAN.md"
  - ".planning/phases/06-forked-skills/06-02-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-03-PLAN.md"
  - ".planning/phases/06-forked-skills/06-03-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-04-PLAN.md"
  - ".planning/phases/06-forked-skills/06-04-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-05-PLAN.md"
  - ".planning/phases/06-forked-skills/06-05-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-06-PLAN.md"
  - ".planning/phases/06-forked-skills/06-06-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-07-PLAN.md"
  - ".planning/phases/06-forked-skills/06-07-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-08-PLAN.md"
  - ".planning/phases/06-forked-skills/06-08-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-09-PLAN.md"
  - ".planning/phases/06-forked-skills/06-09-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-10-PLAN.md"
  - ".planning/phases/06-forked-skills/06-10-SUMMARY.md"
  - ".planning/phases/06-forked-skills/06-NAMESAKE-FIX.md"
  - ".planning/phases/06-forked-skills/06-STAGING-FIX.md"
  - ".planning/phases/06-forked-skills/06-STAGING-REVIEW.md"
  - "docs/research/claude-forked-skills.md"
  - "docs/skills-commands-compatibility.md"
  - "extensions/pi-claude-marketplace/bridges/commands/stage.ts"
  - "extensions/pi-claude-marketplace/bridges/commands/staged-command.ts"
  - "extensions/pi-claude-marketplace/bridges/commands/types.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/index.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/runtime.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts"
  - "extensions/pi-claude-marketplace/bridges/skills/skill-names.ts"
  - "extensions/pi-claude-marketplace/bridges/skills/stage.ts"
  - "extensions/pi-claude-marketplace/bridges/skills/types.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts"
  - "extensions/pi-claude-marketplace/domain/fork-agent.ts"
  - "extensions/pi-claude-marketplace/domain/fork-plan.ts"
  - "extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/skill-source-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/skill-tokens.ts"
  - "extensions/pi-claude-marketplace/domain/tool-list.ts"
  - "extensions/pi-claude-marketplace/edge/command-invocation.ts"
  - "extensions/pi-claude-marketplace/edge/command-tool.ts"
  - "extensions/pi-claude-marketplace/edge/fork-output.ts"
  - "extensions/pi-claude-marketplace/edge/fork-wait-ui.ts"
  - "extensions/pi-claude-marketplace/edge/run-model.ts"
  - "extensions/pi-claude-marketplace/edge/run-settings.ts"
  - "extensions/pi-claude-marketplace/edge/skill-aliases.ts"
  - "extensions/pi-claude-marketplace/edge/skill-read.ts"
  - "extensions/pi-claude-marketplace/fork-child.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/command-invocation.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts"
  - "extensions/pi-claude-marketplace/persistence/state-io.ts"
  - "extensions/pi-claude-marketplace/platform/pi-api.ts"
  - "extensions/pi-claude-marketplace/platform/subagent-bus.ts"
  - "extensions/pi-claude-marketplace/platform/subagent-child.ts"
  - "extensions/pi-claude-marketplace/shared/frontmatter-repair.ts"
  - "extensions/pi-claude-marketplace/shared/notification-dispatch.ts"
  - "extensions/pi-claude-marketplace/shared/notification-grammar.ts"
  - "extensions/pi-claude-marketplace/shared/notification-json.ts"
  - "extensions/pi-claude-marketplace/shared/notification-resolve.ts"
  - "extensions/pi-claude-marketplace/shared/notification-types.ts"
  - "extensions/pi-claude-marketplace/shared/notification-wire.ts"
  - "features/lib/pi-tui.ts"
  - "features/skill/fork.feature"
  - "features/slash-command/fork-background.feature"
  - "features/slash-command/fork.feature"
  - "features/step_definitions/skill/fork.steps.ts"
  - "test/bridges/commands/staged-command.test.ts"
  - "test/bridges/skills/skill-names.test.ts"
  - "test/bridges/skills/stage.test.ts"
  - "test/domain/fork-agent.test.ts"
  - "test/domain/skill-source-frontmatter.test.ts"
  - "test/domain/skill-tokens.test.ts"
  - "test/edge/fork-wait-ui.test.ts"
  - "test/fork-child.test.ts"
  - "test/orchestrators/fork/hook-guard.test.ts"
  - "test/orchestrators/fork/plugin-agent.test.ts"
  - "test/orchestrators/fork/run-fork.test.ts"
  - "test/shared/frontmatter-repair.test.ts"
covered_digest: "v4:sha256:c3803fecf22e6080097586f3c6d82569a6bab853ffca2a6875b8f8dbfade6055"
behavior_unverified: 0
overrides_applied: 1
overrides:
  - must_have: "SC3 (HTYP-08), waiting lane: the same marker and notice"
    reason: "The maintainer accepts that the child of a waiting fork carries no marker and shows no notice. That child loads only fork-child.ts and has no start point for a fork, so the chain already ends at one level (D-RG6-06)."
    accepted_by: "acolomba"
    accepted_at: "2026-12-22T16:00:00Z"
re_verification:
  previous_status: gaps_found
  previous_score: 6/8
  gaps_closed:
    - "SC1 (FMRUN-04): a context: fork skill or command runs its body as the task of a child of the agent type that agent names"
    - "The fork's limits hold, and a fork never runs unlimited or under another agent"
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "The hook half of HTYP-08: a child that a hook starts cannot start children without limit"
    addressed_in: "Phase 13"
    evidence: "Phase 6 notes in ROADMAP.md: 'Phase 13 applies the same marker to a child that a hook starts.' Phase 13 is complete."
---

# Phase 6: Forked Skills Verification Report

**Phase Goal:** With pi-subagents loaded, a skill with `context: fork` runs its body in a child of the agent type that it names, in the background by default, or in the same run with `background: false`. A child that a skill starts cannot start further children without limit.
**Verified:** 2026-12-24, at commit cc5382c3
**Status:** passed
**Re-verification:** Yes. The report at bed8b0a9 was `gaps_found`, 6/8. f4480939 and 6303b5e1 fixed its cause.

Both gaps are closed. A forked skill or command keeps the `agent` that its author wrote, also when the plugin has a skill or command of the same name. One narrow input still differs from its file: a YAML alias of an anchor on the `name` line can change `context` (RUNFIELDALIAS-01, see Known limit).

## Re-verification

- **What changed since bed8b0a9.** Install staging only: `staged-command.ts`, `skills/stage.ts`, `skill-names.ts`, `skill-source-frontmatter.ts`, `skill-tokens.ts`, `frontmatter-repair.ts`, their tests, one scenario in `features/slash-command/fork.feature`, and `docs/skills-commands-compatibility.md`. No file of the fork runner, the child entry, or the limit judge changed.
- **What was traced again.** Truths 1 and 7 in full, truth 5 (the `forks` flag now reads the staged frontmatter that the new check also reads), and the data flow of the child's agent.
- **What is carried over.** Truths 2, 3, 4, 6, and 8, the required artifacts, and the key links, from the report at bed8b0a9.
- **What was run.** The new scenario and three probes, on the current code and, for the first two, on a copy of bed8b0a9. The full check at ed2064a1 (the last source change) is not mine. Its logs show exit 0 for the static checks, unpaired tests, integration, and direct coverage, and 3460 of 3460 adapter and 271 of 271 builtin scenarios.

## Third refresh: cc5382c3

- **What changed in covered files since 0a9bfbaf.** `pi-subagents-need.ts` now also gives a plugin the pi-subagents marker for a skill's tool hook on only `Agent` or `Task` (3dea803b, D-RG17-12), and `state-io.ts` changed in a comment only.
- **What was traced again.** Truth 5. `needsPiSubagents` still counts `forkCount` as before, and the change only sets `skillAgentHook` in more cases, so the fork marker holds. Truths 1 to 4 and 6 to 8 are carried over.
- **What was run.** Nothing of mine. The full check at cc5382c3 is not mine. Its logs show exit 0 for the static checks, unpaired tests, integration, and direct coverage, and 3464 of 3464 adapter and 271 of 271 builtin scenarios.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | SC1 (FMRUN-04): a `context: fork` skill runs its body as the task of a child of the agent type that `agent` names. The child runs in the background by default. With `background: false` the run waits for the result. | ✓ VERIFIED | Install rewrites references only in the body, `description`, `when_to_use`, and `argument-hint` (D-RG17-10), and checks the staged `agent` against the author's (D-RG17-09). With a command namesake and a skill namesake the child runs on the named agent's body and is offered `read`. Both runs fail on bed8b0a9. The lanes are unchanged. |
| 2 | SC2 (FMRUN-04): `Explore`, `Plan`, and `general-purpose` use the recorded mapping. Without pi-subagents the body runs in the main session and a notice says so. | ✓ VERIFIED | The three names hold no colon, so no rewrite reaches them. `plugin-agent.ts` did not change. The fork scenarios and `plugin-agent.test.ts` pass. `Plan` has unit tests only. |
| 3 | SC3 (HTYP-08), background lane: a child that a skill starts carries a marker, and a chain stops at the recorded depth limit with a notice. | ✓ VERIFIED | `run-fork.ts` and `fork-plan.ts` did not change. The limit is one level (D-RG6-06). The scenarios and the `HTYP-08` cases pass. |
| 4 | SC3 (HTYP-08), waiting lane: the same marker and notice. | PASSED (override) | Override: carried from the earlier report (commit f9dcd86e, `06-UAT.md` test 2). Its reason still holds: `fork-child.ts` did not change and registers no fork start point. |
| 5 | SC4a: install no longer warns that `context`, `agent`, or `background` is dropped, and a plugin whose skills fork is marked when pi-subagents is missing. | ✓ VERIFIED | `UNHONORED_FIELDS` is `paths` for a skill, and `hooks` and `paths` for a command. Every `needsPiSubagents` call still passes `forkCount`, and both stage modules still count forks from the staged frontmatter. |
| 6 | SC4b: each behavior has a cucumber scenario that fails without the change. | ✓ VERIFIED | `features/slash-command/fork.feature` gained one scenario, which passes and fails on bed8b0a9. The other 35 fork scenarios did not change. I did not repeat their red runs. |
| 7 | The fork's limits hold, and a fork never runs unlimited or under another agent. | ✓ VERIFIED | `rewriteSourceReferences` keeps `agent` and `disallowed-tools`, and `assertLimitsAndAgent` refuses the install when the staged file would limit other tools or name another agent. The child judge did not change. |
| 8 | In the terminal, a lone Escape stops a waiting typed fork, the footer says so, and the listener goes at every end. | ✓ VERIFIED | The Scenario Outline at `features/skill/fork.feature:851` passed again in a real pseudoterminal with the changed `pi-tui.ts`. `fork-wait-ui.ts` did not change. |

**Score:** 8/8 truths verified (0 present, behavior-unverified; 1 by override).

### Truths that a later decision changed

| Decision | New truth |
| --- | --- |
| D-RG17-06 | `*` in `disallowed-tools` refuses every tool call of a fork, and `mcp__*` every MCP call. The launch of an agent hook holds the rules that `*` stands for, so its child keeps the result tool. |
| D-RG17-09 | A skill or command whose frontmatter YAML refuses is repaired, so its `context`, `agent`, and `background` now apply. The staged file holds the author's tool limits and `agent`, else the install is refused. A lone carriage return counts as a line end. |
| D-RG17-10 | In frontmatter, only `description`, `when_to_use`, and `argument-hint` get Pi names. Every other field keeps the author's names. |
| D-RG17-11 | Install compares no run field besides the limits and `agent`. An alias of an anchor on the `name` line can change `context`, `user-invocable`, or `disable-model-invocation`. |
| D-RG15-01 | The fork's copy of a plugin agent with `memory` has no notes and keeps `Write`, `Edit`, and `Read`. |
| D-RG8-01, D-RG8-06 | A typed line of a `user-invocable: false` skill or command is refused before any fork. A model's read of a skill with `disable-model-invocation: true` starts no fork. |

### Deferred Items

| # | Item | Addressed In | Evidence |
| --- | --- | --- | --- |
| 1 | The hook half of HTYP-08 | Phase 13 | Built. `13-VERIFICATION.md` judges it. |

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts

`verify.artifacts` passes for all ten plans (37 of 37). `fork-child.ts` is still not in `pi.extensions`.

### Key Link Verification

The links of the earlier report still hold by import and call. Of the files that carry them, only the four start points and `index.ts` changed, and each still reaches the runner: `index.ts` builds it, and the typed and model starts call `runTypedFork` or `forks.run`. The fork scenarios exercise every start point.

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| Fork result message | `end.text` | pi-subagents' delegation response | Yes | ✓ FLOWING |
| Child's limits | `rules` | The skill's `disallowed-tools` and the open run's limits | Yes | ✓ FLOWING |
| Child's agent | `frontmatter.agent` | The staged file | The author's value | ✓ FLOWING |
| `forkCount` | Staging results | Stage code of skills and commands | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| A typed command forks to the plugin agent of its own name | cucumber, adapter profile, `features/slash-command/fork.feature`, `--name "plugin agent of its own name"`, with my skill probe appended in a copy | Current code: 2 of 2 scenarios passed. bed8b0a9: 2 of 2 failed, both children were `general-purpose-fork-*` | ✓ PASS |
| A typed skill forks to the plugin agent of its own name | my probe: the skill `reviewer` with `agent: demo:reviewer`, in the same run | Included in the row above | ✓ PASS |
| A forked skill beside a command of the agent's name | the end-to-end probe of the earlier report | Current code: 1 scenario passed, the child is not offered `bash`. It failed on bed8b0a9 | ✓ PASS |
| `agent` value after the rewrite | `rewriteSourceReferences` and `forkFrontmatterOf` with no namesake, then a skill, command, and workflow namesake | `demo:reviewer` in all four | ✓ PASS |
| Alias of the `name` line (RUNFIELDALIAS-01) | my probe: `a: &x none`, `name: &x fork`, `context: *x`, `agent: demo:reviewer` | The body ran in the main session, with no fork | known limit |

The other fork checks of the report at bed8b0a9 are carried over: 35 fork scenarios, and the runner, child entry, staging, and limit unit tests.

### Probe Execution

Step 7c: SKIPPED. The plans declare no probe script.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
| --- | --- | --- | --- |
| FMRUN-04 | 06-01 to 06-10 | ✓ SATISFIED, with the RUNFIELDALIAS-01 limit | Truths 1, 2, and 7 |
| HTYP-08 | 06-01, 06-05, 06-06, 06-09 | ✓ SATISFIED for a child that a skill starts, with the accepted waiting-lane difference | Truths 3 and 4 |

**Closing states.** The HTYP-08 row holds. The FMRUN-04 row now reads `1 + 2` and names D-RG17-11 and RUNFIELDALIAS-01, which this evidence supports: the state 1 scenario in `features/slash-command/fork.feature` passes and fails on the old code, and the open case is the one I reproduced.

### Anti-Patterns Found

No `TBD`, `FIXME`, or `XXX` in the fork, run-settings, staging, or frontmatter modules. The two record-only notes of the earlier report stand: `06-VALIDATION.md` lines 62 and 138 still say that Escape has no scenario, and `06-SECURITY.md` says "the lone Escape byte".

### Known limit

⚠️ **RUNFIELDALIAS-01 (D-RG17-11).** A skill that writes `a: &x none`, `name: &x fork`, and `context: *x` means `context: fork`, but install rewrites the `name` line, the alias falls back to `none`, and the body runs in the main session with no message. The skill's own tool limits still hold. The tool list of the named agent does not apply, because no child starts. The file must define one anchor twice, with one copy on the `name` line. No published plugin with it is known. I do not count it against truth 1 or 7: it needs a file that nobody writes by hand, and it is recorded with an ID and a backlog item. Skills only. An installed plugin that an earlier release staged keeps a rewritten `agent` until the reinstall that the changelog asks for.

### Notes

The decisions of this milestone were settled autonomously, D-RG6-01 to D-RG6-07, D-RG17-06, and D-RG17-09 to D-RG17-11 included, and await the maintainer's review. This report approves none of them. The override of truth 4 is the one acceptance that the records give to the maintainer (`06-UAT.md` test 2).

### Human Verification Required

None.

### Gaps Summary

None.

---

_Verified: 2026-12-24T11:39:55Z_
_Verifier: Claude (gsd-verifier)_
