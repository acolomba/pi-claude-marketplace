---
phase: 01-persistent-browser-and-first-install
reviewed: 2026-12-22T18:55:50Z
depth: standard
files_reviewed: 20
files_reviewed_list:
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - features/lib/picker-inspection.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/catalog-text.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/uninstall.feature
  - features/step_definitions/plugin/picker.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/marketplace-source.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
findings:
  critical: 2
  warning: 2
  info: 0
  total: 4
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-22T18:55:50Z
**Depth:** standard
**Files Reviewed:** 20
**Status:** issues_found

## Summary

I reviewed the 20 supplied files at `fba6691af` against the phase contract and D-PBT-01 through D-PBT-06. Two product issues remain. A rejected source can disclose a credential in the opening error, and the Installed field changes order when the user reopens a marketplace. Two warnings concern the test harness. Neither warning establishes a product failure.

I checked the previous findings separately.

- **CR-14** Both valid punctuation examples now show `token=***`. The private source comparison still uses the original identity. CR-18 covers a different path that fails before label formatting.
- **CR-15 and CR-16** At 60×20, a component probe quoted U+034F before the action glyph in the catalog, detail and form. Down during a held refresh and again before repaint preserved the success message, companion warning and Info focus. The R14-long production scenario also checks the final warning and return path.
- **CR-17** With inverse disabled at 80×24, the component showed one marker in column 3, 13, 3 and 13 for the initial prompt, Right, Left and Right. Enter then dispatched Uninstall. The unchanged pin loses this cue. D-PBT-06 permits this difference.
- **WR-02** The archived standalone replay of `K10-refuse-restored-60x20-dark-color` contains one passing folder with 11 matched steps. The selector registers the continuation for both exact and parent lookup and deduplicates mixed selections.

I ran the recorded-case audit and checked the archived matrix, the four full production stream hashes and failure counts, and the candidate ledger against the committed ledger. The matrix contains 1,755 distinct passing folders and 16,586 matched transitions. The two fault streams contain 121 adapter and two builtin failures. Both clean streams have zero failures. I used the reported full check at `7e7da0419` and did not repeat that gate or the full sweep. The intervening changes were confined to planning records. The findings below do not dispute those recorded counts. I excluded approved hidden controls and the temporary full result view under D-PBT-05.

## Structural Findings (fallow)

```json
{"summary":{"unused_exports":0,"unused_files":0,"duplicates":0,"circular_dependencies":0,"total":0},"findings":[]}
```

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-18: Opening the browser can print credentials from a rejected source

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:460-475`
**Issue:** A stored source can fail validation before `marketplaceSource` runs. The loader includes the raw source in its exception at `extensions/pi-claude-marketplace/persistence/state-io.ts:488-510`. The browser forwards the exception as the notification cause. I supplied a current-generation Project state in memory with a hosted record containing `https://example.test/org's/catalog?token=demo`. The missing `.json` suffix makes this an invalid hosted record. The real generation gate, browse handler, state reader and TUI notifier printed the full query, including `demo`, in the failure message. The prose redactor stops at the apostrophe. This happens before the overlay opens and requires no network access.
**Fix:** Keep raw source values out of validation exceptions, or map source validation errors to a safe, scoped diagnostic before notification. Do not attach the original exception to a displayed cause chain. Cover invalid hosted and Git URL records through the public browse entry. Assert that neither the raw query nor the private suffix appears in terminal output and that the error still identifies the affected scope.

### CR-19: Reopening a marketplace changes the order of installed plugins

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:321-324,463-468,801-803,1207`
**Issue:** Only the active page remembers installation order. Back through the catalog preserves the order, but leaving the marketplace discards that page. Reopening it rebuilds the names from the alphabetically sorted plugin rows supplied by `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts:920-925`. I drove the production component and the unchanged `a0b0e3cbf` prototype at 100×32 with Project tools, lib installed and app available. After installing app via Marketplaces and pressing Escape twice, both showed `Installed: lib, app`. Escape to Marketplaces followed by Enter produced `app, lib` only on Pi. The pin reads the installation map at `.planning/spikes/029-plugin-browser-terminal/terminal.mjs:3661-3669`. This is an unapproved ordering mismatch under PBV-01. The installation itself was unchanged.
**Fix:** Keep the order on the scoped marketplace snapshot or in browser session state keyed by marketplace and scope. Reconcile surviving names and additions on refresh independently of the catalog sort. Extend the return journey by leaving and reopening the marketplace. Check the order on both visits and keep the catalog focus and sort unchanged. The current owner test at `test/edge/browser/plugin-browser.test.ts:637-655` reopens the catalog from the retained page.

## Warnings

### WR-03: The paired apostrophe case exercises a different source kind

**Severity:** WARNING
**File:** `scripts/tui-reference.mjs:483-488`
**Issue:** The paired launcher writes every stored source as `url`. For C8-apostrophe, `features/step_definitions/plugin/picker.steps.ts:93-100` writes `hosted` for the same raw address. The state reader explicitly preserves this distinction even for paths ending in `.json` at `extensions/pi-claude-marketplace/persistence/state-io.ts:484-505,524-527`. I confirmed both parser branches produce the same masked label today. A hosted-only rendering regression could therefore escape the paired comparison even though Cucumber exercises the hosted branch.
**Fix:** Specify the stored kind in the fixture at `scripts/tui-browser-cases.mjs:150-160` and use it when seeding Pi. Verify the kind as well as the raw value against the scenario. Keep the pin limited to the independently specified display label. Preserve the distinct URL cases with Git references.

### WR-04: The removal oracle treats plugin names containing Cancel as buttons

**Severity:** WARNING
**File:** `features/lib/plugin-picker.ts:136-151`
**Issue:** The oracle passes every row containing `Cancel` to the strict button checker. A valid plugin named `CancelTools` puts that word in the prompt heading and the preview. Replaying a 60×20 frame with `‹ Uninstall CancelTools?` and a correct marked Cancel button caused the helper to reject the heading as an incorrectly formatted Uninstall button. The same frame with `fmt` passed. The reference check at `scripts/tui-scenarios.mjs:423-429` also uses a substring search. This produces a false failure for legitimate catalog data.
**Fix:** Identify the button row by its full two-label layout or its prompt position before checking cells. Keep the duplicate-row, wrong-spacing, inverse and marker assertions. Add a frame with `CancelTools` in the heading and preview to the architecture tests.

---

_Reviewed: 2026-12-22T18:55:50Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
