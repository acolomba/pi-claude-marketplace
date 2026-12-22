---
phase: 13-agent-hooks
verified: 2026-12-22T18:12:40Z
status: human_needed
score: 20/21 must-haves verified
covered_files:
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/INTEGRATIONS.md
  - .planning/codebase/STACK.md
  - .planning/phases/13-agent-hooks/13-01-PLAN.md
  - .planning/phases/13-agent-hooks/13-01-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-02-PLAN.md
  - .planning/phases/13-agent-hooks/13-02-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-03-PLAN.md
  - .planning/phases/13-agent-hooks/13-03-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-04-PLAN.md
  - .planning/phases/13-agent-hooks/13-04-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-05-PLAN.md
  - .planning/phases/13-agent-hooks/13-05-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-06-PLAN.md
  - .planning/phases/13-agent-hooks/13-06-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-07-PLAN.md
  - .planning/phases/13-agent-hooks/13-07-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-08-PLAN.md
  - .planning/phases/13-agent-hooks/13-08-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-09-PLAN.md
  - .planning/phases/13-agent-hooks/13-09-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-10-PLAN.md
  - .planning/phases/13-agent-hooks/13-10-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-11-PLAN.md
  - .planning/phases/13-agent-hooks/13-11-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-12-PLAN.md
  - .planning/phases/13-agent-hooks/13-12-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-13-PLAN.md
  - .planning/phases/13-agent-hooks/13-13-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-14-PLAN.md
  - .planning/phases/13-agent-hooks/13-14-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-15-PLAN.md
  - .planning/phases/13-agent-hooks/13-15-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-16-PLAN.md
  - .planning/phases/13-agent-hooks/13-16-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-17-PLAN.md
  - .planning/phases/13-agent-hooks/13-17-SUMMARY.md
  - .planning/phases/13-agent-hooks/13-CONTEXT.md
  - .planning/phases/13-agent-hooks/13-RESEARCH.md
  - .planning/phases/13-agent-hooks/13-REVIEW-FIX.md
  - .planning/phases/13-agent-hooks/13-REVIEW.md
  - .planning/phases/13-agent-hooks/13-SECURITY.md
  - .planning/phases/13-agent-hooks/13-UPSTREAM-PROBE.md
  - .planning/upstream/pi-subagents-delegation-limits.md
  - .planning/upstream/pi-subagents-hook-lifecycle.md
  - AGENTS.md
  - docs/hooks-compatibility.md
  - docs/output-catalog.md
  - docs/research/claude-agent-hooks.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts
  - extensions/pi-claude-marketplace/bridges/hooks/agent-usage.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/edge/fork-wait-ui.ts
  - extensions/pi-claude-marketplace/fork-child.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - features/hook/agent-failures.feature
  - features/hook/agent-hooks.feature
  - features/hook/agent-install.feature
  - features/hook/agent-isolation.feature
  - features/hook/agent-limits.feature
  - features/hook/agent-offline.feature
  - features/hook/agent-outcomes.feature
  - features/hook/agent-usage.feature
  - features/lib/hook-files.ts
  - features/lib/pi-process.ts
  - features/lib/scripted-model/extension.ts
  - features/lib/scripted-model/script.ts
  - features/skill/fork.feature
  - features/step_definitions/hook/agent-hooks.steps.ts
  - features/step_definitions/hook/agent-install.steps.ts
  - features/step_definitions/hook/agent-isolation.steps.ts
  - features/step_definitions/hook/agent-limits.steps.ts
  - features/step_definitions/hook/agent-outcomes.steps.ts
  - features/step_definitions/skill/fork.steps.ts
  - test/architecture/agent-hook-script.test.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/bridges/hooks/agent-delegation.test.ts
  - test/bridges/hooks/agent-usage.test.ts
  - test/bridges/hooks/dispatch-agent.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/hook-model.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/observed-subagent.test.ts
  - test/bridges/hooks/prompt-request.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/components/hooks/pi-subagents-need.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/resolver-types.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/edge/fork-wait-ui.test.ts
  - test/fork-child.test.ts
  - test/index.test.ts
  - test/integration/agent-hook-budget-conformance.test.ts
  - test/integration/agent-hook-guard-conformance.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/persistence/state-io.test.ts
  - test/platform/subagent-bus.test.ts
covered_digest: "v4:sha256:7e0f986a19abf7abc72ea0bcadb40739e897d17cbb964388fbdce571f18868a4"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 19/21
  gaps_closed:
    - "SC4: each behavior has a cucumber scenario that fails without the change"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Decide whether the {requires pi-subagents} marker satisfies 'the hook is reported as unsupported' in success criterion 3 and HTYP-06."
    expected: "Either the maintainer accepts the marker and D-RG13-04, and the criterion text or an override records that, or the phase changes the report."
    why_human: "The code does what D-RG13-04 records, but the criterion uses a word that the project gives another meaning. D-RG13-04 was settled autonomously and awaits the maintainer's review."
---

# Phase 13: Agent Hooks Verification Report

**Phase goal:** If the maintainer accepts it, an `agent` hook runs its prompt as a pi-subagents child with a limited tool set, and its answer acts as a `prompt` hook's answer does.
**Verified:** 2026-12-22T18:12:40Z, at `7881710c`
**Status:** human_needed
**Re-verification:** Yes, after the gap closure in `7881710c`. The first verification was at `d25d62d1`

The feature works. Agent hooks run on six events, their answers act as designed, and the child is held to its limits. The gap in success criterion 4 is closed: two new scenarios cover the `Stop` denial and Escape, and both fail without the behavior. One item stays open. The maintainer must decide whether the code meets the wording of criterion 3.

D-RG13-01 to D-RG13-04 were settled autonomously and wait for the maintainer's review. This report does not treat them as approved. The one part that the maintainer decided is the amendment of D-RG13-04: an `agent` hook on `SubagentStop` is unsupported and needs `--partial`. Plan text that lists seven eligible events predates it.

## Goal achievement

### Observable truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | The decision has an ID before the plan, and HTYP-06 closes in one of the three states | VERIFIED | `13-CONTEXT.md` held D-RG13-01 to 04 in `69566b80` (2026-12-16). The plans came in `b9d7b86a` (2026-12-22). The PROJECT.md rows and the NFR-5 amendment came in `2a56d04b`, an ancestor of the admission commit `17a76495`. The state sought is state 1. SC4 now supports it, and the wording in SC3 is still open |
| SC2 | With pi-subagents loaded, the hook runs as a child with a limited tool set, and its answer acts for each event | VERIFIED | `dispatch-agent.ts` maps the answer, `agent-delegation.ts` runs one guarded child, and `hook-guard.ts` limits it to `read`, `grep`, `find`, `ls` and the result tool. Scenarios cover the denial on all six events. `SubagentStop` is unsupported by the maintainer's decision |
| SC3 | Without pi-subagents the hook is reported as unsupported, and each thing that pi-subagents cannot give is a named gap with a drafted request | UNCERTAIN | The second half holds. The first half holds in intent but not in its words. See Human verification |
| SC4 | A hook's child carries the HTYP-08 marker, cannot start children without limit, and each behavior has a scenario that fails without the change | VERIFIED | The marker and the depth limit hold. `agent-outcomes.feature:328` and `:377` close the gap. See Gap closure |
| 13-01 | Policy, evidence and unsent requests exist before the code | VERIFIED | Four decision rows, the NFR-5 text identical in `AGENTS.md` and PROJECT.md, and two drafts under `.planning/upstream/` |
| 13-02 | Structured delegation with checked answers and terminal usage | VERIFIED | `platform/subagent-bus.ts` with a fresh context, a budget of 50, and the supervisor bridge off |
| 13-03 | The guard and the session own each child | VERIFIED | `hook-guard.ts`, `fork-child.ts`, and `runtime.cancelAgentChecks()` at `session_shutdown`. The guard conformance test runs against the real peer |
| 13-04 | Failure notices without child details, and per-event deadlines | VERIFIED | `hook-labels.ts`, `timeout.ts`, and `agent-failures.feature` |
| 13-05 | Scripted children in the harness | VERIFIED | `features/lib/scripted-model/`. The agent scenarios run on it |
| 13-06 | The inventory flags eligible hooks only | VERIFIED | `recordAgentHook` is called by `hooks-resolution.ts:131` and `skill-hooks-resolution.ts:67` |
| 13-07 | Agent and prompt checks share 12 slots | VERIFIED | `dispatch.ts`. The CR-01 fix is present |
| 13-08 | Install and update keep the requirement per committed source | VERIFIED | `install-outcome.ts:1334` and `:1496`, and `update-swap.ts:912-950`. The WR-02 fix is present at `:913` |
| 13-09 | Guarded evaluation and one usage report | VERIFIED | `dispatch-agent.ts` and `agent-usage.ts`, with passing unit tests |
| 13-10 | Install and enable rows show the requirement | VERIFIED | `needsPiSubagents` is used in the install, cascade and enable projections |
| 13-11 | List and info show the requirement | VERIFIED | `list-installed-row.ts:68`, `info.ts:3771`, and `agent-install.feature:156` |
| 13-12 | An agent-only plugin installs without consent, and a denial reaches the model | VERIFIED | `agent-hooks.feature`. The count of seven events is now six |
| 13-13 | Outcomes for input, tool and Stop events, and safe failures | VERIFIED | `agent-outcomes.feature` and `agent-failures.feature`. `dispatch-agent.test.ts` holds the Stop answer with `impossible` ignored. `agent-outcomes.feature:328` shows the continuation and its cap |
| 13-14 | The child is isolated, and other sessions start no check | VERIFIED | `agent-isolation.feature` and `agent-offline.feature` |
| 13-15 | One usage record, 12 slots, 50 calls | VERIFIED | `agent-usage.feature`, `agent-limits.feature`, and the budget conformance test |
| 13-16 | The marker, activation after reload, and recovery | VERIFIED | `agent-install.feature`. I ran two of its scenarios after the full check |
| 13-17 | The guide and the evidence index | VERIFIED | `docs/hooks-compatibility.md`, "Agent hooks", states the limits, the charges and the open cases |

**Score:** 20/21 truths verified. None failed, and one is uncertain. No truth is present with its behavior unverified.

### Required artifacts

`verify.artifacts` exits 0 for all 17 plans, with 63 of 63 artifacts passed. I read the core source files, and none is a stub. `CHANGELOG.md`, which plan 13-17 lists in its files, is unchanged because no pull request number exists yet.

### Key link verification

The plans declare 59 links. `verify.key-links` recognizes 6, because it looks for full paths. I traced the rest by hand.

| Group | Count | Result |
| --- | --- | --- |
| Recognized by the tool | 6 | WIRED |
| Source file names the target file | 38 | WIRED |
| Feature files to step files, bound by step text | 11 | WIRED, the scenarios run |
| `handler-types.ts` and `handler-router.ts` | 1 | WIRED in the reverse direction |
| `pi-subagents-need.ts` to the hooks schema | 1 | WIRED through `./schema.ts` |
| `plugin-resolver.ts` to `pi-subagents-need.ts` | 1 | WIRED through `agentHookFlags` from `hooks-resolution.ts` |
| `INTEGRATIONS.md` to the usage record | 1 | The document describes `pi.appendUsage` and does not name the file |

### Data-flow trace

| Artifact | Data | Source | Status |
| --- | --- | --- | --- |
| `dispatch-agent.ts` | The verdict | The structured result of the child's terminal report | FLOWING |
| `agent-usage.ts` | The usage | The child's terminal report, recorded once in the session file | FLOWING |
| `list-installed-row.ts`, `info.ts` | The marker | `agentHook` and `skillAgentHook` in `state.json`, and the live companion probe | FLOWING |

### Checks run

| Check | Result |
| --- | --- |
| Full `npm run check` of `7881710c`, run by the caller, log `.gsd/check-7881710c.log` | Passed, exit 0. 3,181 adapter scenarios and 262 builtin scenarios |
| Both new scenarios in a scratch copy of `7881710c` | 2 passed, 34 steps |
| The same scenarios with the `Stop` denial ignored and the caller's abort signal dropped | 2 failed, each at its own assertion |
| Focused unit tests of seven agent hook test files, at `d25d62d1` | 199 passed, 0 failed, 0 skipped. The full check covers them at `7881710c` |
| `agent-install.feature`, filtered by name, at `d25d62d1` | 2 scenarios passed, 30 steps |
| `verify.commits` over the commits that the summaries name | All valid |
| Debt markers and skipped tests in the changed files | None |

No plan names a shell probe.

### Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| HTYP-06 | All 17 plans | NEEDS HUMAN | The feature ships, with scenarios that fail without the change. The sentence "Without pi-subagents, the hook is reported as unsupported" needs the maintainer's reading. REQUIREMENTS.md still says Pending |
| HTYP-08 | Phase 6, named by SC4 | SATISFIED for hook children | `allowNestedSubagents: false`, a launch entry that `fork-child.ts` must read before any call, limits on `Agent` and `Workflow`, and no check in a background child. `agent-isolation.feature` covers these |

REQUIREMENTS.md maps no other requirement to this phase.

### Anti-patterns found

The stale text that the first verification listed is corrected in `timeout.ts`, `docs/output-catalog.md` and `docs/research/claude-agent-hooks.md`. The new code has no debt markers. Two items remain, for information only:

- `docs/research/claude-hook-handler-types.md:113` still says that no duplicate key is known for `agent` and other types.
- The guide states two edge cases that no scenario covers. pi-subagents can apply an `ask` rule through its watchdog model, which the guide itself says is not covered. Pi skips waiting checks when stopped checks hold all 12 slots, and unit tests in `dispatch.test.ts` cover that. The first is behavior of pi-subagents, and the second is a failure limit, so I do not count either as a gap.

## Human verification required

### 1. The wording of success criterion 3

**Test:** Decide whether `{requires pi-subagents}` counts as "reported as unsupported".

**What the code does without pi-subagents:**

- `info` shows the plugin as available, with the marker and no unsupported reason.
- `install` succeeds without `--partial`. Its row has severity `warning` and `{requires pi-subagents}`.
- `list` and `info` keep the marker.
- When the event fires, the action proceeds, no child starts, and no notice appears.

**My reading:** the intent is met, because the user is told and the hook does not run. The words are not met. In this project "unsupported" means `{unsupported hooks}` and a required `--partial`, and an agent hook gets that result only on `SubagentStop`. D-RG13-04 chose the marker on purpose. That choice matches the project's rule that a missing companion never blocks an install. The decision still awaits review.

**Expected:** if the maintainer accepts the marker, correct the criterion and the HTYP-06 text, or record an override like this one. I have not applied it.

```yaml
overrides:
  - must_have: "Without pi-subagents, the hook is reported as unsupported"
    reason: "D-RG13-04: the {requires pi-subagents} marker reports it, and the hook is skipped without forcing --partial"
    accepted_by: "<maintainer>"
    accepted_at: "<timestamp>"
```

**Why human:** it is a choice about the contract, and the decision behind it is not approved.

## Gap closure

Both new scenarios prove the behavior that they name.

**"Denials on Stop continue the run eight times before the ninth is overridden"** (`agent-outcomes.feature:328`). It requires nine different children. Each child reads the current reply and the correct `stop_hook_active` value, and gets no history. Every main model call must hold all earlier replies and the feedback `[agent hook]: Try again.` The run ends after the ninth reply with one cap notice.

**"Escape in the terminal cancels a running check and the action"** (`agent-outcomes.feature:377`). It runs Pi in a terminal and presses Escape only after the child's first model call. Pi must show `aborted`, and the check must end as `cancelled` with one cancel request on the event bus. The Bash command must leave no file.

**Failing controls.** The caller ran one for each scenario, and I read both logs. I also ran my own in a scratch copy outside the repository. With the denial ignored only on `Stop`, the first scenario failed with 1 child instead of 9. With the caller's abort signal dropped, the second failed because `aborted` did not appear within 15 seconds. With the code restored, both passed.

The guide no longer says that the `Stop` denial lacks a scenario, and item 13 of 13-SECURITY.md is closed.

No gaps remain.

---

_Verified: 2026-12-22T18:12:40Z_
_Verifier: Claude (gsd-verifier)_
