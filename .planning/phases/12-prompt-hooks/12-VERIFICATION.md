---
phase: 12-prompt-hooks
verified: 2026-12-24T11:40:07Z
status: passed
score: 17/17 must-haves verified
covered_files: [".planning/phases/12-prompt-hooks/12-01-PLAN.md",".planning/phases/12-prompt-hooks/12-01-SUMMARY.md",".planning/phases/12-prompt-hooks/12-02-PLAN.md",".planning/phases/12-prompt-hooks/12-02-SUMMARY.md",".planning/phases/12-prompt-hooks/12-03-PLAN.md",".planning/phases/12-prompt-hooks/12-03-SUMMARY.md",".planning/phases/12-prompt-hooks/12-04-PLAN.md",".planning/phases/12-prompt-hooks/12-04-SUMMARY.md",".planning/phases/12-prompt-hooks/12-05-PLAN.md",".planning/phases/12-prompt-hooks/12-05-SUMMARY.md",".planning/phases/12-prompt-hooks/12-06-PLAN.md",".planning/phases/12-prompt-hooks/12-06-SUMMARY.md",".planning/phases/12-prompt-hooks/12-07-PLAN.md",".planning/phases/12-prompt-hooks/12-07-SUMMARY.md",".planning/phases/12-prompt-hooks/12-08-PLAN.md",".planning/phases/12-prompt-hooks/12-08-SUMMARY.md",".planning/phases/12-prompt-hooks/12-09-PLAN.md",".planning/phases/12-prompt-hooks/12-09-SUMMARY.md",".planning/phases/12-prompt-hooks/12-10-PLAN.md",".planning/phases/12-prompt-hooks/12-10-SUMMARY.md",".planning/phases/12-prompt-hooks/12-11-PLAN.md",".planning/phases/12-prompt-hooks/12-11-SUMMARY.md",".planning/phases/12-prompt-hooks/12-12-PLAN.md",".planning/phases/12-prompt-hooks/12-12-SUMMARY.md",".planning/phases/12-prompt-hooks/12-13-PLAN.md",".planning/phases/12-prompt-hooks/12-13-SUMMARY.md",".planning/phases/12-prompt-hooks/12-CONTEXT.md",".planning/phases/12-prompt-hooks/12-RESEARCH.md",".planning/phases/12-prompt-hooks/12-REVIEW-FIX.md",".planning/phases/12-prompt-hooks/12-REVIEW.md",".planning/phases/12-prompt-hooks/12-SECURITY.md",".planning/phases/12-prompt-hooks/12-UPSTREAM-PROBE.md",".planning/phases/12-prompt-hooks/12-VALIDATION.md","docs/hooks-compatibility.md","docs/research/claude-prompt-hooks.md","extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts","extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts","extensions/pi-claude-marketplace/bridges/hooks/settle.ts","extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts","extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts","extensions/pi-claude-marketplace/bridges/hooks/timeout.ts","extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts","extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts","extensions/pi-claude-marketplace/platform/pi-api.ts","features/hook/handler-types.feature","features/hook/prompt-failures.feature","features/hook/prompt-hooks.feature","features/hook/prompt-offline.feature","features/hook/prompt-outcomes.feature","features/hook/prompt-stops.feature","features/lib/hook-files.ts","features/lib/real-subagent-child.ts","features/lib/scripted-model/extension.ts","features/lib/scripted-model/script.ts","features/plugin/subagent-child.feature","features/skill/hooks.feature","features/step_definitions/hook/prompt-failures.steps.ts","features/step_definitions/hook/prompt-hooks.steps.ts","features/step_definitions/hook/prompt-install.steps.ts","features/step_definitions/hook/prompt-offline.steps.ts","features/step_definitions/hook/prompt-outcomes.steps.ts","features/step_definitions/hook/prompt-stops.steps.ts","features/step_definitions/plugin/subagent-hooks.steps.ts","rule-packs/architecture.json","test/architecture/pi-ai-chokepoint.test.ts","test/bridges/hooks/dispatch-prompt.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/exec-result.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-labels.test.ts","test/bridges/hooks/hook-model.test.ts","test/bridges/hooks/http-exec.test.ts","test/bridges/hooks/observed-subagent.test.ts","test/bridges/hooks/prompt-registry.ts","test/bridges/hooks/prompt-request.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/subagent-lifecycle.test.ts","test/bridges/hooks/timeout.test.ts","test/domain/components/hooks/handler-types.test.ts","test/domain/components/hooks/hook-verdict.test.ts","test/domain/components/hooks/partition.test.ts","test/domain/hooks-resolution.test.ts","test/domain/skill-hooks-resolution.test.ts","test/orchestrators/plugin/info.test.ts","test/orchestrators/plugin/update-swap.test.ts","test/platform/pi-api.test.ts"]
covered_digest: "v4:sha256:2ad4505f364a2e7c2459b9ba18aa11a0a9026fa52c86397da93085fe6367ac86"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
re_verification:
  previous_status: passed
  previous_score: 17/17
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 12 prompt hooks verification

**Passed** at `cc5382c3`. HTYP-05 still holds on the current code. D-RG12-01 through D-RG12-05 and the later D-RG13 and D-RG17 rows were settled autonomously and await maintainer review. This note is not an approval.

**Goal.** If the maintainer accepts it, a `prompt` hook sends its prompt and the hook input to a model, and its `{ok, reason, impossible}` answer acts for each event as in Claude Code.

## Re-verification

The previous report passed at `1abde297` and was written in `ad268dbe`. Later phases changed 39 of its covered files. At the refresh at `bed8b0a9`, the last source change was in `222c0896`. `222c0896..bed8b0a9` changes no file under `extensions/`, `test/`, `features/`, `scripts/` or `rule-packs/`.

What changed for this phase:

- **D-RG17-07 (new behavior).** An `ok: true` answer now carries `succeeded`, and so does `impossible: true` with `ok: false` on a stop event (`f101d0af`, `db368be8`). A skill's `once` prompt hook goes after that answer. This amends D-RG10-03.
- **D-RG13-01 and D-RG13-04 (agent hooks).** The twelve slots and the observer-only skip now cover prompt and agent hooks together. `selectPromptModel` takes a handler type, `promptInput` is exported, and `dispatch-agent.ts` uses both, plus `verdictOf`. `hook-verdict.ts` itself has no commit since the old report.
- **Other phases.** `dispatch.ts`, `handler-router.ts`, `handler-types.ts`, `hook-labels.ts`, `timeout.ts`, `exec-result.ts` and `update-swap.ts` gained MCP tool, agent and record-fact code. `handler-types.feature` now uses `PermissionRequest` as the unsupported sibling, because `mcp_tool` runs.

Traced again: the prompt executor and its verdict mapping, slot admission and queued-owner checks, deduplication, `once` spending on every dispatch lane, model selection, request building, Stop history, event admission, failure notices, timeouts, and the hook refresh after an update. No truth broke.

What I ran, all exit 0:

| Run | Result |
|---|---|
| 18 named test files under `test/bridges/hooks`, `test/domain`, `test/platform` and `test/architecture` | 1330 tests, 1330 passed, 0 skipped |
| Adapter cucumber: `prompt-failures`, `prompt-hooks`, `prompt-offline`, `prompt-outcomes`, `prompt-stops` | 57 scenarios passed |
| Adapter cucumber: `skill/hooks`, `subagent-child` and `handler-types`, filtered to the prompt, `once` prompt and child prompt names | 19 scenarios passed |

I did not run the full suites. The logs of the gate at `222c0896` (`/home/acolomba/.claude/jobs/cfe5edaa/tmp/p17c/`) show integration, unpaired, static and coverage runs at exit 0 and a second cucumber run with exit 0.

### Third refresh, `bed8b0a9` to `cc5382c3`

Among the phase's covered files, only `docs/hooks-compatibility.md`, `features/skill/hooks.feature` and `test/domain/skill-hooks-resolution.test.ts` differ. No file under `bridges/hooks` changed. The five changed lines of the guide are outside its prompt hook section, and the other two files only gain cases (D-RG17-12). So I traced again 12-13 and the two D-RG17-07 behaviors. Both still hold, and the cited line numbers are unchanged. All other rows are carried over from the refresh at `bed8b0a9`.

I ran no test. The gate logs at `cc5382c3` (`/home/acolomba/.claude/jobs/cfe5edaa/tmp/p17g/`) show integration, unpaired, coverage, static and cucumber at exit 0, with 3464 of 3464 adapter and 271 of 271 builtin scenarios passed. That covers `features/skill/hooks.feature:838,878`.

## Goal achievement

### Observable truths

Paths are relative to the extension's `bridges/hooks`, its test directory or `features/hook` where clear.

| Source | Truth | Status | Evidence |
|---|---|---|---|
| SC1 | Record a decision before planning and choose a requirement closure state | VERIFIED | The five D-RG12 rows are in `.planning/PROJECT.md`. `REQUIREMENTS.md` closes HTYP-05 in state 1. The ordering of the decision before the plan is history that the earlier report checked. |
| SC2 | Substitute hook input and use the selected model in the main session and child | VERIFIED | `dispatch-prompt.ts:164` builds the event from the calling session. `prompt-hooks.feature:319-529` and `features/plugin/subagent-child.feature:860-930` inspect requests and selection. All passed. |
| SC3 | Apply a denial per event, including `continueOnBlock`, and handle malformed answers | VERIFIED | `dispatch-prompt.ts:64-99`. `prompt-outcomes`, `prompt-stops`, `prompt-failures` and the Bash cases passed. R5 names Pi's post-tool limit. |
| SC4 | Scripted scenarios distinguish each behavior from a missing evaluator | VERIFIED | The 57 scenarios assert call ledgers, tool effects, saved charges, warnings and child feedback. `compareCalls` in `prompt-hooks.steps.ts:201` compares every call, so an extra call fails. |
| 12-01 | Limit authorization to eligible session events and disclose cost and data | VERIFIED | NFR-5 still names D-RG12-01. `prompt-offline.feature` passed its 8 scenarios. |
| 12-02 | Use Pi's registry without a direct model dependency | VERIFIED | `rule-packs/architecture.json:69` holds `pi-ai-chokepoint`, and its test passed. No extension file imports pi-ai. It stays a dev dependency. The one `streamSimple` call is in `dispatch-prompt.ts`. |
| 12-03 | Show a safe cause and preserve prior denials while ending a call | VERIFIED | `hook-labels.ts:240,269`, `dispatch.ts:657-659`, `event-adapters.ts:447`, `dispatch.test.ts:3744,3789`. |
| 12-04 | Keep scripts independent and distinguish mismatched from unsupported | VERIFIED | `prompt-hooks.feature:6,44` passed. The mismatch and mixed-plugin cases in `handler-types.feature` passed. Partition tests passed. |
| 12-05 | Bound each event to twelve live evaluations, including native Edit pairs | VERIFIED, amended by D-RG13-01 | Prompt and agent hooks now share the twelve (`dispatch.ts:277,335,395`). `dispatch.test.ts:7196-7927` covers admission, mixed waiters, edit pairs and capacity. `observed-subagent.ts` leaves both model types out for an observed child. |
| 12-06 | Make one bounded tool-free request, reject unusable replies and account once | VERIFIED | `hook-model.ts:7`, `dispatch-prompt.ts:99-285`, `domain/components/hooks/hook-verdict.ts`. The paired tests passed. |
| 12-07 | Use bounded history only on acting stop events and apply the feedback cap | VERIFIED | `prompt-request.ts:102-120` keeps the 64,000 limit. `settle.ts:245,603` supplies the preview. `settle.test.ts:2777` passed. |
| 12-08 | Admit seven events, retain eight mismatches and allow recovery | VERIFIED | `handler-types.ts:27-45` leaves `prompt` on the same seven events. `handler-types.feature:329,386,440,539` passed. |
| 12-09 | Check Bash effects, selection, substitution, usage and concurrency | VERIFIED | `prompt-hooks.feature:69-700` passed, including saturation and the queued uninstall. |
| 12-10 | Stop rejected input and preserve successful or failed tool results | VERIFIED | `prompt-outcomes.feature` passed. |
| 12-11 | Continue on Stop and isolate the acting child | VERIFIED | `prompt-stops.feature` and `subagent-child.feature:860,881,897` passed. |
| 12-12 | Fail open with a safe warning and keep offline operations offline | VERIFIED | `prompt-failures.feature` and `prompt-offline.feature` passed. |
| 12-13 | Explain selection, exposure, outcomes, limits and recovery | VERIFIED | `docs/hooks-compatibility.md:866-958` matches the code, with the shared slots. Its `once` row at line 1286 cites D-RG17-07. |

### Behavior added after the phase

D-RG17-07 is not one of the phase's 17 must-haves, so the score does not count it. It changes the prompt executor, so I traced it.

| Behavior | Status | Evidence |
|---|---|---|
| A skill's `once` prompt hook goes after `ok: true`, or after `impossible: true` on a stop event | VERIFIED | `dispatch-prompt.ts:69-83` sets `succeeded`. Every lane runs through `runHooks`, which calls `spendOnceHooks` (`skill-hook-overlay.ts:246`). `features/skill/hooks.feature:838,878` passed. `dispatch-prompt.test.ts` asserts the mark. |
| A denial, a failed request and an unreadable answer keep it | VERIFIED | Only those two branches set the mark. The paired tests assert the exact denial and failure results without it. `dispatch.test.ts:4498` checks that an unmarked run keeps the hook. |

### Required artifacts and key links

The artifact checker passed 45 of 45 declarations across the 13 plans. The link checker recognized 6 of 40, as before. The other 34 were traced by hand in the earlier report. I traced again the ones that the later changes touch.

| From | To | Result |
|---|---|---|
| Handler types and routing | Dispatch and live registration | VERIFIED. `handler-router.ts:70-81` keys prompt and agent hooks alike and runs `dispatchPromptHook` for `prompt`. The winning copy keeps the registration (`dispatch.ts:248`). |
| Dispatch | Prompt executor | VERIFIED. `runModel` checks registration, trust, generation and abort before and after queueing. A pending provider holds its slot. |
| Pi API types and registry | Model selector and request | VERIFIED. `platform/pi-api.ts:102`. |
| Parsed verdict | Event adapter or settle | VERIFIED. Input, tool and stop mapping is unchanged apart from the success mark. |
| Scripted provider | Installed scenarios | VERIFIED. The harness gained agent-child records, and the prompt ledgers still pass. |
| Decisions and probe | Compatibility guide and architecture rules | VERIFIED. |

### Data-flow trace

| Value | Source and consumer | Status |
|---|---|---|
| Request | `buildPayload` and `serializeWithTruncation` feed `buildPromptRequest`, which uses `promptInput`. Stop history comes from `event.context.llmMessages`. | FLOWING |
| Model and charge | Explicit D-RG7-02 choice, then keyed Haiku on the session provider, then the session model. Usage goes to `pi.appendUsage` as `claude_hook` while the session owns it. | FLOWING |
| Decision and notice | `readHookVerdict` and `verdictOf` give the verdict. A failure gives a safe notice and no verdict. | FLOWING |

### Review disposition

| Findings | Check on the current code | Result |
|---|---|---|
| CR-01, CR-02 | `update-swap.ts:1089-1110` still removes the old routes before it awaits the staged copy. Dispatch and the executor still check owner and trust. | Closed |
| CR-03, CR-04 | Pending calls keep their slots after expiry. The deadline test passed. | Closed |
| CR-05, CR-06, WR-01 | The parser is unchanged, and the blank-rule and failure scenarios passed. | Closed |
| CR-07 | `dispatch.ts:248` keeps the last prompt or agent copy. `dispatch.test.ts:4062` and `prompt-hooks.feature:107` passed. | Closed |

### Probe execution

No plan or summary names an executable shell probe. I made no external or paid request.

### Requirements coverage

| Requirement | Plans | Status | Evidence |
|---|---|---|---|
| HTYP-05 | 12-01 through 12-13 | SATISFIED | SC1 to SC4. The three scenarios that the "Closing states" row names exist and passed. |

The HTYP-05 row says state 1. The evidence supports state 1 for what shipped. It does not show full parity for the clause "`ok: false` acts for each event as in Claude Code, `continueOnBlock` included". After a tool, Claude Code ends the turn unless `continueOnBlock` is set, and Pi goes on. D-RG12-04 and ruling R5 record this as a Pi limit, and the guide states it. Other rows with a Pi gap, such as HTYP-06 and HTYP-07, say "1 + 3". Whether HTYP-05 should say the same is a question for the maintainer. It is not a gap in the phase.

HTYP-02's row also names "A timed-out evaluator cannot deny the next turn", which passed.

### Decision coverage

The automated count is 0/0 because the context uses headings. The five decisions and rulings R1 to R9 still apply, with these later amendments: D-RG13-01 shares the slots, D-RG13-04 extends the observer and child rules to agent hooks, and D-RG17-07 counts an allowing verdict as the success of a `once` hook.

### Anti-patterns and human verification

No debt markers in the prompt hook sources I checked. No human check is needed. Actual provider cancellation latency, the upstream history limit and the upstream effect of child `impossible` stay unmeasured, as the published research states. The acceptance criteria exclude them. No override was applied.

No implementation gaps.

_Verified 2026-12-24T11:40:07Z by gsd-verifier._
