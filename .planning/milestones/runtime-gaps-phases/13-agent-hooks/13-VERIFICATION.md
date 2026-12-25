---
phase: 13-agent-hooks
verified: 2026-12-24T11:40:45Z
status: passed
score: 21/21 must-haves verified
covered_files:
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
  - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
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
  - test/orchestrators/run-settings/limit-rules.test.ts
  - test/orchestrators/run-settings/mcp-limits.test.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
  - test/persistence/state-io.test.ts
  - test/platform/subagent-bus.test.ts
covered_digest: "v4:sha256:d21f099013bdd8228cbd25870472dd5d0c680cddf177c5a8f3ff2a5f2dbf6f28"
behavior_unverified: 0
overrides_applied: 0
overrides:
  - must_have: "Without pi-subagents, the hook is reported as unsupported"
    reason: "The maintainer accepts that the {requires pi-subagents} marker reports it and that the hook is skipped without forcing --partial (D-RG13-04). The criterion and HTYP-06 now say so."
    accepted_by: "acolomba"
    accepted_at: "2026-12-22T18:15:14Z"
re_verification:
  previous_status: passed
  previous_score: 21/21
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 13: Agent Hooks Verification Report

**Phase goal:** If the maintainer accepts it, an `agent` hook runs its prompt as a pi-subagents child with a limited tool set, and its answer acts as a `prompt` hook's answer does.
**Verified:** 2026-12-24T11:40:45Z, at `cc5382c3`
**Status:** passed, 21/21
**Re-verification:** Yes. Later phases of the milestone and a merge from `main` changed covered files after the report of 2026-12-22 (`33e8a5aa`).

The phase goal still holds on the current code. Agent hooks run on six events, their answers act as designed, and the child is held to its limits, also under the new `*` tool limit.

D-RG13-01 to D-RG13-04, D-RG15-01 to D-RG15-03 and D-RG17-06 were settled autonomously and wait for the maintainer's review. This report does not treat them as approved. The maintainer did decide two parts of D-RG13-04: an `agent` hook on `SubagentStop` is unsupported and needs `--partial`, and a missing pi-subagents is reported with the marker.

## Second refresh

Two fixes and some documents changed after `bed8b0a9`. Of the covered files, only `docs/output-catalog.md` and `docs/skills-commands-compatibility.md` changed, in text about installed skill and command frontmatter (D-RG17-09 as amended, D-RG17-10). No agent hook text changed.

The fixes `f4480939` and `6303b5e1` changed no covered file. One reaches this phase's code path: `skill-hooks-resolution.ts`, which records `skillAgentHook`, reads a skill through `parseSkillSourceFrontmatter`, which now reads a lone carriage return as a line end. Truths 13-06, 13-08 and 13-16 still hold. The HTYP-06 and HTYP-08 closing rows did not change.

No test was run for this refresh. The logs of the full check at `ed2064a1` show exit 0 for integration, unpaired tests, direct coverage, static checks and cucumber, with 3,460 adapter and 271 builtin scenarios passed. Later commits changed records only. All other truths, and the results below, carry over from `bed8b0a9`.

## Third refresh

One fix, `3dea803b` (D-RG17-12, amends D-RG13-04), changed covered files after `0a9bfbaf`. `skillAgentHook` now also records a skill's tool hook whose matcher is an exact list of only `Agent` and `Task`, and a skill's `PostModelSwitch` matcher mismatch is reported. D-RG17-12 was settled autonomously and waits for the maintainer's review.

Traced again: 13-06, 13-08, 13-16, SC3 and HTYP-06. They hold. The new test reads the same partitioned config as the agent hook test, so a dropped, mismatched, forked or never-run declaration adds no requirement. The only reader of the flag that interprets it is `needsPiSubagents`; `info`, install and update pass it on, and no bridge reads it, so the wider meaning starts no check. The two changed documents keep the agent hook rule. A plugin that an earlier build installed shows the marker for such a skill tool hook only after a reinstall, an update to a new version, or a disable and enable.

No test was run for this refresh. The logs of the full check at `cc5382c3` show exit 0 for integration, unpaired tests, direct coverage, static checks and cucumber, with 3,464 adapter and 271 builtin scenarios passed. All other truths and results carry over.

## Re-verification

### What changed and was traced again

| Change | Effect on this phase | Result |
| --- | --- | --- |
| D-RG17-06: `*` and `mcp__*` tool limits | `hook-guard.ts:87` puts `namedRules(active)` in the child's launch, so the launch holds the rules that `*` stands for and not `*`. The four inspection tools are removed, and `structured_output` stays callable | Holds. `agent-isolation.feature:274` shows that the child is offered only `structured_output` and gives its verdict. With `namedRules` removed in a scratch copy, that scenario fails: the delegation ends `failed` |
| Phase 14: `mcp_tool` hooks | `mcp_tool` joins the runnable types, `usesNetwork` and a dedupe key. A failed `mcp_tool` guard adds a notice line. The `agent` entry, the 12 slots and the failure notices of agent checks are unchanged | Holds. `dispatch-agent.ts` and `agent-delegation.ts` are unchanged. Agent hooks do not call `onFailureBlock`, so `onFailure: "block"` still denies nothing |
| Phase 14: record facts for MCP tool hooks | `replaceAgentHook` became `replaceHookFacts` and `addHookFacts`, which handle `agentHook` and `skillAgentHook` with the new facts | Holds. A failed skills commit still adds the facts of the new staging (WR-02, `update-swap.ts`) |
| Phase 15: agent memory (D-RG15) | It changes the agent files that the extension converts. The hook's runtime agent registers no memory field, and `subagent-bus.ts` and `agent-delegation.ts` are unchanged | No effect. The child still has no Write or Edit tool |
| D-RG17-07: a `once` prompt hook on an impossible stop condition | Prompt hooks only. An agent check still ignores `impossible` (D-RG13-03) and counts as a success only on `ok: true` | No effect |
| Scope-root and workflow-folder work merged from `main` | The session-start hydrate takes the project scope only when it is trusted and distinct from the user scope (D-SI-01). The agent hook's own trust check is unchanged | Holds. The offline and isolation scenarios pass |

### Truths that a later decision changed

| Old truth | New truth | Decision |
| --- | --- | --- |
| Plan 13-03 and D-RG5-04: an unknown name in `disallowed-tools`, `*` included, limits nothing in the child's guard | `*` removes all four inspection tools and `mcp__*` refuses every MCP tool. The child keeps `structured_output` | D-RG17-06 |
| Plans 13-12 and 13-17: seven eligible events and eight mismatches | Six eligible events, eight mismatches, and `SubagentStop` unsupported | D-RG13-04, amended by the maintainer on 2026-12-22 |

## Goal achievement

### Observable truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| SC1 | The decision has an ID before the plan, and HTYP-06 closes in one of the three states | VERIFIED | D-RG13-01 to 04 are in PROJECT.md. HTYP-06 closes as 1 + 3 in "Closing states" (D-RG17-03) |
| SC2 | With pi-subagents loaded, the hook runs as a child with a limited tool set, and its answer acts for each event | VERIFIED | `dispatch-agent.ts` maps the answer, `agent-delegation.ts` runs one guarded child, and `hook-guard.ts` limits it to `read`, `grep`, `find`, `ls` and the result tool. The agent scenarios pass. `SubagentStop` is unsupported by the maintainer's decision |
| SC3 | Without pi-subagents the row says `{requires pi-subagents}`, the plugin installs without `--partial`, the hook is skipped, and each thing that pi-subagents cannot give is a named gap with a drafted request | VERIFIED | `agent-install.feature:7` and `:43`. The criterion's wording now matches the code. The drafts are `pi-subagents-delegation-limits.md` and `pi-subagents-hook-lifecycle.md`, both still present and unsent |
| SC4 | A hook's child carries the HTYP-08 marker, cannot start children without limit, and each behavior has a scenario that fails without the change | VERIFIED | `allowNestedSubagents: false` (`agent-delegation.ts:177`), the launch always holds `Agent` and `Workflow`, and `agent-isolation.feature:132` passes. The `Stop` denial and Escape scenarios (`agent-outcomes.feature:328`, `:377`) pass |
| 13-01 | Policy, evidence and unsent requests exist before the code | VERIFIED | Four decision rows. The agent-hook sentence of NFR-5 is identical in `AGENTS.md` and PROJECT.md |
| 13-02 | Structured delegation with checked answers and terminal usage | VERIFIED | `platform/subagent-bus.ts`, unchanged. Its unit tests pass |
| 13-03 | The guard and the session own each child | VERIFIED | `hook-guard.ts`, `fork-child.ts`, `runtime.cancelAgentChecks()`. The guard conformance test passes |
| 13-04 | Failure notices without child details, and per-event deadlines | VERIFIED | `hook-labels.ts`, `timeout.ts`, `agent-failures.feature` |
| 13-05 | Scripted children in the harness | VERIFIED | The agent scenarios run on `features/lib/scripted-model/` |
| 13-06 | The inventory flags eligible hooks only | VERIFIED | `recordAgentHook` in `hooks-resolution.ts:134` and `skill-hooks-resolution.ts:86` |
| 13-07 | Agent and prompt checks share 12 slots | VERIFIED | `dispatch.ts` changed only its failure notices. `agent-limits.feature` passes |
| 13-08 | Install and update keep the requirement per committed source | VERIFIED | `install-outcome.ts` and `replaceHookFacts` in `update-swap.ts`, with passing unit tests |
| 13-09 | Guarded evaluation and one usage report | VERIFIED | `dispatch-agent.ts` and `agent-usage.ts`, unchanged, with passing unit tests |
| 13-10 | Install and enable rows show the requirement | VERIFIED | `needsPiSubagents` in `install-outcome.ts`, `install-cascade.ts` and `enable-disable.ts` |
| 13-11 | List and info show the requirement | VERIFIED | `list-installed-row.ts:70`, `info.ts:3849`, `agent-install.feature` |
| 13-12 | An agent-only plugin installs without consent, and a denial reaches the model | VERIFIED | `agent-hooks.feature`. The event count is the amended one above |
| 13-13 | Outcomes for input, tool and Stop events, and safe failures | VERIFIED | `agent-outcomes.feature`, `agent-failures.feature` |
| 13-14 | The child is isolated, and other sessions start no check | VERIFIED | `agent-isolation.feature`, `agent-offline.feature` |
| 13-15 | One usage record, 12 slots, 50 calls | VERIFIED | `agent-usage.feature`, `agent-limits.feature`, the budget conformance test |
| 13-16 | The marker, activation after reload, and recovery | VERIFIED | `agent-install.feature` |
| 13-17 | The guide and the evidence index | VERIFIED | `docs/hooks-compatibility.md`, "Agent hooks", now also states the behavior under `*` |

**Score:** 21/21 truths verified. No truth is present with its behavior unverified.

### Required artifacts

`verify.artifacts` exits 0 for all 17 plans, with 63 of 63 artifacts passed.

### Key link verification

The plans declare 59 links. `verify.key-links` recognizes 6, as before, because it looks for full paths. The first report traced the rest by hand. This pass traced again only the links that a later change touched: guard to limit compiler, launch to `fork-child.ts`, delegation to guard, record facts to list and info rows. All are wired.

### Data-flow trace

| Artifact | Data | Source | Status |
| --- | --- | --- | --- |
| `dispatch-agent.ts` | The verdict | The structured result of the child's terminal report | FLOWING |
| `agent-usage.ts` | The usage | The child's terminal report, recorded once in the session file | FLOWING |
| `list-installed-row.ts`, `info.ts` | The marker | `agentHook` and `skillAgentHook` in `state.json`, and the live companion probe | FLOWING |

### Behavioral spot-checks

| Check | Result |
| --- | --- |
| 8 agent hook feature files, `adapter` profile, at `bed8b0a9` | 88 scenarios and 1,836 steps passed |
| Failing control: `agent-isolation.feature:274` in a scratch copy with `namedRules` removed from the guard | 1 scenario failed, as expected |
| Unit tests: guard, fork child, agent dispatch, delegation, usage, model, request, observer, deadline, companion need, event bus | 429 passed, 0 failed, 0 skipped |
| Unit tests: dispatch, handler router, runtime, labels, handler types, hook resolution, list rows, tool limits | 1,004 passed, 0 failed, 0 skipped |
| Unit tests: install, update, enable, cascade, info, state, resolver, event router, extension entry | 2,622 passed, 0 failed, 0 skipped |
| `agent-hook-budget-conformance` and `agent-hook-guard-conformance` | 5 passed |

The full suites were not run in this pass. The caller's logs for `222c0896` show exit 0 for integration, static checks, unpaired tests and direct coverage, and a second cucumber run with 3,459 adapter and 271 builtin scenarios passed. The first cucumber run exited 1. No file outside documents and planning records changed after that commit.

No plan names a shell probe.

### Requirements coverage

| Requirement | Source | Status | Evidence |
| --- | --- | --- | --- |
| HTYP-06 | All 17 plans | SATISFIED | The feature ships with scenarios. The turn limit is a named companion gap with a drafted request. The closing row (1 + 3) and its four named scenarios exist and pass |
| HTYP-08 | Phase 6, named by SC4 | SATISFIED for hook children | `allowNestedSubagents: false`, a launch entry that `fork-child.ts` must read before any call, limits on `Agent` and `Workflow`, and no check in a background child |

REQUIREMENTS.md maps no other requirement to this phase.

### Anti-patterns found

No debt markers in the covered source, feature or test files. The stale sentence about duplicate keys in `docs/research/claude-hook-handler-types.md`, listed by the last report, is now correct.

Two items are for information only:

- Outside this phase: the MCP tool sentence of NFR-5 differs between `AGENTS.md` ("a tool of a connected MCP server") and PROJECT.md ("a tool of an MCP server ... which connects the server when needed"). It came with Phase 14. The agent hook sentence agrees.
- Under `*`, the child's own judge has no rule for a tool that no rule names, because the launch leaves out `*`. The empty tool list of the runtime agent keeps such tools away. `agent-isolation.feature:274` shows that pi-subagents 0.89.2 offers only `structured_output`.

## Human verification required

None. The one item of the earlier report, the wording of criterion 3, was answered by the maintainer on 2026-12-22.

No gaps remain.

---

_Verified: 2026-12-24T11:40:45Z_
_Verifier: Claude (gsd-verifier)_
