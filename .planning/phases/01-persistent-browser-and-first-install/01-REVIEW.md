---
phase: 01-persistent-browser-and-first-install
reviewed: 2026-12-22T04:56:56Z
depth: standard
files_reviewed: 27
files_reviewed_list:
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - features/lib/browser-install.ts
  - features/lib/picker-inspection.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/catalog-text.feature
  - features/plugin/tui/install-configuration.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/installed.feature
  - features/plugin/tui/navigation.feature
  - features/plugin/tui/uninstall.feature
  - features/step_definitions/plugin/picker.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-audit.mjs
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/uninstall.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
findings:
  critical: 4
  warning: 1
  info: 0
  total: 5
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-22T04:56:56Z
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

I reviewed the 27 supplied files at `c19128e59` against the phase contracts, D-PBT-01 through D-PBT-05, the baseline and the 01-13 finding map. Four product defects remain. Marketplace text can disclose credentials or imitate a focused action, a pending read can swallow operation feedback, and a destructive choice can change without a visible cue. A separate harness defect affects replay of one family of failure folders.

The case audit passed. I ran focused local probes with synthetic catalog and operation data and used the recorded full check and paired sweep for broader coverage. I did not rerun those two gates. The recorded sweep matched 14,174 steps in 1,531 pairs against `a0b0e3cbf`. No finding claims a mismatch in those pairs. CR-17 also applies to the pin. I excluded the earlier terminal setup failure, approved hidden controls, deferred Prune, and the read-only result view allowed until Messages returns.

## Structural Findings (fallow)

```json
{"summary":{"unused_exports":0,"unused_files":0,"duplicates":0,"circular_dependencies":0,"total":0},"findings":[]}
```

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-14: Marketplace source redaction can disclose query credentials

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:103-113`
**Issue:** The browser passes a structured source identity to a redactor that scans prose. In a local probe, the source parser accepted `https://example.test/org's/catalog.json?token=demo`. After `sourceLogical` and `redactCredentials`, the entire URL including `demo` remained visible. The apostrophe ends the match before the query. A second input ending in `?token=demo?private` retained `?private` after masking. See `extensions/pi-claude-marketplace/shared/redact-credentials.ts:6-9,143,265-271`. Both marketplace detail and Info consume the display value in `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:469-475,1179`.
**Fix:** Format the source from its parsed fields. Mask user information and complete query values before rendering, and hide the source if safe formatting fails. Keep the original identity private for source comparisons. Add tests for both examples on every source display and check that changing a hidden credential still invalidates a stale selection.

### CR-15: An invisible prefix lets catalog prose imitate the focused action

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:149-165,1010-1029`
**Issue:** `safeProse` skips whitespace and Unicode format characters before checking reserved glyphs. U+034F COMBINING GRAPHEME JOINER is a nonspacing mark and passes through. With the description `"\u034f❯ Install"`, the component rendered a second apparent focused Install action. In a headless terminal both arrows occupied column 3 and both rows measured 11 cells. The raw prefix assertion at `features/step_definitions/plugin/picker.steps.ts:337-342` misses the extra arrow. This violates PBC-06.
**Fix:** Check the first visible glyph after wrapping each prose line. Include default-ignorable code points such as U+034F in the skipped prefix and quote any reserved marker. Exercise leading and wrapped cases in a 60×20 monochrome terminal and assert the positions of visible markers.

### CR-16: Navigation during the post-install read discards unseen results

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:728-740,832-835,854-863,1338-1349`
**Issue:** A completed operation saves its summary and notes, then catalog reconciliation starts another inspection. Once writing finishes, the browser still shows Working… while that read is pending. A recognized key clears `notice` before the reading guard ignores navigation. I held the post-install inspection open after installing via Marketplaces, pressed Down and released the read. The updated detail and reload reminder appeared, but the success message and companion diagnostic never appeared. Long results also depend on that notice to open the full result view under D-PBT-05.
**Fix:** Ignore navigation during a pending read before clearing feedback. Preserve Escape and stale-read handling. Keep a result until it has been presented. Extend `test/edge/browser/plugin-browser.test.ts:747-783` with a delayed read and a Down key for both a short notice and a long result. Assert that the full diagnostic survives in each case.

### CR-17: Uninstall can become selected without any visible change

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:877-881,1197-1207`
**Issue:** The removal prompt uses inverse video as its only focus cue. In a PTY with `TERM=xterm-256color FORCE_COLOR=0` and Pi's actual inverse method, pressing Right produced a byte-identical frame showing `Cancel    Uninstall`. Enter then dispatched Uninstall to the simulated handler. The user can confirm removal without seeing that Cancel lost focus. This reproduces with TERM set and is independent of the earlier fixture issue. The pinned `terminal.mjs:46,3921-3923` shares this limitation.
**Fix:** When inverse video leaves the label unchanged, add a visible selection marker or prevent confirmation until the choice can be displayed. Record the capability exception to the pin. Keep the existing display when inverse works. Add a PTY case with styling explicitly disabled that checks the selected label before and after Right, then verifies what Enter does for each choice.

## Warnings

### WR-02: Restored refusal folders cannot be replayed by name

**Severity:** WARNING
**File:** `scripts/tui-compare.mjs:1593-1625`
**Issue:** `docs/interactive-tui-harness.md:43` directs users to pass the failed folder name to `--case`. The selector searches the primary matrix and top-level cases before expanding the nested journey from `scripts/tui-browser-cases.mjs:507-514`. The matrix contains zero entries for `K10-refuse-restored`, so a recorded folder such as `K10-refuse-restored-60x20-dark-color` fails with “unknown case”. Running the parent still exercises the pair.
**Fix:** Include expanded journeys in the folder lookup or resolve a restored folder to its parent with the same size, theme and color setting. Test that each folder name emitted into the matrix can be selected for replay without duplicating runs in a full sweep.

---

_Reviewed: 2026-12-22T04:56:56Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
