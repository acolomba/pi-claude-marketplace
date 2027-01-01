---
phase: 07-hook-process-answers-and-notices
verified: 2026-12-31T18:19:55.980Z
status: passed
score: 5/5 must-haves verified
covered_files: [".planning/phases/07-hook-process-answers-and-notices/07-01-PLAN.md",".planning/phases/07-hook-process-answers-and-notices/07-01-SUMMARY.md","CHANGELOG.md","docs/hooks-compatibility.md","docs/json-output.md","docs/output-catalog.md","docs/parity/README.md","docs/parity/hook-handlers.md","docs/parity/hook-output.md","docs/parity/hook-running.md","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/async-answer.ts","extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts","extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts","extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts","extensions/pi-claude-marketplace/bridges/hooks/exec-timer.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-credentials.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts","extensions/pi-claude-marketplace/bridges/hooks/hook-shell.ts","extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts","extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts","extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts","extensions/pi-claude-marketplace/bridges/hooks/payloads/post-compact.ts","extensions/pi-claude-marketplace/bridges/hooks/runtime.ts","extensions/pi-claude-marketplace/bridges/hooks/settle.ts","extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts","extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts","extensions/pi-claude-marketplace/bridges/hooks/timeout.ts","extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts","extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts","extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts","extensions/pi-claude-marketplace/platform/prompt-shell.ts","extensions/pi-claude-marketplace/shared/notification-dispatch.ts","extensions/pi-claude-marketplace/shared/notification-grammar.ts","extensions/pi-claude-marketplace/shared/notification-json.ts","extensions/pi-claude-marketplace/shared/notification-types.ts","features/hook/additional-context.feature","features/hook/agent-failures.feature","features/hook/agent-install.feature","features/hook/agent-limits.feature","features/hook/agent-outcomes.feature","features/hook/agent-tool.feature","features/hook/agent-usage.feature","features/hook/answers.feature","features/hook/async.feature","features/hook/compaction.feature","features/hook/failures.feature","features/hook/foreground-children.feature","features/hook/http-answers.feature","features/hook/http-settings.feature","features/hook/mcp-reached-tools.feature","features/hook/mcp-tool-failures.feature","features/hook/mcp-tool-hooks.feature","features/hook/messages.feature","features/hook/model-switch.feature","features/hook/options.feature","features/hook/process.feature","features/hook/prompt-and-stop.feature","features/hook/prompt-commands.feature","features/hook/prompt-expansion.feature","features/hook/prompt-failures.feature","features/hook/prompt-hooks.feature","features/hook/session-end.feature","features/hook/session.feature","features/hook/shells.feature","features/plugin/options.feature","features/skill/fork.feature","features/skill/hooks.feature","features/step_definitions/hook/http-settings.steps.ts","features/step_definitions/hook/prompt-failures.steps.ts","features/step_definitions/hook/session.steps.ts","features/support/pi-process.ts","features/support/world.ts","parity/hook-handlers.json","parity/hook-output.json","parity/hook-running.json","scripts/isolated-pi-home.mjs","test/architecture/catalog-uat/catalog-wire.test.ts","test/architecture/hooks-async-rewake.test.ts","test/architecture/hooks-cap-notify.test.ts","test/architecture/hooks-notice-notify.test.ts","test/bridges/hooks/async-rewake/async-answer.test.ts","test/bridges/hooks/async-rewake/registry.test.ts","test/bridges/hooks/dispatch-exec.test.ts","test/bridges/hooks/dispatch.test.ts","test/bridges/hooks/exec-timer.test.ts","test/bridges/hooks/hook-credentials.test.ts","test/bridges/hooks/hook-env.test.ts","test/bridges/hooks/hook-labels.test.ts","test/bridges/hooks/hook-shell.test.ts","test/bridges/hooks/http-exec.test.ts","test/bridges/hooks/mcp-tool-exec.test.ts","test/bridges/hooks/on-failure.test.ts","test/bridges/hooks/payloads/post-compact.test.ts","test/bridges/hooks/runtime.test.ts","test/bridges/hooks/settle.test.ts","test/bridges/hooks/subagent-lifecycle.test.ts","test/bridges/hooks/timeout.test.ts","test/bridges/hooks/wire-protocol.test.ts","test/domain/components/hooks/hook-output.test.ts","test/shared/notification-dispatch.test.ts","test/shared/notification-grammar.test.ts","test/shared/notification-json.test.ts","test/shared/notification-resolve.test.ts","test/shared/notification-types.test.ts"]
covered_digest: "v5:sha256:a2c64f43e6c5a98323882c8d39f70300199a742f2f2f04ddfc0227fd0ce241d0"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 7 verification

The five phase outcomes passed on Linux at `6b270984549a7722f424294a263aa02f7e8153b4`. The roadmap assigns native Windows execution to item 156 when Windows is unavailable. The verdict covers the tested selection and argument construction on simulated Windows hosts. It makes no claim about native execution.

## Observable truths and requirements

| Roadmap outcome | Requirements in 07-01 | Verdict | Code and behavior |
| --- | --- | --- | --- |
| A first async line releases the turn and allows a late answer | PHIO-07 | Verified | `dispatch-exec.ts` claims the child once, cancels the foreground timer and passes the existing streams to the plain async lane. The registry delivers late answers. The scenario in `async.feature` observed the turn continuing before the hook finished past 125 ms. |
| Event, schema and multiline checks precede tool decisions | PHIO-07 | Verified | `wire-protocol.ts` calls `hookOutputStatus` before applying fields. An invalid schema yields an output failure. A mismatched event can retain the top-level block without the mismatched fields. `isPlainJsonLines` checks every line for a valid answer. `answers.feature` covers guarded rejection, plain log lines, wrong events and repeated diagnostics. |
| The user sees block, timeout and failure notices at the correct severity | PHIO-09 | Verified | `settle.ts` sends a warning for an active block and preserves information for messages. `dispatch.ts` routes errors through `notifyHookNotice`. Text and JSON both use the supplied severity. `prompt-and-stop.feature`, `process.feature`, `session-end.feature` and `prompt-failures.feature` check these results and the redacted terminal error. |
| An inherited pipe or ignored termination cannot hold the session open indefinitely | PHRN-07 | Verified | Both foreground and registry drains stop after 10,000 ms. `exec-timer.ts` sets zero grace for SessionEnd. `timeout.ts` and `runtime.ts` read the session budget and Stop cap. `process.feature` checks the pipe and timeout precedence over a missing script. `session-end.feature` checks extra time and ignored SIGTERM. `prompt-and-stop.feature` checks the cap. |
| Hook processes get the intended interpreter and filtered variables | PHRN-08, PENF-03 | Verified | `spawn-helpers.ts` separates exec from shell commands. `hook-shell.ts` quotes the wrapped command as one argument and selects Git Bash or the PowerShell fallback. `hook-env.ts` calls `inheritedHookEnv` before plugin options. `process.feature` and `shells.feature` exercise removed variables, explicit exec, prefix quoting, the scrub and a Unix PowerShell stand-in. |

All five IDs assigned to phase 7 appear in the plan. No orphan requirement or outstanding reference to those IDs remains in the parity JSON. The diff removes 20 open row states and 12 limited states. The decision query identified no numbered decisions in the context file. The implementation retains the established transports and the Windows queue. The interoperability probes and their limits are recorded in 07-RESEARCH.md. The upstream probe establishes timeout registration in milliseconds. In the follow-up probe Claude Code kept hooks alive for 185 seconds until print teardown and delivered late results in a separate run. The turn-boundary probe confirmed delivery after the turn ended. D-CPL7-06 and ASYNCTIMEOUT-01 record why Pi leaves the hook running.

## Artifacts, links and data flow

The artifact query passed all three required files. The command runner consumes child streams, the domain validator consumes decoded hook data and the launcher consumes the declaration, host and environment. Each has executable consumers and paired tests.

The key-link query reported zero of two because its fallback searches source text for the entire repository-relative target path. Neither plan link specifies a search pattern. I resolved each actual import from its source directory, asserted that it matched the planned path, checked the function export and located the call. Both links are wired.

- `dispatch-exec.ts` imports `./async-rewake/registry.ts` at line 87 and calls `spawnAndRegister` at lines 186 and 449. The handoff passes the child, stdout, stderr, generation, session and dispatch identity.
- `dispatch.ts` imports `../../shared/notification-dispatch.ts` at line 87 and calls `notifyHookNotice` at line 1314. Sanitized text and severity pass through `emitHookSurface` to `notification-grammar.ts` or `notification-json.ts`.

## Executed evidence

Only planning Markdown changed after the recorded clean implementation commit. On Linux with Node v26.15.1 the gate log records exit 0 for both commands.

| Command | Evidence |
| --- | --- |
| `TEST_CONCURRENCY=12 npm run check:merge` | All eight static checks passed. Integration, unpaired tests and direct coverage passed. The merged LCOV contains 574 records. |
| `npm run test:cucumber` | Adapter seed 760452 passed 4,531 scenarios with five platform skips. Builtin seed 983631 passed all 359 scenarios. |

The paired coverage run exercised the following cases.

| Paired test under test/bridges/hooks | Behavior verified |
| --- | --- |
| dispatch-exec.test.ts | A split first line moves the child into the background and survives 185 seconds of simulated time, including the original foreground timeout and a 125 ms asyncTimeout. |
| async-rewake/registry.test.ts | The registry delivers a 22-second answer after a 125 ms asyncTimeout. The registry delivers a 22-second answer after a 125 ms asyncTimeout. A hook that exits before handoff has a bounded inherited-pipe drain. |
| dispatch.test.ts | Invalid answers leave the first start failure visible. |
| hook-shell.test.ts | A simulated Windows host without Git Bash selects PowerShell 7 on an absolute search path and installs the guard. |

No repository probe script was declared. The implementation and correction commits resolve. No unresolved debt markers, disabled paired tests, stubbed production values or plan prohibitions were found. The original review findings have corresponding changes and behavioral coverage. The validation record and security register report no outstanding automated gaps or blocking threats.

## PowerShell follow-up on 2026-12-31

The policy tests failed before the correction. The final launcher passed paired coverage and the Unix argument checks with both flag settings. PowerShell 7.7.1 also passed 18 live launcher checks and four temporary Pi scenarios on Linux. See 07-RESEARCH.md for the split between simulated Windows selection and actual process execution.

## Completed children

Under D-CPL7-07, an ineffective SubagentStop block produces a warning with the reason. The real foreground child scenario with extensions disabled checked the notice and the unchanged result delivered to the parent model. The lifecycle and settle tests cover JSON decisions, stderr, the diagnostic count, and separate system messages. The active child still receives feedback when it can continue.

## Follow-up

Windows item 156 remains open for the five native shell cases with and without Git Bash. This is the explicit roadmap follow-up for a Linux run. No additional phase gate needs human verification.
