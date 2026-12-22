---
phase: 12-prompt-hooks
verified: 2026-12-22T07:54:43Z
status: passed
score: 17/17 must-haves verified
covered_files: [".planning/codebase/ARCHITECTURE.md",".planning/codebase/INTEGRATIONS.md",".planning/phases/12-prompt-hooks/12-01-PLAN.md",".planning/phases/12-prompt-hooks/12-01-SUMMARY.md",".planning/phases/12-prompt-hooks/12-02-PLAN.md",".planning/phases/12-prompt-hooks/12-02-SUMMARY.md",".planning/phases/12-prompt-hooks/12-03-PLAN.md",".planning/phases/12-prompt-hooks/12-03-SUMMARY.md",".planning/phases/12-prompt-hooks/12-04-PLAN.md",".planning/phases/12-prompt-hooks/12-04-SUMMARY.md",".planning/phases/12-prompt-hooks/12-05-PLAN.md",".planning/phases/12-prompt-hooks/12-05-SUMMARY.md",".planning/phases/12-prompt-hooks/12-06-PLAN.md",".planning/phases/12-prompt-hooks/12-06-SUMMARY.md",".planning/phases/12-prompt-hooks/12-07-PLAN.md",".planning/phases/12-prompt-hooks/12-07-SUMMARY.md",".planning/phases/12-prompt-hooks/12-08-PLAN.md",".planning/phases/12-prompt-hooks/12-08-SUMMARY.md",".planning/phases/12-prompt-hooks/12-09-PLAN.md",".planning/phases/12-prompt-hooks/12-09-SUMMARY.md",".planning/phases/12-prompt-hooks/12-10-PLAN.md",".planning/phases/12-prompt-hooks/12-10-SUMMARY.md",".planning/phases/12-prompt-hooks/12-11-PLAN.md",".planning/phases/12-prompt-hooks/12-11-SUMMARY.md",".planning/phases/12-prompt-hooks/12-12-PLAN.md",".planning/phases/12-prompt-hooks/12-12-SUMMARY.md",".planning/phases/12-prompt-hooks/12-13-PLAN.md",".planning/phases/12-prompt-hooks/12-13-SUMMARY.md",".planning/phases/12-prompt-hooks/12-CONTEXT.md",".planning/phases/12-prompt-hooks/12-RESEARCH.md",".planning/phases/12-prompt-hooks/12-REVIEW-FIX.md",".planning/phases/12-prompt-hooks/12-REVIEW.md",".planning/phases/12-prompt-hooks/12-SECURITY.md",".planning/phases/12-prompt-hooks/12-UPSTREAM-PROBE.md",".planning/phases/12-prompt-hooks/12-VALIDATION.md","AGENTS.md","docs/hooks-compatibility.md","docs/research/claude-prompt-hooks.md","extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts","extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts","extensions/pi-claude-marketplace/bridges/hooks/settle.ts","extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts","extensions/pi-claude-marketplace/bridges/hooks/timeout.ts","extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts","extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts","extensions/pi-claude-marketplace/platform/pi-api.ts","features/hook/handler-types.feature","features/hook/prompt-failures.feature","features/hook/prompt-hooks.feature","features/hook/prompt-offline.feature","features/hook/prompt-outcomes.feature","features/hook/prompt-stops.feature","features/lib/hook-files.ts","features/lib/real-subagent-child.ts","features/lib/scripted-model/extension.ts","features/lib/scripted-model/script.ts","features/plugin/subagent-child.feature","features/step_definitions/hook/prompt-failures.steps.ts","features/step_definitions/hook/prompt-hooks.steps.ts","features/step_definitions/hook/prompt-install.steps.ts","features/step_definitions/hook/prompt-offline.steps.ts","features/step_definitions/hook/prompt-outcomes.steps.ts","features/step_definitions/hook/prompt-stops.steps.ts","features/step_definitions/plugin/subagent-hooks.steps.ts","rule-packs/architecture.json","test/architecture/pi-ai-chokepoint.test.ts","test/bridges/hooks/dispatch-prompt.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/event-adapters.test.ts","test/bridges/hooks/event-router.test.ts","test/bridges/hooks/exec-result.test.ts","test/bridges/hooks/handler-router.test.ts","test/bridges/hooks/hook-labels.test.ts","test/bridges/hooks/hook-model.test.ts","test/bridges/hooks/http-exec.test.ts","test/bridges/hooks/observed-subagent.test.ts","test/bridges/hooks/prompt-registry.ts","test/bridges/hooks/prompt-request.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/subagent-lifecycle.test.ts","test/bridges/hooks/timeout.test.ts","test/domain/components/hooks/handler-types.test.ts","test/domain/components/hooks/hook-verdict.test.ts","test/domain/components/hooks/partition.test.ts","test/domain/hooks-resolution.test.ts","test/domain/skill-hooks-resolution.test.ts","test/orchestrators/plugin/info.test.ts","test/orchestrators/plugin/update-swap.test.ts","test/platform/pi-api.test.ts"]
covered_digest: "v4:sha256:dee3d5b90291eaf0749790297e2020c5f3109dda655d672f7912a7f62ebc4b6d"
behavior_unverified: 0
overrides_applied: 0
decision_coverage: {honored: 0, total: 0, not_honored: []}
---

# Phase 12 prompt hooks verification

**Passed** at `1abde297`. HTYP-05 meets state 1 under the autonomous run's provisional decisions. D-RG12-01 through D-RG12-05 await maintainer review. This assessment covers the implementation and its tests.

**Goal** — If the maintainer accepts it, a `prompt` hook sends its prompt and the hook input to a model, and its `{ok, reason, impossible}` answer acts for each event as in Claude Code.

## Goal achievement

### Observable truths

Initial verification covered four roadmap criteria and thirteen groups of plan assertions. All 17 passed. No behavior remains untested within the agreed scope. Paths below are relative to the extension's `bridges/hooks`, its corresponding test directory or `features/hook` where clear.

| Source | Truth | Status | Evidence |
|---|---|---|---|
| SC1 | Record a decision before planning and choose a requirement closure state | VERIFIED | The parent of the first plan commit `3fae68fd` already contains the five decisions in `12-CONTEXT.md`. Policy commit `ee102ebc` precedes the runtime change. Installed tests support state 1. |
| SC2 | Substitute hook input and use the selected model in the main session and child | VERIFIED | `dispatch-prompt.ts:154–260` builds the event from the calling session. `prompt-hooks.feature:290–529` and `features/plugin/subagent-child.feature:860–920` inspect requests and selection. |
| SC3 | Apply a denial per event, including `continueOnBlock`, and handle malformed answers | VERIFIED | `prompt-outcomes.feature`, `prompt-stops.feature`, `prompt-failures.feature` and the Bash cases below assert tool effects and subsequent main requests. R5 names Pi's post-tool limit. |
| SC4 | Scripted scenarios distinguish each behavior from a missing evaluator | VERIFIED | Independent call logs, tool markers, saved charges, warning counts and child feedback establish observable effects. The 16-call case holds the first twelve open and checks order before release. |
| 12-01 | Limit authorization to eligible session events and disclose cost and data | VERIFIED | NFR-5 in `AGENTS.md` and `PROJECT.md` names D-RG12-01. `prompt-offline.feature` records zero calls through protected lifecycles. `docs/research/claude-prompt-hooks.md` separates observations from choices. |
| 12-02 | Use Pi's registry without a direct model dependency | VERIFIED | `rule-packs/architecture.json:68` and `test/architecture/pi-ai-chokepoint.test.ts` enforce the boundary across the extension, including `platform/pi-api.ts`, subpaths, types, exports and literal dynamic loads. Both dependency files are unchanged. |
| 12-03 | Show a safe cause and preserve prior denials while ending a call | VERIFIED | `hook-labels.ts:231–268` selects bounded diagnostic text. `dispatch.ts:598–628` and `event-adapters.ts:444–451` combine termination with the existing reason. `dispatch.test.ts:3744,3789` covers mixed handlers and Edit pairs. |
| 12-04 | Keep scripts independent and distinguish mismatched from unsupported | VERIFIED | `features/lib/scripted-model/extension.ts:456–519` separates provider/model replies. `prompt-hooks.feature:6–68` checks independent logs and zero SessionStart calls. `handler-types.feature:114–263` and partition tests retain partial installs for unsupported siblings. |
| 12-05 | Bound each event to twelve live evaluations, including native Edit pairs | VERIFIED | `dispatch.ts:276–436,1414,1668` shares slots and checks queued owners. `dispatch.test.ts:6509–7040` covers FIFO admission, cancellation, unrelated handlers and shared limits. `observed-subagent.ts:57` excludes observer calls. |
| 12-06 | Make one bounded tool-free request, reject unusable replies and account once | VERIFIED | `hook-model.ts:7–38`, `dispatch-prompt.ts:32–121,154–260` and `domain/components/hooks/hook-verdict.ts` connect the registry to validation and accounting. Paired tests cover late charges, missing auth, errors and session changes. |
| 12-07 | Use bounded history only on acting stop events and apply the feedback cap | VERIFIED | `prompt-request.ts:28–119` retains newest complete exchanges and the final condition. `settle.ts:245,598–607` supplies the preview. `prompt-request.test.ts:84,168,184,216` and `settle.test.ts:2714,2777` check omissions and the cap. |
| 12-08 | Admit seven events, retain eight mismatches and allow recovery | VERIFIED | `domain/components/hooks/handler-types.ts:28–51` and `handler-router.ts:67–78` classify and key the declaration. `handler-types.feature:301,358,412,513` checks info, skills, reads and restaging. `prompt-hooks.feature:69,107` checks installed behavior after reload. |
| 12-09 | Check Bash effects, selection, substitution, usage and concurrency | VERIFIED | `prompt-hooks.feature:138–695` covers denial with and without continuation, missing reason, impossible, allowed effects, escaped and repeated markers, model fallback, saved usage, saturation and queued uninstall. |
| 12-10 | Stop rejected input and preserve successful or failed tool results | VERIFIED | `prompt-outcomes.feature:13,33,61,87,123,153` checks no main request on submit or typed expansion denial, and retained result status, output and feedback after tools. |
| 12-11 | Continue on Stop and isolate the acting child | VERIFIED | `prompt-stops.feature:19,39,55,71` checks the active flag, met, impossible and ninth-block exits. `subagent-child.feature:860,881,897` separates parent and child requests, feedback and fallback. |
| 12-12 | Fail open with a safe warning and keep offline operations offline | VERIFIED | `prompt-failures.feature:15,62,109,141,189,220` covers invalid, incomplete, late and failed results, empty rules and repeated failures. `prompt-offline.feature:36–173` checks load, resume, reload, shutdown, list, info, uninstall, marketplace removal and both trust outcomes. |
| 12-13 | Explain selection, exposure, outcomes, limits and recovery | VERIFIED | `docs/hooks-compatibility.md:847–941` matches the classifier, request and event handlers. The research page and codebase architecture and integration notes describe the boundary and remaining uncertainties. |

### Required artifacts and key links

The artifact checker passed 45 of 45 declarations across the 13 plans. The link checker recognized 6 of 40. I traced the other 34 through relative imports, injected callbacks, rule names and Cucumber bindings. All 40 connections are present.

| From | To | Connection and result |
|---|---|---|
| Handler types and routing | Dispatch and live registration | VERIFIED. The routing entry supplies its scope, plugin or skill declaration, matcher and model. Deduplication preserves the winning owner and all once copies. |
| Dispatch | Prompt executor | VERIFIED. The event reserves capacity after matching. Registration, generation, session and project trust guard entry. A pending provider holds capacity until it settles. |
| Pi API types and registry | Model selector and request | VERIFIED. Registry-derived types in `platform/pi-api.ts:101` avoid an extension import of pi-ai. The chosen model receives one `streamSimple(...).result()` call. |
| Parsed verdict | Event adapter or settle | VERIFIED. The adapter handles input, pre-tool and post-tool decisions. Settle routes a continuation to the acting session only. |
| Scripted provider | Installed scenarios | VERIFIED. `features/lib/scripted-model/script.ts:343` supplies inputs. `features/step_definitions/hook/prompt-hooks.steps.ts:45,128,157,256,302` reads the independent ledgers, checks request data and manages the barrier. |
| Decisions and probe | Compatibility guide and architecture rules | VERIFIED. The public guide identifies the provider, the exposure before context filtering, possible charges, unsupported events and how to restage. |

### Data-flow trace

| Value | Source and consumer | Status |
|---|---|---|
| Request | `buildPayload` and `serializeWithTruncation` feed `buildPromptRequest`. The rule substitutes unescaped markers or appends `ARGUMENTS:`. Stop history comes from `event.context.llmMessages` for the matching session. | FLOWING |
| Model and charge | Explicit D-RG7-02 resolution falls back to keyed Haiku on the session provider, then the session model. A child uses its own registry context. Returned usage goes to `pi.appendUsage` as `claude_hook` only while the session still owns it. | FLOWING |
| Decision and notice | The text reader accepts a complete JSON object or supported fence with typed fields. Valid denials reach the input, tool or stop branch. An unusable reply gives no verdict. The notice and debug message identify the cause without echoing provider text. | FLOWING |

History keeps complete exchanges within 64,000 characters or the smaller model budget. It omits system text, reasoning, signatures, tool definitions and raw images. Visible text, arguments and matching tool outputs can still contain secrets. The evaluator can see content before other extensions filter the main request.

### Review disposition

The original `issues_found` snapshot in `12-REVIEW.md` predates the last repair. Its final disposition agrees with `12-REVIEW-FIX.md` and the current code.

| Findings | Independent check | Result |
|---|---|---|
| CR-01, CR-02 | `orchestrators/plugin/update-swap.ts:1027–1044` removes stale registrations before the awaited read. Dispatch checks plugin and skill identity before queued sends. The executor checks both cached and live trust before calling and accepting the result. | Closed |
| CR-03, CR-04 | Pending calls retain their slots after expiry. Stale context getters fail safely. The focused expiry test includes late reported charges. | Closed |
| CR-05, CR-06, WR-01 | The verdict parser rejects unsupported fences. A blank rule exits before model selection. Failure tests assert registry call counts and the installed scenarios check diagnostic content. | Closed |
| CR-07 | `dispatch.ts:245–254` retains the winning prompt entry at the first position. `dispatch.test.ts:4062,4111` checks identity and replacement. The dual-scope install at `prompt-hooks.feature:107` expects a single evaluation and denial. | Closed |

### Behavioral spot-checks

I ran each title separately with `timeout 9s node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' test/bridges/hooks/<file>.test.ts` on Node v26.15.1. Each ran one named test with zero skips and exit 0.

| File | Test title | Result |
|---|---|---|
| dispatch | runs the last prompt owner once at the first position and checks its trust | PASS |
| dispatch | finishes at the deadline with twelve providers still running and records late charges | PASS |
| dispatch-prompt | discards a pending denial and usage after Pi revokes live project trust | PASS |
| settle | delivers eight Stop prompt blocks and overrides the ninth | PASS |

The combined `npm run check` result at `2c70fb3c` applies to `1abde297`. Only planning records changed. `tmp/12-final-full-check.log` shows the static checks, 3,091 adapter scenarios and 262 builtin scenarios passing, with 473 merged direct coverage records. I reused that run under the repository's verification rule.

### Probe execution

No plan or summary names an executable shell probe. `12-UPSTREAM-PROBE.md` records earlier Claude Code 2.1.348 measurements. `12-RESEARCH.md` reports the Pi 1.9.1 experiment with `complete()` and the SDK evidence for the later R1 choice. Verification used local scripted models. It made no external or paid request.

### Requirements coverage

| Requirement | Plans | Description | Status | Evidence |
|---|---|---|---|---|
| HTYP-05 | 12-01 through 12-13 | Evaluate interpolated prompt hooks in main and child sessions with recorded network and model rules, typed verdicts and event-specific continuation | SATISFIED, state 1 | SC1–SC4 and the installed scenarios above |

HTYP-05 is the only Phase 12 requirement. Its tracking row was pending at verification time. The phase completion workflow owns that update. No requirement was orphaned or moved to a later phase.

### Decision coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The automated count is 0/0 because the context uses headings. Manual checks covered all five decisions and all nine later rulings. The rulings take precedence over earlier wording.

| Rulings | Verified application |
|---|---|
| R1, R2, R9 | Registry streaming supports virtual routes. The call requests no tools and caps output at 4,096 tokens or the model limit. Adapters may honor ten retries within one deadline. Thinking is omitted where possible. OpenAI reasoning defaults and virtual route choices can differ. |
| R3, R7 | Unavailable models and unusable replies allow the action and show a safe cause. A missing reason on a valid denial has its own text. |
| R4, R5 | PreToolUse denial requests termination unless continuation was selected. PostToolUse retains output and continues because Pi cannot end a turn from `tool_result`. PostToolUseFailure retains failure status. |
| R6, R8 | An observed child makes no evaluator request. Tool cancellation uses Pi's signal. Input and settle events have only the hook deadline where Pi supplies no signal. |

The autonomous run log `tmp/runtime-gaps-questionable-decisions.md` records 12.1–12.16 for later review. Cost, provider selection and disclosure of conversation history remain material choices. Actual provider cancellation latency, the upstream history limit and the upstream effect of child `impossible` remain unmeasured as the published research states. The acceptance criteria exclude those measurements.

### Test quality audit

| Coverage | Active | Skipped | Circular | Strongest assertion | Result |
|---|---|---|---|---|---|
| Policy, classifier, request and verdict tests | Yes | 0 | No | Import patterns, exact field types and independently specified request content | PASS |
| Dispatch, accounting, adapters and settle | Yes | 0 | No | Call counts, ownership transitions, late charges, termination and feedback cap | PASS |
| Installed prompt, handler and child scenarios | Yes | 0 | No | Independent model ledgers, tool effects, persisted usage and parent/child isolation | PASS |

### Anti-patterns and human verification

No unreferenced debt markers, placeholder implementations, disabled requirement tests or incomplete connections were found in the changed code. Unsettled provider doubles exercise expiry and capacity. No plan declares a deferred human check or prohibition. No override was applied.

No implementation gaps or outstanding manual acceptance tests. The provisional decisions still require later maintainer review.

_Verified 2026-12-22T07:54:43Z by gsd-verifier._
