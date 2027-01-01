---
phase: 05-installed-plugin-management
reviewed: 2026-12-27T17:02:43Z
depth: standard
files_reviewed: 18
files_reviewed_list:
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - features/plugin/tui/fetch.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/installed.feature
  - features/plugin/tui/update.feature
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-scenarios.mjs
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
findings:
  critical: 0
  warning: 2
  info: 1
  total: 3
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-27T17:02:43Z
**Depth:** standard
**Files Reviewed:** 18
**Status:** issues_found

## Summary

This review covers the fixes of the third review: `git diff 0553f5897..b2a528d89`. The production code was read first. The claims of [05-REVIEW-FIX-2.md](05-REVIEW-FIX-2.md) were tested and not taken as proof.

There is nothing critical. The five findings of [05-REVIEW-3.md](05-REVIEW-3.md) no longer show in their own sequences. Two warnings and one note remain:

- WR-31 is partly new with these fixes. Info leaves an omission out of its list when the description of the plugin has the same text.
- WR-32 is older than these fixes, but the fix report says that it cannot happen. After a refusal, the page of an `installed` or `disabled` plugin can stay without the offer that its own notice points to.
- IN-31 is what is left of IN-21.

**How it was checked.** All three findings were reproduced in the real browser of the whole extension, with a temporary home. The scripts are in `/tmp/claude-1000/s/748762790455/scratchpad/review-c`. The main ones also ran on the code of `0553f5897`.

What was run or traced and found correct:

- **The races of WR-22 (`g1.ts`, `g2.ts`).** The late read no longer brings back the enabled state, and Info shows the offer of 3.0.0 after Escape during the read.
- **The numbered reads.** Traced for open, reopen, Back, tab change, a result, a failed read, two plugins and a new browser. A read that began earlier never replaces a later one. While a command runs, the form refuses to open its Info, so no Info can stand above a form with a refused offer.
- **A failed read after a refusal (`i1.ts fail`).** The form says that the offered version is not known, Partial is off, and the choice stays available.
- **Retry with moving offers (`e1.ts` with and without versions, `i2.ts`).** Every refusal turned Partial off and showed the newest offer.
- **`updateRows`.** For a newer version it prints every omission. For an equal version, or none, each omission stands on the page, with the exception in WR-31. Run for the statuses installed, disabled, partially installed and partially upgradable, with hooks, MCP servers, LSP and options.
- **`browse.ts`.** The new sentences for a marketplace that is gone are right for Fetch, Install, Enable and Disable (`e2.ts`, `e3.ts`, `d4.ts`). For a plugin that only the catalog lost, the sentence of Fetch is true too (`j1.ts`). A canceled fetch still says that it was canceled, because `summaryOf` looks at that first. `already enabled` and `already disabled` take the same path as before.
- **The new tests.** On the code of `0553f5897`, 7 tests of `info-rows.test.ts`, 1 of `open-pages.test.ts`, 4 of `plugin-browser.test.ts` and 4 of `browse.test.ts` fail, each at its own subject. Four single changes to the new code (no `forgetOffer`, no number in `inspectOpen`, no read after the user left, `forgetOffer` for any plugin) each made at least one test fail.
- **Changed expectations.** None lost a proof. U41-same has the fault `wrong reason` instead of `lost omission`, but its step still compares every row.

## Security points

- **Opening a form or Info uses no network: holds.** The browser reads through `info` without `--fetch`, and the offer with `offerOnly` (`edge/handlers/plugin/browse.ts:1149-1157`, `orchestrators/plugin/info.ts:3897`), which stays outside `NETWORK_SEAMS` in `eslint.config.js`. `s1.ts` logged every `git`, `ssh` and `fetch` while the page, Info and the forms of Update, Reinstall and Uninstall opened, also for a disabled plugin. There was none.
- **The command compares after the sync and before the first change: holds.** `declineUnshownOmissions` (`orchestrators/plugin/update-preflight.ts:1244`) runs at line 1415, before the branch for a disabled record at line 1421 and before the swap. An offer that nobody could read becomes an empty one, and not "any" (`browse.ts:242` and `:270`). `s1.ts` got a refusal in all four combinations of enabled or disabled, with an offer or without.
- **A Retry never carries a Partial consent to another offer: holds for the Retry of one plugin, and not after a bulk update.** `edge/browser/plugin-browser.ts:2154` gives the command the offer that the first form showed, and a changed offer ends Partial. After an update of several plugins with Partial, the Retry passes `"any"` (`plugin-browser.ts:2153-2155`, `browse.ts:1213`). It then takes whatever the newest offer leaves out. That is the recorded decision about bulk consent, and these fixes did not change it.

## Narrative Findings (AI reviewer)

## Warnings

### WR-31: A description with the text of an omission removes that omission from the list in Info

**File:** `extensions/pi-claude-marketplace/edge/browser/info-rows.ts:295-298`, `:348`
**Classification:** WARNING
**Certainty:** High. Reproduced with `d6.ts one` and `d6.ts two`. It needs a plugin author who writes such a description, so it is unlikely by accident.

**Issue:** `updateRows` leaves out each line that equals any row above it. The rows above include the description, which the author of the plugin writes. Omissions and descriptions are both plain strings, so they can be equal and mean different things.

1. A plugin with its own repository has version 1.0.0 and the description `⊖ MCP server: live · unsupported — ws`. The user installs it.
2. A new commit under the same version adds an MCP server `live` and a hook, and Pi supports neither.
3. The user opens `Update now`, then Info:

   ```text
   Status: installed
   ⊖ MCP server: live · unsupported — ws
   Skills · supported
   The offered version leaves out:
   ⊖ Hook: ConfigChange · unsupported
   ```

4. The list names only the hook. The user chooses Partial and Update. The result is `✓ Updated plug. Omitted: unsupported hooks, unsupported mcp.`

The command takes the server as shown, because `shownOffer` passes the whole row. With one omission alone, the list and its sentence are missing completely.

The code of `0553f5897` had the gap only when every omission stood above. For two omissions it printed both, so the case of step 3 is new. PBL-07 depends on this list.

**Fix:** Compare only with the rows that say what the installation lacks, and never with the description:

```ts
const lacks = [...omissionRows(info), ...reasonRows(detail), ...(info.notes ?? []).map(clean)];
return [...rows, ...updateRows(detail, lacks)];
```

A test should have a description that equals one of two omissions, under the same version.

### WR-32: After a refused update, the page of an installed or disabled plugin has no offer, and its notice points to an Info that names nothing

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1191`, with the calls at `:2883` and `:2930`
**Classification:** WARNING
**Certainty:** High. Reproduced with `j2.ts op`, `j2.ts read` and `j3.ts op`. The result on `0553f5897` is the same, so it is not a regression. The user needs only one Escape while the command runs, and that time includes the refresh from the network.

**Issue:** After a refusal, `inspectOpen` has to read the new offer for the page. It asks for an offer only when a form of Update or Reinstall is open, or when `updateCheckOf` finds the status in `movable`. `installed` and `disabled` are not in that set. A plugin whose version did not change, or that has no version, stays `installed` when its marketplace offers other content.

1. `plug` 1.0.0 is installed from its own repository. A new commit under 1.0.0 adds a hook that Pi does not support.
2. The user chooses `Update now`, then `Update` without Partial, and presses Escape while `Updating plug…` stands there.
3. The page says `⊘ plug needs Partial. Info lists what it omits.`
4. The user opens Info on that page. It shows the version, `Status: installed` and `Skills · supported`, and no word about the hook.

The same happens with Escape during the read after the refusal, which is the case that the new branch at line 2930 is for. A disabled plugin gives the same page with `Status: disabled`. When the user stays in the form, all is right.

Nothing is lost without a question, because the next form reads the offer again. But the notice is false, and [05-REVIEW-FIX-2.md](05-REVIEW-FIX-2.md) says that the page behind the form reads the new offer itself. The unit test of that branch uses only `partially-upgradable`.

**Fix:** Let a refusal ask for the offer, whatever the status is:

```ts
private async inspectOpen(asked?: UpdateCheck): Promise<void> {
  ...
  const check = asked ?? (isAsked() ? updateCheck : updateCheckOf(plugin));
```

Then call `this.inspectOpen(updateCheck)` at line 2930, and `this.inspectOpen(isRefused ? updateCheck : undefined)` at line 2883. The call to itself at line 1202 needs no change. The new test needs the status `installed`.

## Info

### IN-31: Install and Enable still show raw text when the catalog lost the plugin or cannot be read

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:1088-1089`, `:676-678`
**Classification:** Info
**Certainty:** High. Reproduced with `j1.ts path Install`, `j1.ts path "Enable plugin"`, `d4.ts corrupt Install` and `d4.ts missingdir Install`. It is the same on `0553f5897`.

**Issue:** IN-21 is fixed for a marketplace that is gone. When the marketplace is still there, these stay:

| Action | What changed meanwhile | What the browser says |
| --- | --- | --- |
| Install | The catalog lost the plugin | `⊘ A plugin operation has failed. ● tools [user] <no autoupdate> ⊘ plug (failed) {not in manifest}` |
| Install | The catalog is broken | The same with `{unparseable}` |
| Install | The folder of the marketplace is gone | The same with `{source missing}` |
| Enable | The catalog lost the plugin | `⊘ A plugin operation has failed. ● tools [user] ⊘ plug v1.0.0 (failed) cause: Plugin "plug" not found in marketplace "tools".` |

Update, Reinstall and Fetch name the plugin and the reason in the same situations.

**Fix:** For Install, `checkOffer` has the failed row with its reasons, so it can give them as the failure:

```ts
if (read && (!read.info || read.info.status === "failed")) {
  const reason = read.info?.reasons?.join(", ");
  return { result: reason ? { ...read, failure: { reason, causes: [] } } : read };
}
```

For Enable, the row has a cause and no reason. `refusedResult` could use the first cause as the reason. Both can also wait.

## What was not checked

- No project suite, no ESLint, no `fallow` and no type check ran. The four changed test files ran alone, on copies of the code outside the repository.
- The Cucumber scenarios, the comparison with the prototype and the fault runs did not run. Their changes were read only, and the numbers of the fix report were not checked.
- A real terminal, `ssh`, Windows and the project scope with an untrusted project were not tested.
- The result of Uninstall was not run again. Its code did not change.
- Closing and reopening the browser during a refusal was traced in the code and not run.
- The point that the fix report leaves open was read and not reproduced: the lists cannot be read again while a page opens. The next update compares again there.

---

_Reviewed: 2026-12-27T17:02:43Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
