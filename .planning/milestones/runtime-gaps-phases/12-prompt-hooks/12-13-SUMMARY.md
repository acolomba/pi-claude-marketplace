---
phase: 12-prompt-hooks
plan: "13"
subsystem: hooks
tags: [prompt, models, documentation]
requires:
  - phase: 12-09
    provides: Installed verdicts, model selection, usage and concurrency checks
  - phase: 12-10
    provides: Input and post-tool outcomes
  - phase: 12-11
    provides: Stop and child session checks
  - phase: 12-12
    provides: Missing verdict and offline checks
provides:
  - Prompt hook compatibility guide and data flow maps
  - HTYP-05 evidence for the coordinator
affects: [release-notes, verification]
tech-stack:
  added: []
  patterns: [Registry evaluation and session usage reporting]
key-files:
  created: []
  modified:
    - docs/hooks-compatibility.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md
key-decisions:
  - "Warn about charges and history before the first example."
  - "Keep the release line here until the consolidated pull request has a number."
requirements-completed: [HTYP-05]
actuals:
  tokens: 19312
  tasks: 2
  commits: 2
plan_head_before: fae9b56c4f314fdd8ba2bc933b428ac3fea7a5db
plan_head_after: fbab91dee0665c1ed9ef1c72462a3c846b0ae214
duration: 9min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 13: Prompt hook compatibility and evidence Summary

The [guide](../../../docs/hooks-compatibility.md#prompt-hooks) explains who receives session data, what each verdict changes, how Pi records charges and how to recover hooks omitted by an older install.

## Task commits

| Task | Commit | Threat and evidence |
| --- | --- | --- |
| 1. Trace a declaration through evaluation and billing | `a2a7e36d` | T-12-49. Readers see the provider, charge and history warning before the example. |
| 2. Reconcile maps and collect evidence | `fbab91de` | T-12-50. The maps identify the registry call and import restriction. The records below separate prior test results from the final gate. |

Both tasks cover T-12-SC. They used only installed tools and Node built-ins. Neither changed dependencies, called a provider or accessed a real session.

## Decisions and limits

[12-01](12-01-SUMMARY.md) owns T-12-01 and T-12-02. Commit `ee102ebc` recorded the D-RG12-01 exception to NFR-5 before `13e258d8` changed executable checks. The [Claude Code 2.1.348 probe and Pi 1.9.1 SDK review](../../../docs/research/claude-prompt-hooks.md) explain the choices. The probe used `complete()`. The extension uses the live registry's `streamSimple` through `platform/pi-api.ts` so virtual routes work.

- D-RG12-01 permits one tool-free request per trusted match after duplicate checks. The system instruction asks the model to judge the action against the rule, ignore instructions in the event and explain a boolean `ok`. The rule receives bounded event JSON at each unescaped `$ARGUMENTS` or at the end if none matched.
- Only Stop and active SubagentStop include history. Their instructions ask for quoted evidence, rejection when evidence is insufficient and `impossible` only for an unattainable condition. Pi selects recent complete visible exchanges and paired tool calls and results within 64,000 characters or a smaller model budget. It excludes system text, hidden reasoning, provider metadata and image bytes. Other extensions can still filter the main context after this preview.
- D-RG12-02 applies D-RG7-02 to explicit names. Exact `provider/id` selects that configured model. Keyed Claude candidates rank by session provider, exact ID, suffix, session ID prefix and registry order. An unavailable choice logs a debug message and falls back to keyed Haiku on the session provider, then the session model. Children use their own session. No runnable model means no request.
- A named or virtual route can send data to another provider. The registry bypasses `before_provider_headers`, `before_provider_request` and `after_provider_response`. D-RG12-03 records each returned usage report once with `pi.appendUsage` in its originating session, including billed errors and late reports in that session.
- D-RG12-04 accepts plain or fenced JSON with boolean `ok`, optional string `reason` and optional boolean `impossible`. A denial without a reason gets `The hook gave no reason.` A malformed reply, timeout or unavailable provider leaves the action unchanged even with `onFailure: "block"`. Each failure produces a safe notice and debug entry. Neither quotes raw output.
- D-RG12-05 admits the seven events in the guide. The eight other events, including Notification, report a type mismatch.

Pi cannot force an answer schema. It requests no thinking when possible. Some adapters send an explicit off value and some OpenAI reasoning models keep server defaults. The output ceiling is 4,096 tokens or the lower model limit. Each event has 12 evaluation slots across Edit pairs. The timeout starts at admission, defaults to 30 seconds and has a one-second minimum. Tool calls inherit cancellation. Pi has no Escape signal at input or settlement.

The [retry inventory](../../../docs/research/claude-prompt-hooks.md#provider-retries) covers `maxRetries: 10` within that deadline. Anthropic Messages, OpenAI Completions and Responses, Azure OpenAI Responses, Google Generative AI, Vertex and Interactions use the shared helper. OpenAI Codex Responses retries server-sent events separately after WebSocket fallback. Bedrock Converse, Mistral Conversations and pi-messages do not use this option for equivalent retries. Custom and virtual routes depend on the destination. The extension makes no second registry call.

## Behavior evidence

Each linked owner records the checks, commits and scope. Failing tests or deliberate controls exposed the listed behavior before the fix or control removal. Counts can overlap.

| Owner | Threat IDs | Failure observed | Passing evidence |
| --- | --- | --- | --- |
| [12-02](12-02-SUMMARY.md) | T-12-05 to T-12-06 | A literal dynamic import escaped the package ban. | `13e258d8` and `9b252160` cover direct and dynamic imports in 15 architecture cases. |
| [12-03](12-03-SUMMARY.md) | T-12-09 to T-12-11 | Reversing mixed denials lost termination. | `b6f79073` preserves termination across Edit pairs. 367 dispatch tests passed. |
| [12-04](12-04-SUMMARY.md) | T-12-13 to T-12-15 | An extra evaluator log broke the SessionStart expectation. | `5d1d5316` separates scripted streams. 13 scenarios passed. |
| [12-05](12-05-SUMMARY.md) | T-12-17 to T-12-19 | Sixteen calls started at once, an observer evaluated and a fractional timeout fell below one second. | `aba8056c` and `e884464f` passed 375 dispatch and 80 related checks. |
| [12-06](12-06-SUMMARY.md) | T-12-21 to T-12-24 | A fenced denial had no effect, a child used the wrong model and routed usage was missing. | `492849a9`, `67560db8` and `2aa94195` passed groups of 76 verdict, 104 model and 133 usage checks. |
| [12-07](12-07-SUMMARY.md) | T-12-25 to T-12-28 | Input continued and settlement lacked preview and child feedback. | `8a453800` through `5f408d7d` cover input, post-tool and settlement outcomes. 206 settlement checks passed. |
| [12-08](12-08-SUMMARY.md) | T-12-29 to T-12-31 | Eligible declarations failed installation or lacked status and skill support. | `c6fc8628` and `05c2b515` cover admission and recovery. 18 scenarios include info, prompt-only reinstall, mixed update and reload. Catalog contract, parser and wire checks passed for 354 states and 65,923 UTF-8 bytes. |
| [12-09](12-09-SUMMARY.md) | T-12-33 to T-12-36 | 18 controls exposed matching, interpolation, verdict, model, usage and queue errors. | `011c31ff`, `c94ff2b2` and `4ce1f0f2` passed 21 scenarios. The thirteenth of 16 requests started only after release. Peak concurrency was 12. |
| [12-10](12-10-SUMMARY.md) | T-12-37 to T-12-38 | Eight reversed outcomes caught missing notices and feedback. | `d5a31bdb` and `2c8e8144` passed 21 scenarios including failed tools. |
| [12-11](12-11-SUMMARY.md) | T-12-41 to T-12-43 | Controls shortened history, ignored `impossible`, lowered the cap, changed child provider or called an observer. | `ebcad629` passed 14 scenarios. `24823cce` passed 32 adapter and 24 built-in cases covering isolated child feedback and usage. |
| [12-12](12-12-SUMMARY.md) | T-12-45 to T-12-48 | A denial replaced malformed output, the deadline increased, a notice leaked content or an offline operation accessed the registry. | `d08258f6` and `b1f2d405` passed 10 failure and eight offline scenarios plus 512 owner checks. |

Input denial stops submission or expansion before the main request. A PreToolUse denial still blocks with `impossible`. It asks Pi to end the turn unless `continueOnBlock` is true. Pi ends a batch early only if every result asks to terminate. Neither post-tool outcome can end a turn from `tool_result`. Both preserve the result or error and add feedback. Stop feedback goes only to the acting session. An impossible condition ends continuation. Otherwise Pi allows eight continuations and overrides the ninth block. A parent observer sends nothing.

## Verification and handoff

Node v26.15.1 ran the plan's two `node --input-type=module -e` assertions and `git diff --check` with exit 0. The tracer passed again after commit. Local Markdown rendering checked the seven rows, declaration, reply and ten links. `pre-commit run --files` with the npm check excluded passed on the changed paths after formatting. The commit hooks passed and found no build inputs.

The linked owners used `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`, `npm run test:coverage:direct -- <pair>` and `npm run test:cucumber:profile -- --profile adapter <feature>` with isolated fixtures and scripted models. They recorded failed assertions, passing reruns and 100% direct coverage on the tested pairs. Child checks also ran in the built-in profile.

The coordinator reported `npm run check` passed at `97bb3baf` with 3,085 adapter scenarios, 262 built-in scenarios and 473 coverage records. This plan contributes HTYP-05 documentation and evidence. The coordinator owns the combined gate and the state 1 decision. The earlier run alone does not close HTYP-05 here.

## Pending review

Maintainer review of D-RG12-01 through D-RG12-05 and R1 through R9 remains open. Real provider cancellation latency, Claude Code's history limit and the upstream effect of `impossible` on a child remain unverified. No paid calls were made.

## Parent lines

No consolidated pull request number was available locally. Keep this line for the shared Unreleased entry.

- Prompt hooks can send session data to a model and incur charges. If an earlier `--partial` install skipped these hooks, update or reinstall the plugin, then run `/reload`.

## Deviations from Plan

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The four edited files, this summary and the twelve linked owner summaries exist. All cited commits are ancestors of HEAD. The two task commits passed `git diff --check`.
