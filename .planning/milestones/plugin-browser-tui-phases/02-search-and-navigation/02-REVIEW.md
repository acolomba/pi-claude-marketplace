---
phase: 02-search-and-navigation
reviewed: 2026-12-24T06:30:52Z
depth: standard
files_reviewed: 40
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-text.ts
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/pointer.ts
  - extensions/pi-claude-marketplace/edge/browser/text-editor.ts
  - extensions/pi-claude-marketplace/edge/browser/viewport.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - features/lib/path-marketplace.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/browse.feature
  - features/plugin/tui/filters.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/install-scope.feature
  - features/plugin/tui/plugin-info.feature
  - features/plugin/tui/pointer.feature
  - features/plugin/tui/search.feature
  - features/plugin/tui/terminal.feature
  - features/plugin/tui/text-editing.feature
  - features/plugin/tui/view-state.feature
  - features/step_definitions/command.steps.ts
  - features/step_definitions/marketplace/publishing.steps.ts
  - features/step_definitions/plugin/picker-input.steps.ts
  - features/step_definitions/plugin/picker.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - scripts/tui-verify.mjs
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/browser-list.test.ts
  - test/edge/browser/browser-text.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/pointer.test.ts
  - test/edge/browser/text-editor.test.ts
  - test/edge/browser/viewport.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/register.test.ts
findings:
  critical: 0
  warning: 3
  info: 2
  total: 5
  necessity: 0
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-12-24T06:30:52Z
**Depth:** standard
**Files Reviewed:** 40
**Status:** issues_found

## Summary

The review compares the changes since `90878459`. There is no critical finding. There are three warnings and two info items, all in `plugin-browser.ts` and `viewport.ts`. Each one was reproduced with a small script that drives the real `PluginBrowser` class with a stand-in terminal. None was reproduced in a real Pi terminal, because this review could not start the terminal suites.

WR-01 is new in this phase. The pinned prototype has WR-02 and WR-03 too, so the comparison cannot show them.

A fuzz run (3 seeds, 1,500 runs each, about 127,000 frames per seed) sent random keys, pointer events and sizes. It found no exception, no frame of the wrong height, no row that is too wide, no control character from a catalog, and always exactly one marker. Its only report was WR-01.

**Limits of the coverage.**

- The eight production files were read in full.
- The step definitions were read in full or as a diff. In `features/lib/plugin-picker.ts`, the last part (from the inspection helper on) was not read.
- `tui-case-proof.mjs` and `tui-verify.mjs` were read, and `tui-reference.mjs` as a diff. `tui-compare.mjs` was read except lines 2560 to 3080 and part of lines 700 to 790. `tui-scenarios.mjs` was read as a diff. The last part of the diff of `tui-browser-cases.mjs` was not read.
- `plugin-browser.test.ts`, `viewport.test.ts`, `plugin-picker.test.ts` and `pointer.feature` were read in part. The other test files and feature files were not read in detail.

In the parts that were read, no harness or script fault lets a test pass without proof, except the test helper named in WR-01.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: The first page key, wheel step or click on a new Result page does nothing

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1914` (with lines 1928, 1873, 331, 971 and 1215)

**Input:** Do an action whose result needs more than two rows, such as a disable with 60 notes, in a terminal of 100 columns and 32 rows. When the Result page appears, press PgDn once, turn the wheel once, or click `‹ Result`.

**What the user sees:** Nothing happens. The same input works the second time.

**Issue:** `render()` sets `this.columns = columns` and then calls `feedback()`. For a long result, `feedback()` pushes the Result page. `push()` calls `dropFrame()`, which sets `this.columns = 0`. So the frame on the screen is correct, but the browser treats it as a frame that no longer holds. `isBlind()` then ignores the pointer, and `turnPage()` returns early. The next render repairs the value. Up, Down, Home and End are not affected.

Reproduced: after the frame of the Result page, `browser.columns` is 0. The wheel leaves the offset at 0, the title click leaves the page open, and the first PgDn leaves the offset at 0. After one more render, PgDn moves the offset to 23. The `columns` guard does not exist at `90878459`, so this phase added the fault.

The test "pages the entire result and returns to Info on the refreshed disabled plugin" (`test/edge/browser/plugin-browser.test.ts:2276`) does not see it, because the `key()` helper renders before each input. That extra render makes the repair.

**Fix:** Record the size after the page is settled:

```ts
    const notices = this.feedback().slice(0, Math.min(6, height - 17));
    // A long result opens its own page, and that drops the frame.
    this.columns = columns;
```

Remove the assignment at line 1914, but keep the value set for a terminal that is too small, because that branch returns earlier. Add a test that renders the Result page once, then sends PgDn (and, separately, a wheel step and a title click) with no render in between.

### WR-02: PgUp and PgDn skip entries when rows have different heights

**File:** `extensions/pi-claude-marketplace/edge/browser/viewport.ts:95-101` (called from `plugin-browser.ts:1213-1227`)

**Input 1:** 80 columns and 24 rows, Browse with 20 plugins that have a description (`a00` to `a19`), then 40 without one (`b00` to `b39`). Press PgDn until the page shows `b02` to `b15`, then press PgUp.

**What the user sees:** The page changes to `a08` to `a14`. The plugins `a15` to `a19`, `b00` and `b01` were between the two pages, and PgUp shows none of them.

**Input 2:** The same size, with the plugins without a description first. Move the marker to `a10`, then press PgDn twice.

**What the user sees:** `a00` to `a13`, then `a16` to `b04`, then `b07` to `b13`. The first PgDn skips `a14` and `a15`, and the second skips `b05` and `b06`.

**Issue:** `pageMove` moves the offset and the cursor by the number of entries on the current page. When the entries on the target page are taller, fewer of them fit. PgUp then stops short of the old page, and on PgDn the frame moves its start down to keep the cursor visible. TUI-S18 says that Page Up and Page Down move one visible page. `02-CASES.md` line 339 says that the tests check that pages have no gap and no overlap, but `viewport.test.ts` proves this only for windows that follow each other, not for `pageMove` with mixed heights. Catalogs with and without descriptions are common, so a user who reads a list by pages can miss plugins without a sign.

The pinned prototype uses the same step, so case P15 cannot show the fault. If the pin is the wanted behavior, record it as a reviewed difference from TUI-S18 and correct line 339.

**Fix:** Page by the entries that fit on the target page. For PgDn, start the new page at the entry after the last visible one, and clamp the cursor into the new window. For PgUp, walk back from the entry before the current offset and add heights until the room is full. Add tests with mixed heights in both directions that check that the pages together show every entry.

### WR-03: The first click after a notice of two rows is lost

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:978-980`

**Input:** 60 columns and 20 rows. Install a plugin that has a description and agents while pi-subagents is not loaded. The notice "✓ Installed app. Running agents requires pi-subagents. Install pi-subagents to use them." needs two rows. On the plugin page, click `Uninstall`.

**What the user sees:** The notice disappears and the rows move down. The click does nothing, and the marker stays on `Info`. A second click works. The same happens in an Installed list that is scrolled to its end.

**When it happens:** Only when the notice takes two rows and the page has no free row. On the plugin page, that is 60x20 with any description that was tried, and 60x24 and 80x24 only with a description of about 60 words. In the list, it is any of the sizes 60x20, 60x21, 60x24 and 80x24 when the view is at the end of a long list. At other times the rows stay, and the click works.

**Issue:** The press calls `dismissNotice()`. Pi draws a new frame before the release, and without the notice the body is taller, so the row under the pointer changes. The release then finds another target and refuses to act. Reproduced with a stand-in for the action result: `Uninstall` moves from row 10 to 14 at 60x20 with a short description, and from row 17 to 18 at 80x24 with a long one. In the list, a row moves from 10 to 11 at 60x20 and from 14 to 15 at 80x24.

No wrong target runs, so this is a lost click and not a wrong action. The pinned prototype also clears the notice on the press.

**Fix:** Keep the notice until the pointer action ends, so that the press and the release see the same rows. For example, do not call `dismissNotice()` on a press, and call it after `this.pointer.release(...)` has run its target, before a new notice can be set. Take care that a target which sets its own notice does not lose it. Add a test that clicks an action row while a two-row notice is visible.

## Info

### IN-01: A page key directly after a key that changes the list can jump to the last entry

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1213-1227`

**Input:** Browse with 40 plugins and a finished search for `lib-00`, which leaves one row. Send Escape and PgDn so fast that no frame is drawn between them.

**What the user sees:** The marker is on the last plugin (index 39). With a frame between the keys, it is on index 7.

**Issue:** `turnPage` takes the page size from the scroller of the last frame and the length from the new list. The old frame had no scroller, so the page size falls back to the full length. The guard on `columns` covers a page change but not a change of the search, the scope or a filter. Pi limits how often it draws, so a paste, a macro or a slow connection can cause this. It needs a burst, so it is rare.

**Fix:** Ignore the page key while the list differs from the drawn one, as the guard already does for a new page. For example, clear `this.columns` when a search, scope or filter changes the entries, or keep the length of the drawn list and compare it in `turnPage`.

### IN-02: A control key in the search field does not end a chain of cuts

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1064-1076` (with `text-editor.ts:147`)

**Input 1:** Type `lint app`, then press Ctrl+W, Ctrl+S, Ctrl+W and Ctrl+Y.

**What the user sees:** Ctrl+Y restores `lint app`. The two cuts became one. With Left and Right in place of Ctrl+S, it restores only `lint `.

**Input 2:** Type `a`, press Ctrl+U, type `b`, press Ctrl+U, Ctrl+Y, Ctrl+S and Alt+Y.

**Issue for input 2:** Alt+Y still replaces the restored text, but TUI-S94 allows this only immediately after Ctrl+Y or another Alt+Y.

**Issue:** `act()` runs a control before the key reaches the editor, so `endChain()` does not run and the restored span stays set. By reading, the pinned prototype clears both on every key, before it looks for a control. No text is lost.

**Fix:** When a control runs while a field is open, end the chain and forget the restored span first. The editor already does this for a key that has no meaning in the field, so the same method can serve here. Add a test for each input.

---

_Reviewed: 2026-12-24T06:30:52Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
