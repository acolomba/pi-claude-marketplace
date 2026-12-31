---
phase: "08"
slug: import-reset-and-command-help
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-30"
---

# Phase 8 — Validation Strategy

## Test Infrastructure

Use node:test, paired direct coverage, cucumber.json, both MCP profiles, pinned replay and real Pi. Set TMPDIR=/var/tmp/pbt. A quick check is `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts`. Substitute the changed pair. Allow two minutes for focused feedback and several hours for the complete matrix and full check.

## Sampling Rate

- For each task, demonstrate the new scenario failing before implementation and passing afterwards. Run the changed owner tests and focused scenarios. Run the project hooks on every commit.
- For each merged wave run `npm run check:merge` and focused scenarios. Check shared interactions with `node scripts/tui-scenarios.mjs` and compare the changed cases on the pin and Pi at normal and compact sizes.
- For the final tree run `npm run check`, reusing the last wave plus `npm run test:cucumber` when inputs match. Run `npm run test:modules`, `npm run test:tui`, the comparison and audit self-tests, both profiles with faults and clean, the evidence audit and all comparison journeys including restored sizes. Preserve the command, revision, Node version and artifacts.

## Per-Task Verification Map

Run each named feature with `npm run test:cucumber:profile -- --profile adapter <path>` and repeat for applicable builtin cases. Use the plan tasks for exact paths, threat IDs and focused commands. See 08-RESEARCH.md for example inputs and independent assertions.

| Requirement | Automated check | Required result | Status |
|---|---|---|---|
| PBS-05 | `features/plugin/tui/import.feature` | All, Project, User, Escape, identical names in both scopes, overrides, empty settings, already installed, unmappable, unsupported, source mismatch, lock failure alongside success, diagnostics, Retry, close and activation. Assert actual files and opposite-scope bytes. [VERIFIED: orchestrators/import/execute.ts:202-225,850-916,2536-2588] | Passed |
| PBS-06 | `features/plugin/tui/reset.feature` | All four generation combinations, explicit overrides, both data choices, canceled previews, data-only state, retained options, missing Base, invalid Local, failed lock, absent root, stale targets before and under lock, shared roots and workflows, partial rebuild, late throw, duplicate input, fresh Retry and post-reload registry. Keep deterministic internal race injection in paired tests as well. [VERIFIED: orchestrators/reset/sweep.ts:109-264] [VERIFIED: .planning/PROJECT.md:3182-3192] | Passed |
| PBN-09 | `features/plugin/tui/help.feature` | Settings and contextual entry, typing and pasted question marks, protected forms, resize, scroll, pointer, both Back destinations, every reference item and no command side effects. Cross-check each catalog verb and alias against actual routes and flags. [VERIFIED: edge/router.ts:113-170,185-226] [VERIFIED: .planning/sketches/MANIFEST.md:396-398] | Passed |
| PBV-03 | Reuse linked scenario titles and examples across the registry | Walk both guides from a fresh home through the documented actions, failures, repair and activation. Distinguish immediate typed Reset from Cancel-first browser Reset. Edit both guides in one commit, using the README skill and identical command blocks. [VERIFIED: README.md:499-526,784-816] [VERIFIED: README.es.md:499-526,784-816] [VERIFIED: .agents/skills/readme/SKILL.md:7-28] | Passed |

## Wave 0 Requirements

Existing tools cover the phase. Add feature fixtures, case records and fault controls with their owning tasks.

## Manual-Only Verifications

Review any unresolved compact layout or interaction differences using paired frames and the steps in 08-RESEARCH.md.

## Validation Sign-Off

- [x] Every task has automated coverage and runs without watch mode.
- [x] Both profiles, independent effects, negative controls and replay evidence pass.
- [x] Record any remaining review items and validate the map before phase verification.

## Wave 1 on 2026-12-30

At `1a04e19f1` with Node v26.15.1, `npm run check:merge` exited 0. The Import feature passed 45 adapter and four builtin scenarios. Logs are in `/var/tmp/pbt/review-08-w1-gUaIKS`.

## Wave 2 on 2026-12-30

At `606e48004` with Node v26.15.1, `npm run check:merge` exited 0. Typed and interactive Import passed 51 adapter, four builtin and six pinned scenarios. Logs are in `/var/tmp/pbt/review-08-w2-qLfQPT`.

## Wave 3 on 2026-12-30

At `8c59bc9f1` with Node v26.15.1, `npm run check:merge` exited 0. All 371 shared scenarios passed. Of 146 adapter cases, 136 passed initially. Ten Pi startup timeouts passed on rerun with two workers and unchanged inputs. All five builtin cases passed. Logs are in `/var/tmp/pbt/review-08-w3-zK6lZa`.

## Wave 4 on 2026-12-30

At `2b30a5508` with Node v26.15.1, `npm run check:merge` exited 0. The first two combined runs timed out waiting for set_model in the orphan hook test. It passed alone, then the complete gate passed at concurrency six. The same revision passed 489 adapter and 251 builtin Reset, admission and MCP scenarios in /var/tmp/pbt/review-08-w4b-A491zy. Logs are in `/var/tmp/pbt/review-08-w4c-xigkRM`.

## Wave 5 on 2026-12-30

At `3322467cb` with Node v26.15.1, `npm run check:merge` exited 0. Three runs hit a set_model timeout during the subagent ownership test. The complete check passed with five workers after host load fell. Startup, removal and browser Reset cases passed 69 adapter, three builtin and five pin checks on identical inputs in /var/tmp/pbt/review-08-w5b-jLC3Z1. Logs are in `/var/tmp/pbt/review-08-w5d-7z125l`.

## Wave 6 on 2026-12-30

At `41186a6cc` with Node v26.15.1, `npm run check:merge` exited 0. Import, Reset and affected Settings routes passed 140 adapter and five builtin scenarios, with 408 shared prototype checks. Logs are in `/var/tmp/pbt/review-08-w6-NIAnsp`.

## Wave 7 on 2026-12-30

At `3e2a30f1c` with Node v26.15.1, `npm run check:merge` exited 0. Help passed 37 adapter scenarios and 31 prototype checks. The builtin profile selected no examples. Logs are in `/var/tmp/pbt/review-08-w7-fOMJNK`.

## Wave 8 on 2026-12-30

At `c19eab777` with Node v26.15.1, `npm run check:merge` exited 0. The changed feature files passed 478 adapter and 13 builtin scenarios. All 453 prototype checks passed after adding the Help row to the Import and Reset Settings expectations. Logs are in `/var/tmp/pbt/review-08-w8b-8NyfuU`.

## Task results

| Task | Requirements | Check | Evidence |
|---|---|---|---|
| 08-01.1 | PBS-05, PBV-03 | Trace All through two real settings files and two destinations | [Passed](08-01-SUMMARY.md) |
| 08-01.2 | PBS-05, PBV-03 | Distinguish skipped discoveries from failed writes | [Passed](08-01-SUMMARY.md) |
| 08-01.3 | PBS-05, PBV-03 | Keep both command routes on the same gated operation | [Passed](08-01-SUMMARY.md) |
| 08-02.1 | PBS-05 | Prove the Import menu and Escape on the pin and in Pi | [Passed](08-02-SUMMARY.md) |
| 08-02.2 | PBS-05 | Run exactly one Import and refresh the affected views | [Passed](08-02-SUMMARY.md) |
| 08-02.3 | PBS-05 | Retain scoped Messages and progress for direct choices | [Passed](08-02-SUMMARY.md) |
| 08-03.1 | PBS-05 | Explain discoveries, skips and real writes in Messages | [Passed](08-03-SUMMARY.md) |
| 08-03.2 | PBS-05 | Retry only real unfinished work after a partial import | [Passed](08-03-SUMMARY.md) |
| 08-03.3 | PBS-05 | Activate actual imports after a slow or interrupted session | [Passed](08-03-SUMMARY.md) |
| 08-04.1 | PBS-05, PBV-03 | Return from Autoapply to the actual Settings row | [Passed](08-04-SUMMARY.md) |
| 08-04.2 | PBS-05, PBV-03 | Keep the busy and idle Reload destinations | [Passed](08-04-SUMMARY.md) |
| 08-05.1 | PBS-06 | Review the same targets as a typed Reset | [Passed](08-05-SUMMARY.md) |
| 08-05.2 | PBS-06 | Reject changed records under the existing lock | [Passed](08-05-SUMMARY.md) |
| 08-05.3 | PBS-06 | Constrain deletions and report partial work truthfully | [Passed](08-05-SUMMARY.md) |
| 08-06.1 | PBS-06, PBV-03 | Recover an old scope before opening the terminal | [Passed](08-06-SUMMARY.md) |
| 08-06.2 | PBS-06, PBV-03 | Preserve refused stores and user files on a failed remedy | [Passed](08-06-SUMMARY.md) |
| 08-07.1 | PBS-06 | Follow Reset to the Cancel-first preview and back | [Passed](08-07-SUMMARY.md) |
| 08-07.2 | PBS-06 | Confirm the protected review through the registered handler | [Passed](08-07-SUMMARY.md) |
| 08-07.3 | PBS-06 | Show actual rebuild and data results once | [Passed](08-07-SUMMARY.md) |
| 08-08.1 | PBS-06 | Recover changed generations from a running browser | [Passed](08-08-SUMMARY.md) |
| 08-08.2 | PBS-06 | Return a failed Reset to a fresh review | [Passed](08-08-SUMMARY.md) |
| 08-08.3 | PBS-06 | Keep real activation and history through close and late errors | [Passed](08-08-SUMMARY.md) |
| 08-09.1 | PBS-06, PBV-03 | Keep Reset visible through Back and resize | [Passed](08-09-SUMMARY.md) |
| 08-09.2 | PBS-06, PBV-03 | Verify the shifted Reload action during live operations | [Passed](08-09-SUMMARY.md) |
| 08-10.1 | PBN-09, PBV-03 | Reach Help on the pin and real Pi with every control visible | [Passed](08-10-SUMMARY.md) |
| 08-10.2 | PBN-09, PBV-03 | Restore focus and protect editors on every entry path | [Passed](08-10-SUMMARY.md) |
| 08-10.3 | PBN-09, PBV-03 | Describe every registered command without running it | [Passed](08-10-SUMMARY.md) |
| 08-11.1 | PBN-09, PBV-03 | Cross-check signature, flags and working destinations | [Passed](08-11-SUMMARY.md) |
| 08-11.2 | PBN-09, PBV-03 | Navigate long Help and preserve action identity | [Passed](08-11-SUMMARY.md) |
| 08-11.3 | PBN-09, PBV-03 | Keep Help out of source, search and protected option entry | [Passed](08-11-SUMMARY.md) |
| 08-12.1 | PBN-09, PBV-03 | Enter and leave Help instead of swallowing the shortcut | [Passed](08-12-SUMMARY.md) |
| 08-12.2 | PBN-09, PBV-03 | Preserve both Settings layouts through Back and resize | [Passed](08-12-SUMMARY.md) |
| 08-12.3 | PBN-09, PBV-03 | Reload with Help last and retain busy and Pending results | [Passed](08-12-SUMMARY.md) |
| 08-13.1 | PBN-09, PBV-03 | Keep marketplace hints, editing and removal questions exact | [Passed](08-13-SUMMARY.md) |
| 08-13.2 | PBN-09, PBV-03 | Keep install, removal and promotion actions intact | [Passed](08-13-SUMMARY.md) |
| 08-13.3 | PBN-09, PBV-03 | Protect the out-of-folder Configure, status, Enable and tool journeys | [Passed](08-13-SUMMARY.md) |
| 08-14.1 | PBS-05, PBS-06, PBN-09, PBV-03 | Restore every shared interaction and prove the new destinations | [Passed](08-14-SUMMARY.md) |
| 08-14.2 | PBS-05, PBS-06, PBN-09, PBV-03 | Run selected fault and clean pairs in the applicable profiles | [Passed](08-14-SUMMARY.md) |
| 08-14.3 | PBS-05, PBS-06, PBN-09, PBV-03 | Publish the current harness limits and reproducible handoff | [Passed](08-14-SUMMARY.md) |
| 08-15.1 | PBV-03, PBS-05, PBS-06, PBN-09 | Follow both guides through a fresh scoped installation | [Passed](08-15-SUMMARY.md) |
| 08-15.2 | PBV-03, PBS-05, PBS-06, PBN-09 | Recover a setup using the written instructions in each language | [Passed](08-15-SUMMARY.md) |
| 08-15.3 | PBV-03, PBS-05, PBS-06, PBN-09 | Close the earlier Settings and Help exceptions | [Passed](08-15-SUMMARY.md) |

## Wave 9 on 2026-12-31

At `6f5a395f3` with Node v26.15.1, `npm run check:merge` exited 0. The first attempt timed out at set_model in subagent ownership. The isolated test passed in 36 seconds, then the complete check passed with five workers. On the same tree, npm run test:cucumber exited 0 with 5,070 adapter and 384 builtin scenarios, completing the full project check. Both npm run test:modules and npm run test:tui exited 0. The standalone copy without Git or planning files passed both browser tests. All six audit tests, 38 comparator tests, 459 shared replays and three reference probes passed. The focus, control and missing-transition negatives exited 1 at the expected differences. See [08-CASES.md](08-CASES.md#evidence-and-replay) for all 10,904 comparisons and 724 profile proofs. Logs are in `/var/tmp/pbt/pbt-08-full-nBTIHz`.

## Import review on 2026-12-31

Phase 8 review 1 of 3. The maintainer chose A. Use “Import partially completed.” when an error follows a successful change in either scope, including a saved repair or installed dependency. Skips alone leave “Import failed.” Keep the scoped details, Retry and typed outputs unchanged.

At 962761f27 the normal hooks passed, including direct coverage. Both Import features passed 63 adapter and five builtin scenarios. Seven shared cases passed on the pin and in paired runs. The fault controls failed at the expected steps and all 190 clean steps passed. The selected candidate matched the ledger byte for byte. Logs are in `/var/tmp/pbt/browser-selected.5cTsmO`. The earlier full run predates the wording change. Repeat the final checks and refresh the verification fingerprint after review.

## Reset review on 2026-12-31

Phase 8 review 2 of 3. The maintainer chose A. Show “Reset partially completed.” when cleanup or rebuilding made changes before an error. Refusals and failed attempts alone do not count. Keep Cancel selected on the initial review and on Retry. Use scoped Apply when cleanup finished but rebuilding failed.

At 8718a7e02 the normal hooks passed, including direct coverage. The browser and typed Reset features passed 98 adapter and 17 builtin scenarios. All ten affected examples passed the shared and paired checks. Twelve fault controls failed at the expected assertions and all 337 clean steps passed. The regenerated selection matched the saved ledger, which passed the audit. Logs are in `/var/tmp/pbt/browser-selected.AQtZRc`. Repeat the full phase checks after Help review.

## Final acceptance on 2026-12-31

The maintainer chose A on the third review. Keep the contextual Help shortcut, literal question marks in text fields, read-only command reference, Esc behavior and both language guides. The preceding two decisions approved the revised partial completion headlines and retained the recovery behavior. No human review items remain.

On `039c81c76` with Node v26.15.1 the combined check and full behavioral suite both exited 0. The full project check covered 5,070 adapter and 384 builtin scenarios. The module and browser tests, six audit tests, 38 comparison self-tests, 459 shared cases and three reference probes passed. The three deliberate faults for lost focus, a changed control and a missing transition each exited 1 as expected. Both standalone tests passed outside Git and planning. Logs are in `/var/tmp/pbt/pbt-08-full-tIPhMJ`.

The complete comparison at `/var/tmp/pbt/pbt-08-matrix-tKHuLI` matched 128,076 transitions in all 10,904 unique folders. All 724 injected faults in `/var/tmp/pbt/pbt-08-evidence-ALaBlF` failed at the intended assertion. All 724 clean runs passed. The full ledger matched byte for byte and passed audit with and without the raw reports.
