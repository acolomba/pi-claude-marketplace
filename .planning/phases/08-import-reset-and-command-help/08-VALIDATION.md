---
phase: "08"
slug: import-reset-and-command-help
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| PBS-05 | `features/plugin/tui/import.feature` | All, Project, User, Escape, identical names in both scopes, overrides, empty settings, already installed, unmappable, unsupported, source mismatch, lock failure alongside success, diagnostics, Retry, close and activation. Assert actual files and opposite-scope bytes. [VERIFIED: orchestrators/import/execute.ts:202-225,850-916,2536-2588] | Pending |
| PBS-06 | `features/plugin/tui/reset.feature` | All four generation combinations, explicit overrides, both data choices, canceled previews, data-only state, retained options, missing Base, invalid Local, failed lock, absent root, stale targets before and under lock, shared roots and workflows, partial rebuild, late throw, duplicate input, fresh Retry and post-reload registry. Keep deterministic internal race injection in paired tests as well. [VERIFIED: orchestrators/reset/sweep.ts:109-264] [VERIFIED: .planning/PROJECT.md:3182-3192] | Pending |
| PBN-09 | `features/plugin/tui/help.feature` | Settings and contextual entry, typing and pasted question marks, protected forms, resize, scroll, pointer, both Back destinations, every reference item and no command side effects. Cross-check each catalog verb and alias against actual routes and flags. [VERIFIED: edge/router.ts:113-170,185-226] [VERIFIED: .planning/sketches/MANIFEST.md:396-398] | Pending |
| PBV-03 | Reuse linked scenario titles and examples across the registry | Walk both guides from a fresh home through the documented actions, failures, repair and activation. Distinguish immediate typed Reset from Cancel-first browser Reset. Edit both guides in one commit, using the README skill and identical command blocks. [VERIFIED: README.md:499-526,784-816] [VERIFIED: README.es.md:499-526,784-816] [VERIFIED: .agents/skills/readme/SKILL.md:7-28] | Pending |

## Wave 0 Requirements

Existing tools cover the phase. Add feature fixtures, case records and fault controls with their owning tasks.

## Manual-Only Verifications

Review any unresolved compact layout or interaction differences using paired frames and the steps in 08-RESEARCH.md.

## Validation Sign-Off

- [ ] Every task has automated coverage and runs without watch mode.
- [ ] Both profiles, independent effects, negative controls and replay evidence pass.
- [ ] Record any remaining review items and validate the map before phase verification.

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
