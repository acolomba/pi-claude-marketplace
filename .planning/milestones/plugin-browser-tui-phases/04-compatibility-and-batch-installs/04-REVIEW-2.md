---
phase: 04-compatibility-and-batch-installs
reviewed: 2026-12-26T11:44:34Z
depth: standard
files_reviewed: 24
files_reviewed_list:
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - features/plugin/tui/install-many.feature
  - features/plugin/tui/retry.feature
  - features/step_definitions/plugin/selection.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-scenarios.mjs
  - test/edge/browser/batch.test.ts
  - test/edge/browser/browser-list.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/selection.test.ts
  - test/edge/browser/shown-command.test.ts
  - test/edge/handlers/plugin/browse.test.ts
findings:
  critical: 1
  warning: 3
  info: 1
  total: 5
  necessity: 0
status: issues_found
---

# Phase 4: Code Review Report, Second Round

**Reviewed:** 2026-12-26T11:44:34Z
**Depth:** standard
**Files Reviewed:** 24
**Status:** issues_found

## Summary

The review covers the ten fix commits, `a6ee3cb17..99341365c`. The ids go on from [04-REVIEW.md](04-REVIEW.md).

Seven of the nine fixes hold: CR-01, CR-02, WR-01, WR-02, WR-04, IN-01 and IN-02. I found no way around them. Two fixes are partial:

- CR-03 now names a dependency that came in before a stop, and its message offers `Retry` to make it explicit. That `Retry` often cannot do so: it can lead into the other scope (CR-04), or drop the consent to Partial and end without a next step (WR-05).
- WR-03 now compares what Partial leaves out, but not the options without a value (WR-07). It also added a result that contradicts the installation (WR-06).

**How it was checked.** All four findings above were reproduced with the real browse, install and info handlers on real folders in a hermetic home. The scripts are `deps.test.ts`, `a3.test.ts` and `chg.test.ts` in `/tmp/claude-1000/s/748762790455/scratchpad/r2`, with their logs. `deps-base.test.ts` ran the same steps on the code of `a6ee3cb17`: CR-04 and WR-05 were there before the fixes, under the words `Not started`.

**Limits.** No suite, lint or Pi terminal ran. The changes in `scripts/`, in the features and in the tests were read as a diff. The evidence hashes in `tui-browser-evidence.json` were not checked. The choices under "Decisions to revisit" are not repeated. The necessity rubric gave no finding.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-04: Retry of a dependency that came in before a stop goes to the other scope

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1820-1864` and `1393-1398`, with `extensions/pi-claude-marketplace/edge/browser/retry.ts:50-61`
**Classification:** BLOCKER
**Confidence:** high. Reproduced in both directions with the real handlers. It is older than the fixes, but CR-03 made this `Retry` the way to make the plugin explicit.
**Issue:** Two parts of the code disagree about a dependency:

- `canInstall` permits `Retry` for a dependency in its scope. `installScopes` does not, because the plugin is installed there.
- When the offer differs from the first attempt, `installAgain` opens the form. `choicesOf` asks `batchScopes`, which leaves out the scope of the dependency. Only the other scope is left, and the form silently takes it, with the marker on `Install`.

The offer differs without any real change. `isSameOffer` compares the version of the list. A plugin without a version in its manifest has none in the list before it is installed and `hash-…` after. A remote plugin gets a new version and status in the same way.

Sequence, with `app` (depends on `lib`) and `lib` in a User marketplace, both without a version:

1. Check both, press `i`, keep User, install, and press `Ctrl+X` during `app`. The result is right: `Installed app. Installed as a dependency: lib.`
2. Open the message and choose `Retry`. The form says `Scope: Project (this repository)`, with no other choice.
3. Press `Enter`.

```text
CMD lib@tools --scope project
✓ Installed lib in Project scope.
STATE user    lib: dependency, app: explicit
STATE project lib: explicit
```

The user asked for User and gets a second copy in Project. In User `lib` stays a dependency that a later prune can remove. The scope row is on the form, but the only other text is `The offer changed. Check it again.`

With Project as the first choice, the form says `Scope: User (all projects)`, and `Install` ends with `The marketplace changed. Check the offer again.`, although nothing changed. In both cases the form cannot reach the scope that the user chose.

No test sees this. U21-joined has its marketplace only in Project, where the form falls back to the right scope. The unit test "Retry installs it" also has one scope, and the same version on both sides.
**Fix:** Let a form keep a scope that has its plugin only as a dependency:

```ts
// choicesOf, for the form of one plugin
const isPromotion =
  form.kind === "form" &&
  plugins.some((p) => {
    const own = this.find(p, form.scope);
    return own?.installed === true && own.layer === "none";
  });
const permitted = isPromotion ? [form.scope] : batchScopes(this.markets, plugins);
```

This snippet was not run. Check it against a dependency page that offers an install into the other scope: that form starts in the other scope, so the rule must not touch it.

Better still, do not ask when nothing changed. Info gives the version of the offer in both states, so compare that one, or let a version that was unknown before not count as a change. Add a case with the marketplace in User and plugins without a version, for each target scope.

## Warnings

### WR-05: Retry drops the consent to Partial for two or more dependencies and leaves no next step

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:182-195` and `112-114`
**Classification:** WARNING
**Confidence:** high. Reproduced with the real handlers. It is older than the fixes, and CR-03 kept it.
**Issue:** `repeatBatch` keeps `--partial` only when the status of the list is the same. A dependency was `partially-available` at the first attempt and has the status of an installed plugin now, so `hasSameContent` is false. The consent goes, although nothing changed. For one plugin that is left, the browser compares the status of Info, and `Retry` works.

Sequence: `app` depends on `lib` and `lib2`, and each of these has a hook that Pi leaves out. Check all three, turn Partial on, install, and press `Ctrl+X` during `app`. The result is `Installed app. Installed as a dependency: lib, lib2.` Then `Retry`:

```text
CMD lib@tools --scope user
CMD lib2@tools --scope user
⊘ Needs Partial: lib, lib2. See Selected plugins.
```

Partial was on, and the message sends the user to a page that does not exist: neither plugin is checked any more. The new message has no `Retry`, and an installed plugin has no `Install` for its own scope. The browser has no way left to make them explicit.
**Fix:** For a dependency in the target scope, do not compare its installed status. Let `checkOmissions`, which now reads Info for each consent, decide:

```ts
const isDependency = entry?.installed === true && entry.layer === "none" && source.scope === scope;
const hasConsent = partial === true && (isDependency || hasSameContent(seen, now));
```

`seen.status` stays `partially-available`, so `hasOmissions` is true and the omissions are compared. A step of a dependency whose omissions differ still needs a way on, as in WR-06. The snippet was not run.

### WR-06: Retry says "Needs Partial" for a plugin that it just installed

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:333-341` and `367-384`, with `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1614-1615`
**Classification:** WARNING
**Confidence:** high. Reproduced with the real handlers. New with the fix of WR-03.
**Issue:** `checkOmissions` takes a member whose omissions changed out of the run. But an earlier member with `--partial` still brings it along as a dependency, because `--partial` covers the whole closure. `runBatch` then gives the member the end `needs-partial` without a look at the scope. `afterStop` looks only after a stop, and only at `not-started`. This is the contradiction of CR-03 at another end.

Sequence: `app` depends on `lib`, which has one hook that Pi leaves out. Both are checked with Partial on, and the batch is stopped before its first command. Then `lib` gets a second such hook, with the same version. `Retry`:

```text
CMD app@tools --scope user --partial
✓ Installed app. Needs Partial: lib.
STATE user  lib: dependency, app: explicit
```

`lib` is installed, without both hooks. The refresh ends its check, so the footer does not count it, and the success has no `Retry`. The fix of WR-03 expects that such a plugin "stays checked", and here it does not.
**Fix:** Look at the target scope also for a member that ran no command because it lacks Partial, when a command of the batch ran. Then name it as a dependency:

```ts
const isIdle = steps.some(({ lacksPartial }) => lacksPartial) && ran.some(({ reload }) => reload);
const ends = isStopped || isIdle ? afterStop(ran, await this.listsNow(), scope) : ran;
// afterStop
const entry =
  kind === "not-started" || kind === "needs-partial" ? entryIn(markets, plugin, scope) : undefined;
```

This was not run. `batchText` says `Canceled.` for a dependency when nothing was installed, so check its words for a run that nobody stopped. `Retry` for such an end must open the form, because the consent does not cover the new omissions.

### WR-07: Retry does not notice that Partial now leaves more options without a value

**File:** `extensions/pi-claude-marketplace/edge/browser/info-rows.ts:129-136`
**Classification:** WARNING
**Confidence:** high. Reproduced with the real handlers. WR-03 is fixed for hooks and servers, but not for this.
**Issue:** `omissionsOf` returns the hooks, the servers and the reasons. For options it has only the reason `options not set`, which does not say which ones. The names stand in a note, `required options "token", "url" have no default, so they are not set`. The form shows this note among the omissions (`offerRows`, `named`), and `installOutcome` counts `options not set` as an omission too. The comment of `omissionsOf` says "as the user reads it", and this row is missing.

Sequence: `kit` needs the option `token`, and `zed` needs nothing. Both are checked with Partial on, and the first attempt ends before `kit` is installed. Then `kit` also needs `url`, with the same version. `Retry` runs `install kit@tools --scope user --partial` without a question and says `Some options are not set.` With one plugin left the same function decides, so the form does not open there either (from reading). A `Retry` of a single install compares the whole offer and asks.
**Fix:** Add the option note, in the way `offerRows` does:

```ts
const options = (info.notes ?? []).filter((note) => optionNote.test(note));
return [...omissionRows(info), ...options, ...reasons];
```

Add a case to `omissionsOf` with one option and with two.

## Info

### IN-03: `memberEntries` has two doc comments

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:676-677`
**Classification:** INFO
**Confidence:** high.
**Issue:** The fix of WR-02 put a new comment below the old one. The old one says that a row stands for a plugin "whichever scope its row has", and this is no longer so: the row has the offer of the scope of the form.
**Fix:** Keep one comment:

```ts
/** The checked plugins as the scope of their form offers them. An id names no scope, so the marker stays. */
```

---

_Reviewed: 2026-12-26T11:44:34Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
