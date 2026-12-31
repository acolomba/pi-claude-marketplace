---
phase: 05-installed-plugin-management
reviewed: 2026-12-27T13:40:46Z
depth: standard
files_reviewed: 63
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-text.ts
  - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/operation.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/removal-text.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
  - extensions/pi-claude-marketplace/edge/browser/update-form.ts
  - features/lib/picker-inspection.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/browse.feature
  - features/plugin/tui/bulk.feature
  - features/plugin/tui/fetch-many.feature
  - features/plugin/tui/filters.feature
  - features/plugin/tui/installed.feature
  - features/plugin/tui/install.feature
  - features/plugin/tui/install-many.feature
  - features/plugin/tui/install-partial.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/install-scope.feature
  - features/plugin/tui/messages.feature
  - features/plugin/tui/navigation.feature
  - features/plugin/tui/operations.feature
  - features/plugin/tui/plugin-info.feature
  - features/plugin/tui/pointer.feature
  - features/plugin/tui/prune.feature
  - features/plugin/tui/reinstall.feature
  - features/plugin/tui/reload-now.feature
  - features/plugin/tui/retry.feature
  - features/plugin/tui/search.feature
  - features/plugin/tui/selection.feature
  - features/plugin/tui/uninstall.feature
  - features/plugin/tui/update.feature
  - features/step_definitions/plugin/picker.steps.ts
  - features/step_definitions/plugin/uninstall.steps.ts
  - features/step_definitions/plugin/update.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - scripts/tui-unshipped.mjs
  - scripts/tui-verify.mjs
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/batch.test.ts
  - test/edge/browser/browser-text.test.ts
  - test/edge/browser/bulk-outcome.test.ts
  - test/edge/browser/change-outcome.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/operation.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/removal-text.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/shown-command.test.ts
  - test/edge/browser/update-form.test.ts
findings:
  critical: 1
  warning: 4
  info: 2
  total: 7
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-27T13:40:46Z
**Depth:** standard
**Files Reviewed:** 63
**Status:** issues_found

## Summary

This review covers the browser side of Phase 5: `git diff c58db3405..HEAD` for the 63 files above. `edge/handlers/plugin/browse.ts` and the orchestrators were read as callees.

One defect breaks the consent rule of PBL-07. When the offered version is not readable or equals the installed one, Info does not name what an update omits. The browser still counts these parts as shown, so an update with Partial drops them without a question. It needs no race and no second Pi.

Four warnings are about sentences that are false in a normal case. Two notes are about hints and raw text.

**How it was checked.** All seven findings were reproduced. The scripts load the whole extension in Node with a stand-in for Pi, a temporary home and local marketplaces, and press keys in the real browser. They are in `/tmp/claude-1000/s/748762790455/scratchpad/review-b`. No test suite, lint or Pi terminal was started.

**How deep each part was read.** The production modules under `edge/browser/` were read in full, apart from part of `batch.ts`. The diffs of `tui-compare.mjs`, `tui-reference.mjs`, `tui-scenarios.mjs`, `tui-case-proof.mjs`, `tui-verify.mjs`, `tui-unshipped.mjs`, `features/lib` and the step definitions were read. In the feature files, about two thirds of `update.feature` was read in full, and the results and `Then` steps of `retry`, `bulk`, `prune`, `reinstall` and `uninstall`. The other feature files, `tui-browser-cases.mjs`, the evidence file and the unit tests were only sampled. So "no finding" for those is weak evidence.

What was run or traced and found correct:

- **Consent after a Retry.** A failed update with Partial, then a new upstream version that omits one more hook, then Retry: the command refuses, Partial is off, and nothing changed.
- **Removal.** Retry asks again with Cancel selected, keeps `Keep data`, and names a dependency that became unused meanwhile. A second failure stores the same choices again. A plugin that is gone gets no Retry.
- **Bulk Retry.** With the User scope locked, Retry ran only the three plugins that were left, each with its own scope.
- **Keys and closing.** A second and third Enter during an update start nothing. An update of several plugins that outlives its browser reports in the next one.
- **Changes from outside.** Update and Reinstall after an uninstall, a disable or a reset by another command say what is true. Uninstall after an uninstall does too.
- **Comparison tools.** The special rules for the removal form, the dependency row and the hidden actions are gone, so the comparison became stricter. The seed of the prototype types its own words and takes none from the modules under review.

No necessity finding was made.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-11: Partial drops parts that Info never showed, when the offer has no version or the installed one

**File:** `extensions/pi-claude-marketplace/edge/browser/info-rows.ts:238-242`
**Classification:** BLOCKER
**Certainty:** certain. Reproduced end to end, in two variants (`c1.ts`, `c6.ts`).

**Issue:** `updateRows` returns no line at all when the offer has no readable version, or has the version that is installed. The list of omitted parts is lost with the line about the versions. The form still passes this offer as `shownOffer`, so `omitsMore` treats every omission in it as shown and lets the update through. PBL-07 says that an update must never leave out a part that its form did not show.

Variant 1, a plugin whose manifest declares no version:

1. Install `app`, which has one skill and no `version`.
2. The marketplace adds a `ConfigChange` hook to `app`. Pi does not support that hook.
3. Open `app`, then `Update now`. The form opens on Partial, with no reason and no version row.
4. Open Info. It says `Status: installed` and `Skills · supported`. It names no hook.
5. Check Partial and choose Update. The result is `✓ Updated app. Omitted: unsupported hooks.` The plugin is now partially installed.

Without Partial, the browser would send the user to that same Info with `app needs Partial. Info lists what it omits.`

Variant 2, equal versions: the local catalog has `app` 1.0.0 with the hook, and 1.0.0 without it is installed. The form says `Installed and offered: 1.0.0` and opens on Partial, and Info names nothing. Upstream publishes 2.0.0 with the same hook. The update installs 2.0.0 without the hook and without asking again. The scenario "An update can bring new content under the same version" shows that a git plugin can also move with an equal version.

The unit cases "nothing of an offer with the installed version" and "nothing of an offer without a version" (`test/edge/browser/info-rows.test.ts:705-716`) hold the first half of this in place.

**Fix:** Let the version decide only about the version line. Name the omissions whenever the offer needs Partial.

```ts
function updateRows({ plugin, info, offer }: InspectedPlugin): DocumentLine[] {
  if (!offer) {
    return [];
  }

  const version = shownVersion(offer.version);
  const isNew = version !== undefined && version !== shownVersion(info.version);
  const line = isNew ? [versionLine(info.version, version)] : [];
  if (!needsPartial(offer.status)) {
    return line;
  }
  // ... the omitted rows, with `...line` in front
}
```

A partially installed plugin that is up to date would then repeat its omissions. If that is not wanted, leave the rows out only when the installed row already names the same parts, and not because the versions are equal. Add a scenario for a plugin without a version that opens Info before it checks Partial.

## Warnings

### WR-11: After a Retry of the last plugin, the form points to an Info that names nothing

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1159-1164`, `:2124-2129`, `:2846-2856`
**Classification:** WARNING
**Certainty:** certain. Reproduced (`c2.ts`). Nothing wrong is installed.

**Issue:** `inspectOpen` reads a plugin again only when a plugin page is open. A Retry from Messages has none, so its form keeps the offer from before the command.

1. `app` and `lib` 1.0.0 come from a git marketplace. Upstream has 2.0.0 of both, but the folder of `lib` is missing.
2. `Update plugins` gives `Updated 1 plugin. Failed: lib.`
3. Upstream repairs `lib` as 3.0.0, with a hook that Pi does not support.
4. Open the message and choose Retry. The consent of a bulk update is `"any"`, so the command ends with `needs-partial` and not with `offer-changed`.
5. The form says `Update available: 1.0.0 → 2.0.0` and `⊘ lib needs Partial. Info lists what it omits.` Info lists nothing and also says 2.0.0.
6. Check Partial and choose Update. The answer is `The offer changed. Check it again.` Only now does the form show 3.0.0.

**Fix:** Let `inspectOpen` also take the plugin of an open form of an update or a reinstall when no plugin page is open. `renewInspection` already renews such a form.

```ts
const page = this.positions()
  .map(({ page: open }) => open)
  .find((open) => open.kind === "detail" || (open.kind === "form" && isMove(open.operation)));
const known = page?.kind === "form" ? page.detail.plugin : page?.kind === "detail" && page.plugin;
const plugin = known && this.find(known, known.scope);
```

### WR-12: A bulk result says that content was left out when only an option has no value

**File:** `extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts:61-65`, `:117-119`
**Classification:** WARNING
**Certainty:** certain for a reinstall, which was reproduced (`c3.ts`). By reading, a bulk update does the same.

**Issue:** `omissions` contains `options not set`. The single result treats that reason apart, but the bulk result does not.

1. Install `opt` with Partial. It has one skill and a required option without a value. Nothing in it uses the option, so Pi leaves nothing out.
2. `Reinstall plugins` says `Reinstalled 2 plugins. Content left out: opt.` Its message says `opt@tools [user]: reinstalled. Content left out (options not set).`
3. `Reinstall` on the page of `opt` says `Reinstalled opt. Some options are not set.`

The first two sentences are false, and the third contradicts them.

**Fix:** Count only real parts, as `omissionLine` and `reinstallNotes` do. Share one list without `options not set`, for example `lostParts` in `install-outcome.ts`. Use it in `movedText` and `isPartial`. `partially-installed` alone must then not set `isPartial`. Leave `options not set` among the other reasons of the line. Add a case for each action in `bulk-outcome.test.ts`.

### WR-13: Info of a disabled plugin says that its installation is supported

**File:** `extensions/pi-claude-marketplace/edge/browser/info-rows.ts:250-257`
**Classification:** WARNING
**Certainty:** certain. Reproduced (`c7b.ts`).

**Issue:** Every status except `partially-installed` gets the sentence for a supported installation. A disabled plugin has the status `disabled`, also when it was installed in part.

1. Install `app` 1.0.0 with Partial. Its `ConfigChange` hook stays out. Then disable it.
2. The marketplace offers 2.0.0 with the same hook.
3. Open `Update now`, then Info. It says `Status: disabled`, and then `The current installation is supported. Updating introduces unsupported content:`

Both parts are false here. The plugin already lacked the hook, and nothing is installed while it is disabled. The update only records the version, as its own result says. The recorded decision about disabled plugins (05-04) covers where the note stands, not this sentence.

**Fix:** Use the claim only for a plugin that really is supported now, and the neutral sentence otherwise.

```ts
const isWhole = plugin.status === "partially-upgradable" || plugin.status === "installed";
return isWhole
  ? [line, "The current installation is supported. Updating introduces unsupported content:", /* ... */]
  : [line, "The offered version leaves out:", ...omitted];
```

Use a condition that also covers `upgradable`, if a list can give that status beside an offer that needs Partial.

### WR-14: Enable of a partially installed plugin succeeds and reads as an error

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:443-447`, `:865-867`
**Classification:** WARNING
**Certainty:** certain. Reproduced (`c8.ts`). The same script gives the same result at `c58db3405`, so the defect is older than this phase. It is on the command side of the border, but it shows in the page of an installed plugin.

**Issue:** `appliedStatus.enable` accepts only the row `installed`. Enable of a plugin without all its parts ends with `partially-installed`, so the browser takes it for a failure and shows the raw text of the command.

1. Install `app` with Partial, then disable it.
2. Open its page and choose `Enable plugin`.
3. The page says `partially installed`, and the result is `⊘ ● tools [user]   ◉ app v1.0.0 (partially-installed) {unsupported hooks}  /reload to pick up changes`.

The plugin is enabled. Messages also keeps this as an error.

**Fix:** Accept both rows for Enable, and name what stays out.

```ts
const appliedStatus = {
  disable: ["disabled"],
  enable: ["installed", "partially-installed"],
  uninstall: ["uninstalled"],
};
```

`partialNotes` already words the omissions of such a row, so Enable can use it. The result is then `✓ Enabled app. Omitted: unsupported hooks.` Add a scenario.

## Info

### IN-11: A question with only Cancel still says how to choose

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:4337-4338`
**Classification:** Info
**Certainty:** certain. Reproduced (`c12.ts`).

**Issue:** `lib` came in with `app`. `Uninstall` on the page of `lib` asks with the reason and with `Cancel` as the only button. The hints still say `Tab/←→ choose`, and those keys do nothing.

**Fix:** Add `Tab/←→ choose` only when the page has more than one action.

### IN-12: A marketplace that is gone gives the raw text of the command

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:725-738`
**Classification:** Info
**Certainty:** certain. Reproduced for Update, Reinstall and Uninstall (`c14.ts`). It needs another Pi or terminal.

**Issue:** The form of `app` is open. Another Pi removes the marketplace `tools`. The action then ends with `⊘ A marketplace operation has failed.  ⊘ tools [user] (failed) {marketplace not added}`. It names neither the action nor the plugin. In this case `targetRow` finds no row for the plugin, so `resultFor` falls back to the text of the command. Nothing is lost, and the page goes back to the list correctly.

**Fix:** Read a failed row of the marketplace itself as the failure of the plugin, as `targetRow` already does for a failed sync. The result is then `Update failed for app: marketplace not added.`

---

_Reviewed: 2026-12-27T13:40:46Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
