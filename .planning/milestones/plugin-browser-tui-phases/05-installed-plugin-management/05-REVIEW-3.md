---
phase: 05-installed-plugin-management
reviewed: 2026-12-27T15:49:00Z
depth: standard
files_reviewed: 24
files_reviewed_list:
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/update-form.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/bulk.feature
  - features/plugin/tui/install-partial.feature
  - features/plugin/tui/installed.feature
  - features/plugin/tui/retry.feature
  - features/plugin/tui/uninstall.feature
  - features/plugin/tui/update.feature
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-scenarios.mjs
  - test/edge/browser/bulk-outcome.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
findings:
  critical: 0
  warning: 2
  info: 3
  total: 5
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-27T15:49:00Z
**Depth:** standard
**Files Reviewed:** 24
**Status:** issues_found

## Summary

This review covers the fixes of the first two reviews: `git diff 999924fd5..8c7628438`. The production code was read first and as new code.

There is nothing serious. No path was found in which an update leaves out a part that its form or Info did not show, beyond the limits that [05-CASES.md](05-CASES.md) lists. No path was found that keeps Partial on for an offer that was not shown.

Two warnings are new with the fixes. Info now promises a change that the update does not make, when the version is the same. And two races around the read after a refusal can leave an older state on the page. Both races need a key within the time of one local read, so they are unlikely. The three notes are about words.

**How it was checked.** Every finding was reproduced. The scripts load the whole extension in Node with a temporary home and local or git marketplaces, and press keys in the real browser. They are in `/tmp/claude-1000/s/748762790455/scratchpad/review-c`. Several of them also ran against the code of `999924fd5`, to tell new behavior from old. The two races of WR-22 were made visible by holding one read back.

What was run or traced and found correct:

- **Consent and Retry (`e1.ts`, `m2.ts`).** One route had a locked update, a Retry that failed again, a newer offer, Retry, Update without Partial, a still newer offer, Partial and Update, and Info. Every refusal turned Partial off, and form and Info showed the newest offer. The marker stood on Partial after a changed offer and stayed on Update after a missing consent, so Enter twice never agrees to anything. It is the same for a plugin without a version, and for hooks, MCP servers and LSP together.
- **What is compared and what is shown.** Both sides take the hooks from `omittedHookEntries` and the reasons from `narrowUnsupportedKinds`. The command compares each part that Info prints. The one part that it has and Info does not print is a lenient hook without a reason. That can never let a new omission through, because the reason `unsupported hooks` is then new as well.
- **The rule `isAbove`.** It never hides an omission, because an equal line stands on the same Info. Even a description that imitates a hook line stays visible (`d2.ts`). An empty list gives no line, and then the command compares with nothing that it could take as shown.
- **Keys during a command.** Every item of a form, Info included, does nothing while a command runs. During the read after a refusal only Escape works. No other update form can be open then.
- **Results of an error (`h1.ts`, `h2.ts`).** A bulk update that an error ends names what moved, also a dependency that is a target itself, and the reload is due. It is not due when nothing moved. A dependency that came in new is not named. Every row `updated` already needs a reload, so the events add none to a command that ended normally. `movedNote` reaches the text of such a command only when its rows and its events do not fit together, and no command that does this was found.
- **Enable (`f2.ts`).** `Enabled app. Omitted: unsupported hooks. Some options are not set. Also enabled: lib@tools.` Each part is said once. A disabled plugin that needs `app` is not touched and not claimed.
- **`rowlessResult`.** It names no wrong scope or marketplace. The command always runs with the scope of the page, and when the other scope has a marketplace of the same name, the command gives a row for the plugin.
- **Tests.** The new cases check the words that were wrong before, and no changed expectation lost its proof. H8-options, the two reload expectations and the older cases of `info-rows` now state the opposite of the fault. The comparison did not become wider: `tui-compare.mjs` got ten step counts, `tui-case-proof.mjs` got faults, and ten scenarios with an end that the prototype cannot reach run in Pi alone.

No necessity finding was made.

## Narrative Findings (AI reviewer)

## Warnings

### WR-21: Info promises that an update brings unsupported content, and the update then changes nothing

**File:** `extensions/pi-claude-marketplace/edge/browser/info-rows.ts:286-293`
**Classification:** WARNING
**Certainty:** certain. Reproduced (`w1.ts`). It is new with the fix of CR-11.

**Issue:** For an offer with the installed version, Info now uses the sentence of a newer version: `The current installation is supported. Updating introduces unsupported content:`. For a plugin that is a folder of its marketplace and declares a version, an update with an equal version does nothing. Only a plugin from git, or one without a version, can move then.

1. `app` 1.0.0 is a folder of the git marketplace `tools`, and it is installed whole.
2. Upstream adds a `ConfigChange` hook and keeps the version 1.0.0. The marketplace is updated.
3. Open `app`, `Update now`, `Info`. It says `Updating introduces unsupported content:` and `⊖ Hook: ConfigChange · unsupported`.
4. Check Partial and choose Update. The result is `✓ app is already up to date.` The page stays `installed`, and nothing was left out.

The names must stay, because the update may still find a newer version or a new commit. Only the sentence is false. No content is lost.

**Fix:** Use the claim only when a readable version differs, or when nobody can read a version. In every other case the neutral sentence is true.

```ts
const isSameVersion = version !== undefined && !isNewer;
return wholeStatuses.includes(plugin.status) && !isSameVersion && !lacksOnlyOptions(row)
  ? [/* the sentence about updating */]
  : [...line, "The offered version leaves out:", ...omitted];
```

U41-same and the unit case "what an offer under the installed version leaves out" then expect the neutral sentence. Add a unit case with the status `installed`.

### WR-22: The read after a refused update can leave an older state on the page

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1192-1215`, `:2899-2913`
**Classification:** WARNING
**Certainty:** certain that the code does it, reproduced with a held read (`g1.ts`, `g2.ts`). Unlikely in use: such a read took 24 ms with a small marketplace. The code of `999924fd5` does neither.

**Issue:** There are two ways, and both need a user who leaves the form.

**A read that ends late.** The new branch `else if (isRefused)` also runs for a good read, when a later operation renewed the lists meanwhile. It then writes back what the page had before that operation.

1. Choose Update without Partial and press Escape while it runs. The page says `app needs Partial`, and the read of `inspectOpen(true)` begins.
2. Before it ends, choose `Disable plugin`. The page says `disabled` and `✓ Disabled app.`
3. The first read ends. The page now says `partially upgradable` and offers `Disable plugin`, under the result `✓ Disabled app.` Nothing reads the page again until the user leaves it.

**A form that the user leaves during its read.** After a refusal `askForUpdate` reads the new offer. When the user presses Escape before the read ends, nothing gives that offer to the page behind, and `show` starts no other read.

1. The form shows 2.0.0. Upstream has 3.0.0 with one more hook that Pi leaves out.
2. Choose Update without Partial, and press Escape during the read that follows the refusal.
3. The page says `⊘ app needs Partial. Info lists what it omits.` Its Info still says `1.0.0 → 2.0.0` and does not name the hook of 3.0.0.

Before the fix this Info showed 3.0.0. The consent is safe in both ways, because the form reads its offer again when it opens.

**Fix:** Let only the newest lists decide, and read again for a form that is gone.

```ts
} else if (isRefused && this.markets === markets) {
  renewInspection(this.positions(), { ...known, offer: undefined });
```

```ts
if (isUpdateForm(page)) {
  renewInspection(this.stack, page.detail);
} else {
  void this.inspectOpen(true);
}
```

Add a unit case for each way. The present ones cover a read that fails and a read that ends in time.

## Info

### IN-21: A marketplace that is gone still gives raw text for Fetch, Install, Enable and Disable

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:751-767`, `:871-873`, `:894-904`
**Classification:** Info
**Certainty:** certain. Reproduced (`e2.ts`, `e3.ts`). The texts are as old as before the fix. The claim that they are gone is new.

**Issue:** 05-CASES.md says that `rowlessResult` takes the failure of the marketplace as that of the plugin "for every action". Update, Reinstall and Uninstall do it, and so do Enable and Disable when no scope has the marketplace any more. These ends do not:

| Another Pi removes `tools`, then | The browser says |
| --- | --- |
| `Fetch`, or `Install` of a plugin that needs a download | `⊘ (no marketplaces)` |
| `Install` of a plugin that is here | `⊘ A marketplace operation has failed.  ⊘ tools [project] (failed) {marketplace not added}` |
| `Enable plugin` or `Disable plugin`, when the User scope also has a `tools` | `⊘ No change. A plugin operation has failed.  ● tools [project]   ⊘ app (skipped) {not installed, marketplace in user scope}` |

The typed fetch reports an empty list, so there is no failure to find. The install stops at the read of its offer, and `resultFor` returns there before `rowlessResult`. The row of Enable is `skipped`, and only its own text follows.

**Fix:** Give the failed offer read of `checkOffer` the same treatment as a command without a row. For a fetch, take an empty cascade as `marketplace not added`. For Enable and Disable, read a `skipped` row with `not installed` as a failure with its reasons. Or correct the sentence in 05-CASES.md and name these ends there.

### IN-22: Info does repeat the omissions of a partially installed plugin that is up to date

**File:** `extensions/pi-claude-marketplace/edge/browser/info-rows.ts:269-284`, `test/edge/browser/info-rows.test.ts:777-789`
**Classification:** Info
**Certainty:** certain. Reproduced (`f2.ts`, `m2.ts`).

**Issue:** The comment, 05-CASES.md and the fix report say that Info leaves the lines out when the rows above have them. With a hook this never happens. The record of an installed plugin gives only the reason `⊘ unsupported hooks`, and the offer gives `⊖ Hook: ConfigChange`. One line differs, so all of them come again. After `Updated app: 1.0.0 → 3.0.0.` Info shows:

```text
⊖ MCP server: live · unsupported — ws
⊖ MCP server: more · unsupported — ws
⊘ unsupported mcp
⊘ unsupported hooks
⊘ lsp
The offered version leaves out:
⊖ Hook: ConfigChange · unsupported
⊖ MCP server: live · unsupported — ws
⊖ MCP server: more · unsupported — ws
⊘ lsp
```

Nothing newer is offered there. The unit test "Info says once what both the installation and its up-to-date offer lack" passes, because it gives the installed plugin the row of an offer, with named hooks. The real command does not write such a row. No sentence is false, and nothing is hidden.

**Fix:** For an equal version, show only the lines that are not above. The user still reads every part on the same page. Give the unit test an installed row with the reason alone. If the repetition is wanted, correct the comment and the two documents.

### IN-23: Info says that a version leaves out an option that is only not set

**File:** `extensions/pi-claude-marketplace/edge/browser/info-rows.ts:286-293`
**Classification:** Info
**Certainty:** certain. Reproduced (`d1.ts`).

**Issue:** The page of `opt` says `The update has options that are not set; see Info.` Info then says `The offered version leaves out:` and below it `required option "key" has no default, so it is not set`. An option without a value is no lost part. That is the rule of WR-12, and the page already follows it. The unit case "no unsupported content of an offer that only lacks an option" holds this sentence in place.

**Fix:** When `lacksOnlyOptions(row)` is true, show the note about the option without the sentence above it, because the note explains itself.

## What was not checked

- No project suite, lint, comparison or Pi terminal ran here. The red and green results and the counts of the fix report were read and not repeated.
- The new Cucumber scenarios were read and not run, with or without their faults. The evidence file was read only as a diff.
- The built-in MCP of Pi was not run. The scripts had no MCP adapter and no registry.
- A Retry of several plugins that an error ends in the middle was read in the code and its unit tests only.
- The typed commands were compared with their old output only where a script ran them.

---

_Reviewed: 2026-12-27T15:49:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
