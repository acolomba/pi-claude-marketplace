---
phase: 03-fetch-messages-and-reload
reviewed: 2026-12-25T12:16:44Z
depth: standard
files_reviewed: 71
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/message-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/notice-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/operation.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/pointer.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
  - extensions/pi-claude-marketplace/edge/browser/tab-strip.ts
  - extensions/pi-claude-marketplace/edge/browser/viewport.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/fetch.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/reload.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - features/lib/browser-install.ts
  - features/lib/pi-tui.ts
  - features/lib/picker-inspection.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/fetch-many.feature
  - features/plugin/tui/fetch.feature
  - features/plugin/tui/install-configuration.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/install-scope.feature
  - features/plugin/tui/install.feature
  - features/plugin/tui/installed.feature
  - features/plugin/tui/messages.feature
  - features/plugin/tui/navigation.feature
  - features/plugin/tui/operations.feature
  - features/plugin/tui/plugin-info.feature
  - features/plugin/tui/pointer.feature
  - features/plugin/tui/reload-now.feature
  - features/plugin/tui/retry.feature
  - features/plugin/tui/search.feature
  - features/plugin/tui/uninstall.feature
  - features/step_definitions/command.steps.ts
  - features/step_definitions/plugin/messages.steps.ts
  - features/step_definitions/plugin/operations.steps.ts
  - features/step_definitions/plugin/picker.steps.ts
  - features/step_definitions/plugin/reload-now.steps.ts
  - features/step_definitions/scope-state.steps.ts
  - features/support/pi-process.ts
  - features/support/world.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - scripts/tui-verify.mjs
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/browser-list.test.ts
  - test/edge/browser/browser-session.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/message-rows.test.ts
  - test/edge/browser/notice-rows.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/operation.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/shown-command.test.ts
  - test/edge/browser/tab-strip.test.ts
  - test/edge/browser/viewport.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/fetch.test.ts
  - test/edge/handlers/plugin/reload.test.ts
  - test/edge/register.test.ts
  - test/orchestrators/plugin/fetch.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
findings:
  critical: 1
  warning: 3
  info: 3
  total: 7
  necessity: 0
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-25T12:16:44Z
**Depth:** standard
**Files Reviewed:** 71
**Status:** issues_found

## Summary

One BLOCKER: Enter on Install can throw out of the browser's input handler after a marketplace went away while an operation ran. Three WARNINGs concern where a result leads, and which browser guards a running operation. Three Info items are small gaps.

**How the findings were tested.** Scratch programs outside the repository drove the real production `PluginBrowser` with stubbed commands. "Reproduced" below means in such a program. Nothing was reproduced in a running Pi, because this review was not to start one. The fixes of CR-01 and WR-01 were applied together to a scratch copy of the tree. Both sequences then behaved, and all 741 tests of `plugin-browser.test.ts` passed there. No other test file was run.

**What was read, and how closely.** The scope is all 71 files, at different depths:

- The browser modules, the three handlers and `orchestrators/plugin/fetch.ts` were read in full, with their callers. `register.ts`, `browser-list.ts`, `viewport.ts`, `pointer.ts` and `list-flow.ts` were read as diffs.
- The tests and the feature files of this phase were sampled: the titles, and the bodies of the cases about late results, Cancel, Retry and Reload.
- `scripts/tui-browser-cases.mjs`, `tui-compare.mjs`, `tui-scenarios.mjs` and the feature files that only got new wording were not read line by line. No finding there means little.

**Checked and found sound:**

- The typed `/claude:plugin fetch` passes no control and selects what it selected before.
- The abort signal covers only the fetch handler. Closing the browser aborts only a fetch.
- A late read cannot replace a newer page (`epoch`).
- A Retry of a removal always asks again with a fresh preview and starts on Cancel. A Retry of an install compares the confirmed offer.
- Message lines and commands go through `shownText`.
- A reload starts only after `settle()` of the same browser.
- In the test cases that were read, the assertions check what the title says.

The necessity rubric was read. There is no necessity finding. The reviewed differences and open assumptions of the phase records are not repeated here.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Install on the page of a plugin whose marketplace is gone throws out of `handleInput`

**Classification:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:925` (the assertion is at line 960; `edge/browser/open-pages.ts` `renewDetail` keeps the record)
**Confidence:** High for the exception (reproduced). High, from reading Pi's code only, that it ends Pi. The trigger is narrow.

**Issue:** A result now renews the open pages while the user stands elsewhere. `renewDetail` keeps the record of a plugin that is gone. The page can still offer Install, because `installScopes` lets Project install from the marketplace of User. `inspectOffer` then looks for the plugin in the target scope only, falls back to the stale record, and `offerCheck` asserts a marketplace that no longer exists.

Sequence:

1. `tools` is recorded in both scopes. `fmt` is installed in User and available in Project.
2. In Installed, the user presses Space on another plugin. The change is slow.
3. The user opens Marketplaces, `tools [project]`, Browse plugins, `fmt`.
4. Another Pi or terminal removes `tools` from the project scope.
5. The change ends and the lists are read again. The page of `fmt [project]` stays and still offers Install.
6. Enter on Install throws `AssertionError` at line 960, synchronously, through `inspectOffer`, `run`, `select`, `navigate`, `act` and `handleInput`.

pi-tui calls `handleInput` without a `try`, and Pi's handler for an uncaught exception ends the process. The user loses the running Pi. Before this phase the browser took no input while an operation ran, so this route did not exist.

The unit test "PBO-02: a page keeps the plugin when its marketplace is gone" checks that the record stays. No test acts on such a page.

**Fix:** Resolve the source as `installAgain` already does at line 1158. With this change the sequence opens the install form from User's marketplace. Add a unit test that presses Enter after step 5.

```typescript
const source = this.find(p, scope) ?? this.find(p, "user") ?? p;
```

## Warnings

### WR-01: A result leaves the plugin page when the user reached it through a message

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1544-1557` (with `restoreList` at 1469-1478)
**Confidence:** High. Reproduced.

**Issue:** The route is Messages, a message about a marketplace, Open marketplace, Browse plugins, a plugin. When an operation of that page ends, `restoreList` looks for `root.id` among the marketplaces. On this route `root.id` is the id of a message, so nothing is found, `restoreList` returns false, and the browser ends on the list of messages. All pages of the route are lost.

Disable on that page ended on the Messages list. The same Disable through the Marketplaces tab stayed on the page of `fmt`, as TUI-S71 asks. By the code, a failed operation takes the same path, so the user also loses the marked action to try again. The failed case was not run.

**Fix:** With a message in the route, keep the pages of the route. `renew` has already given them the current records. This also replaces the present special case for a message:

```typescript
const catalog = route.find(({ page }) => page.kind === "catalog");
const isFromMessage = route.some(({ page }) => page.kind === "message");
this.stack.length = 0;
if (isFromMessage && previous) {
  const above = route.slice(0, route.indexOf(previous));
  this.stack.push(...above.slice(0, -1));
  this.position = at(above, -1);
} else {
  this.position = at(route, 0);
  if (!this.restoreList(this.position, catalog)) {
    return;
  }
}

if (previous?.page.kind !== "detail") {
  return;
}
```

### WR-02: A late result moves the marker of a user who moved it on the same page

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1416`, `1532-1537`, `1566-1578`
**Confidence:** High that it happens (reproduced twice). Medium that it is unwanted.

**Issue:** `finish` decides with `this.position === work.start` whether the user still stands where the operation began. Moving the marker changes `cursor` on the same object, so the check does not see it.

- On a plugin page, the user starts Fetch and moves up to Disable. When the fetch ends, the marker is back on Fetch.
- In Messages, the user starts Retry and moves down to another message. When the attempt ends, the marker is on the newest message.

`03-CASES.md` says of PBO-02 that a late result must never take the focus. That Retry leads to its newest message is a reviewed choice, but it was described for a user who waits. No wrong action runs, because `waits` holds the next input until a frame was drawn.

**Fix:** Remember the marker at the start and move it only when the user did not. This sketch was not run:

```typescript
// begin()
start: this.position,
cursor: this.position.cursor,

// finish(), before `renew`, which can move the cursor itself
const hasMoved = this.position.cursor !== work.cursor;
await this.showResult(command, outcome, markets !== undefined, hasMoved);

// showResult(), Messages branch: with hasMoved, `renew` has already kept the marker by its id
if (!hasMoved) {
  this.position = newPosition(at(route, 0).page);
}

// showResult(), after the new plugin page: `marked` is the label read before `route` is taken apart
if (hasMoved && marked !== undefined) {
  this.markAction(this.position, marked);
}
```

### WR-03: The guard against a second operation belongs to one browser, not to the session

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:522-526`, `1296-1299`; `edge/browser/browser-session.ts`
**Confidence:** Medium. Reproduced with two `PluginBrowser` objects on one session. The Pi side was read, not run.

**Issue:** `work` is a field of one `PluginBrowser`. Closing the browser during an installation leaves the command running, and a second browser on the same session does not know of it. It starts another operation, or closes with `reload`, while the first command still changes files.

While Pi is idle this cannot happen: Pi queues the next command until the first browse command returns. While a model turn runs, Pi runs extension commands at once. The sequence is then:

1. A turn runs. The user opens the browser, starts an install and presses Ctrl+C.
2. The user opens the browser again. It shows no running operation.
3. The turn ends, and the user presses Reload now. The browser closes and asks for a reload while the install still runs.

In the scratch program the result of the first install then went into the old session. A reload makes a new session, so that message and its reload notice would be lost.

**Fix:** Keep the running operation in `BrowserSession`, and let `refuses()` ask it. This sketch was not run:

```typescript
// BrowserSession
/** The operation that runs, also after its browser closed. */
running: { readonly verb: string; readonly target: string } | undefined;

// plugin-browser.ts
private refuses(): boolean {
  this.isRefused = this.options.session.running !== undefined;
  return this.isRefused;
}
```

`begin` sets the field and its `finally` clears it. The row above the hints must read it too, so that the second browser can name what it waits for.

## Info

### IN-01: A failed change of a plugin that no configuration declares offers no Retry

**Classification:** WARNING (Info tier)
**File:** `extensions/pi-claude-marketplace/edge/browser/retry.ts:50-53`, `79-81`
**Confidence:** High that it happens (reproduced with `layer: "none"`). It follows the written rule.

**Issue:** `isPending` needs a declaration for every change of an installed plugin. An installed dependency can have none. When its Disable or Uninstall fails with `lock held`, the message has no Retry, though the same action on the plugin page works. How common such plugins are was not checked.

**Fix:** For `disable` and `uninstall`, also accept `entry.layer === "none"`, or state this consequence beside the rule.

### IN-02: An open message does not show the line that a failed refresh adds

**Classification:** WARNING (Info tier)
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:773`, `1422`
**Confidence:** High. Reproduced.

**Issue:** The page of a message holds the `Message` object from when it was opened. If the user opens it while the lists are read and that read fails, `session.amend` replaces the object. The page keeps the old text until it is opened again. The notice under the page does show the new text.

**Fix:** Keep the id on the page and look the message up in `session.messages` when the page is drawn.

### IN-03: A fetch of several plugins that fails before it names its sources offers no Retry

**Classification:** WARNING (Info tier)
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1353-1373`, `edge/browser/retry.ts:114-130`
**Confidence:** High for the browser's behavior (reproduced with a stubbed failure). It was not checked which real failures come before the `started` event.

**Issue:** `unfinished` is filled from the progress events. When the command fails before the first event, the list is empty and the message is an error without Retry. The fetch of one plugin with the same failure does offer it. This is a different case from the reviewed one in which only a catalog failed.

**Fix:** Tell "no source was named yet" from "nothing is left", for example with `unfinished: undefined` until `started` arrives, and let Retry then repeat the whole selection.

---

_Reviewed: 2026-12-25T12:16:44Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
