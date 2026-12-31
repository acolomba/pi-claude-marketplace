---
phase: 01
fixed_at: 2026-12-22T19:19:11Z
review_path: .planning/phases/01-persistent-browser-and-first-install/01-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 1 code review fix report

Fixed all four findings from [the source review](01-REVIEW.md) at 2026-12-22T19:19:11Z in iteration 1. No findings were skipped.

## Fixed Issues

### CR-18 Hide rejected sources during startup

Commit `7bc4d5823` has status `fixed: requires human verification`.

The state reader omits raw hosted and Git URLs from validation errors. List tools therefore also omit rejected URLs. Browse uses the root of the rejected state file to identify the scope, since each list call reads both. It displays a new error without the original cause chain.

Files modified

- `features/plugin/tui/entry.feature`
- `features/step_definitions/plugin/picker.steps.ts`
- `scripts/tui-browser-cases.mjs`
- `scripts/tui-case-audit.mjs`
- `extensions/pi-claude-marketplace/persistence/state-io.ts`
- `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`
- `test/persistence/state-io.test.ts`
- `test/edge/handlers/plugin/browse.test.ts`
- `test/edge/handlers/tools.test.ts`
- `scripts/tui-browser-evidence.json`
- `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts`
- `test/orchestrators/marketplace/shared.test.ts`

### CR-19 Keep installed names in order on reentry

Commit `e3f6d3146` has status `fixed: requires human verification`.

The browser keeps a page for each marketplace and scope in this session. Refresh retains surviving names and appends additions. The catalog keeps its own order and focus. K10-reopen supplements K10-install. The new route uses the existing empty gutter allowance for the installed Project lib row.

Files modified

- `features/plugin/tui/navigation.feature`
- `scripts/tui-browser-cases.mjs`
- `scripts/tui-compare.mjs`
- `scripts/tui-case-proof.mjs`
- `scripts/tui-browser-evidence.json`
- `test/edge/browser/plugin-browser.test.ts`
- `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`
- `scripts/tui-scenarios.mjs`

### WR-03 Match the stored kind in the paired launcher

Commit `d6181022f` has status `fixed: requires human verification`.

The fixtures explicitly distinguish the hosted source from the Git URLs. The audit checks kind, raw address, scope and name against each scenario. Pi reads back the record. The reference gets the separate display label and a blocked relative path offer for the hosted catalog under D-PL5-32.

Files modified

- `scripts/tui-case-audit.mjs`
- `scripts/tui-scenarios.mjs`
- `scripts/tui-reference.mjs`
- `scripts/tui-browser-cases.mjs`
- `features/plugin/tui/catalog-text.feature`
- `features/step_definitions/plugin/picker.steps.ts`
- `scripts/tui-browser-evidence.json`

### WR-04 Identify the two removal buttons

Commit `b97b43e5e` has status `fixed: requires human verification`.

The terminal and pinned reference readers locate the full pair of labels before checking exact text and styling. New frames put CancelTools in the heading and the preview.

Files modified

- `features/lib/plugin-picker.ts`
- `test/architecture/plugin-picker.test.ts`
- `scripts/tui-scenarios.mjs`

## Verification

The isolated worktree used Node v26.15.1 and a local copy of the parent checkout’s locked dependencies. Every commit passed the normal hooks including `npm run check:commit`. Source changes passed the project typecheck and direct coverage. The immutable reference was `a0b0e3cbf`.

| Finding | Before | After |
| --- | --- | --- |
| CR-18 | Pi showed the private suffix for both rejected records. Changing only the notification still leaked during startup. | Both Pi-only examples passed the exact scoped message, terminal output, unchanged files and no-request checks. Both injected leaks failed at step 6. |
| CR-19 | The pin passed. Pi reversed lib and app on reentry. The first paired difference was at index 12. | Pi passed 52 steps including typed comparison and reload. Paired checks matched 17 transitions at 100×32 and 23 at 60×20. The injected sort failed at step 36. |
| WR-03 | The audit accepted a changed source kind. Correcting the kind exposed the hosted catalog's unavailable relative path. | Six audit tests and seven shared and production scenarios passed. The selected checker validated all seven faults. Three paired checks matched 28 transitions. |
| WR-04 | Both cue styles mistook the heading for a button. | All 50 architecture tests passed. Four shared and Pi examples passed, including 139 Pi steps. Two paired checks matched 23 transitions. |

The local evidence is in `tmp/tui-evidence/review2/` in the parent checkout. See `decisions.md` for the setup failures and fixture choices. The selected proof runs are in `18r/`, `19/` and `3/`. The recorded ledger has 124 adapter and two builtin profile assignments. The parent workflow repeated these checks on the combined tree.

---

_Fixed at 2026-12-22T19:19:11Z by gsd-code-fixer in iteration 1._

## Combined verification on 2026-12-22

The original fixer labels above record the state at handoff. These follow-up checks used isolated Pi sessions. They do not record a human sign-off.

- CR-18. Both malformed startup examples caught the injected leak and then passed. The stored files stayed intact and no request left the fixture.
- CR-19. K10-reopen caught a sort at step 36. It matched the reference for all 290 transitions across 16 terminal configurations.
- WR-03. The six audit tests passed. The full replay used the declared source kind. The short hosted example blocks its relative path. The wrapped Git example keeps its URL.
- WR-04. The architecture checks distinguish CancelTools from the actual buttons. The full replay verified both styled choices and all 80 frames requiring the fallback marker.

All four production reports passed the digest checks. The [ledger](01-CASES.md#current-production-proofs) changed only at 87 assertion locations. All case fingerprints, fault targets and step counts matched. A second export reproduced the ledger byte for byte. The [combined check](01-VALIDATION.md#verification-after-the-review-fixes) passed at `a01fe7156`.

## Correction to CR-19 and CR-20

D-PBT-07 supersedes the installation order assumption used in CR-19. The maintainer requires alphabetical order throughout the browser. The fresh summary in CR-20 already had the right order. Commit `3e580eccc` removes insertion order on refresh and checks the same alphabetical order in Browse, Installed, marketplace summaries and catalogs. See [the current replay](01-CASES.md#alphabetical-order-after-the-main-merge).
