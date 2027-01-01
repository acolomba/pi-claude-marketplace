---
phase: 04-compatibility-and-batch-installs
reviewed: 2026-12-26T13:09:42Z
depth: standard
files_reviewed: 19
files_reviewed_list:
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - features/plugin/tui/install-many.feature
  - features/plugin/tui/retry.feature
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-scenarios.mjs
  - test/edge/browser/batch.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/shown-command.test.ts
  - test/edge/handlers/plugin/browse.test.ts
findings:
  critical: 1
  warning: 2
  info: 2
  total: 5
  necessity: 0
status: issues_found
---

# Phase 4: Code Review Report, Third Round

**Reviewed:** 2026-12-26T13:09:42Z
**Depth:** standard
**Files Reviewed:** 19
**Status:** issues_found

## Summary

The review covers the second fix round, `2c6728c4f..9984082c5`. The ids go on from [04-REVIEW-2.md](04-REVIEW-2.md).

This round did leave a new defect. The form of a changed dependency now has the right scope, but its Install does not install what the form shows (CR-05). The old form led to the other scope, and there it did install the offer. WR-08 is a case of WR-05 that is still open. WR-09 is older than this round, but the fix report says that it cannot happen.

CR-05 and WR-08 have one cause. An install of an enabled dependency in its own scope is a promotion: it changes the record and the configuration, and no file. `Retry` treats it as an install of the current offer. So it compares, shows and asks about content that the command never reads. One fix can cover both.

**How it was checked.** Each finding was reproduced with the real browse, install, info and fetch handlers on real folders in a hermetic home, with local git repositories for the remote plugins. The scripts are `a.test.ts` to `d.test.ts` in `/tmp/claude-1000/s/748762790455/scratchpad/r3`, with their logs. The folder `bt` ran the same steps on the code of `2c6728c4f`, except for IN-04. The scripts print screens, commands and records, and assert nothing.

**What held:**

- Esc and close during the reads of `Retry` start no command. Tab keys and mouse clicks change nothing during these reads. I tried each one with two plugins left and a read that waited.
- After the browser closed and opened again, `Retry` still compared with the offer of the first attempt.
- Info is the same for unchanged local content when the plugin is a dependency, is disabled, is in the other scope, or has `installs disabled`. I read this in the code. The two false changes that I found are in IN-05.

**Limits.** No suite, lint or Pi terminal ran. The changes in `scripts/`, in the features and in the tests were read as a diff, partly by their titles and assertions only. The evidence hashes in `tui-browser-evidence.json` were not checked. The choices under "Decisions to revisit" and the known limit T-04-21 are not repeated. The necessity rubric gave no finding.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-05: The form of a changed dependency shows an offer that Install does not install

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1840-1855`, also `:1373-1375` and `:1984`
**Classification:** BLOCKER
**Confidence:** high. Reproduced, and new in this round.

**Steps:**

1. `app` depends on `lib` 1.0.0. Check both, choose Install, and press Ctrl+X while `app` installs. The result is `Installed app. Installed as a dependency: lib.`
2. The source of `lib` changes to 2.0.0, with one more skill and another text in the old one.
3. Open the message and choose `Retry`. The form says `The offer changed. Check it again.` and `Status: available · Version: 2.0.0`.
4. Choose Install.

**Wrong outcome:** The result is `✓ Installed lib.`, without a further word. The record is still 1.0.0, the new skill is not there, and `SKILL.md` has the old text. The user checked 2.0.0 and runs 1.0.0. The typed command says `{already installed, dependency promoted}`, but the browser drops these words.

**Three more wrong ends of the same form:**

- `lib` 1.0.0 is complete, and 2.0.0 has an unsupported hook. The form refuses Install with `lib needs Partial. It is installed as a dependency.` The command would work without Partial and would omit nothing.
- `lib` 1.0.0 came in without a hook, and 2.0.0 is complete. The form shows `available` and nothing that is omitted. When the user clears Partial, the result is `lib needs Partial.` The page gives no reason for it.
- The same `lib` with Partial still on ends in `✓ Installed lib.` The form showed every part as supported, but the hook is still missing and the result does not say so.

**Cause:** `promoteDependencyRecord` in `orchestrators/plugin/install-flow-results.ts` changes only `provenance` for an enabled record. It needs `--partial` when the installed copy is partial, and it never looks at the offer. The browser decides from the offer alone. At `2c6728c4f` the form had only the other scope, where the command is a real install. V9-scope checks the scope, the text and the provenance, but not the version or the files.

**Harm:** No data is lost, and no content runs that the user did not get before. The user believes that a version is installed that is not.

**Fix:** For a dependency in the scope of the attempt, compare nothing and open no form for the offer. Its content is already installed, and the first result named what it lacks. Take `--partial` from the installed copy:

```ts
const own = this.find(key, scope);
if (own && isDependencyIn(this.markets, key, scope)) {
  const isPart = own.status === "partially-installed";
  // A promotion changes no file, so the offer has no say in it.
  // Run the command with `partial: true` only when isPart.
}
```

A disabled dependency is the exception: its promotion does install the files of the current source, so it keeps the comparison and the form. `checkTarget` must also refuse when the record is no longer a dependency at the start of the command, because the command would then install the unread offer. Extend V9-scope with the version of the record and the files on disk. When the source is newer, a line such as `lib stays at 1.0.0. Update it to get 2.0.0.` would tell the user the next step.

## Warnings

### WR-08: Retry of several dependencies repeats a failure without end when one of them became complete

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:185-205`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1813-1820`
**Classification:** WARNING
**Confidence:** high. Reproduced. It is a case of WR-05 that the fix did not reach.

**Steps:**

1. `app` depends on `lib` and `lib2`, and both have an unsupported hook. Check all three, turn on Partial, choose Install, and press Ctrl+X while `app` installs. Both come in as partial dependencies.
2. The source of `lib` loses its unsupported hook. `lib2` does not change.
3. Choose `Retry`.

**Wrong outcome:** `Retry` runs `install lib@tools` without `--partial`, and the command refuses. The result is `Installed as a dependency: lib, lib2.`, and both stay dependencies. The new message offers `Retry` again, with the same end each time. I ran it three times. No form opens, and the page of a dependency offers only the other scope. So the browser has no way out, and only the typed command with `--partial` helps. The same happens when both became complete.

**Cause:** `checkConsent` takes Partial from all plugins, because the offer of `lib` changed. Then `lacksPartial` is false for `lib`, because its offer is `available`. So `steps.some(runs)` is true, and the form of the first dependency never opens. Whether `lib` needs Partial depends on its installed copy, not on its offer.

**Fix:** The fix of CR-05 covers it, when `checkConsent` leaves a dependency of the target scope out of the comparison and takes its `--partial` from the installed copy. Add a unit test with one dependency that became complete and one that did not change.

### WR-09: Retry brings in a plugin without the consent that its message has just asked for

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:415-420`, `:181-206`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1796-1800`
**Classification:** WARNING
**Confidence:** high. Reproduced for one plugin left and for two. The code of `2c6728c4f` does the same.

**Steps:**

1. `alib` is remote and has an unsupported hook, which nobody knows yet. `zapp` depends on `alib`. Check both, turn on Partial, choose Install, and press Ctrl+X while `alib` runs.
2. The result is `Canceled. Needs Partial: alib. Not started: zapp.`, and the message says `alib@tools: needs Partial (unsupported hooks).`
3. Choose `Retry`.

**Wrong outcome:** `Retry` runs `install zapp@tools --partial` without a question. `alib` comes in without its hook. The result is `✓ Installed zapp. alib@tools: Omitted: unsupported hooks.` With two plugins left, the result line says only `✓ Installed 2 plugins.`, and the loss stands in the message.

**Why the known limit does not cover it:** T-04-21 covers omissions that nobody knows at the first attempt. Here the browser knows them and has told the user that `alib` needs a consent. The fix report says for T-04-26 that "no plugin can bring in another one that lost its consent". That holds only for the plugins that `Retry` repeats. `unfinishedBy` leaves out a plugin that needs Partial, so neither `checkConsent` nor `installAgain` sees it.

**Fix:** Keep the plugins with the end `needs-partial` in the end of the batch, and take `--partial` from every step of `Retry` while one of them is still not installed. A cheap form:

```ts
// In the end of a batch:
asked: pluginsOf(ends, "needs-partial"),
// In installRest, before the split into one and several:
const isBarred = asked.some((key) => !this.find(key, scope)?.installed);
```

When `isBarred` is true, `Retry` runs a plugin that needs no Partial itself without it. A plugin that needs Partial opens its form or stays checked, as after any lost consent.

## Info

### IN-04: A read that never ends before the first command blocks every operation

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1581-1585`, `:1615-1625`
**Classification:** INFO
**Confidence:** high for the code, low for how often it occurs. It needs a read that hangs, such as a dead network folder. Reproduced with an Info handler that never answers. That a reopened browser refuses too comes from the code.
**Issue:** `beginBatch` waits for `prepare()` without a limit. Ctrl+X sets the signal, but nothing looks at it before the read ends. The page stays at `Canceling…`, and `session.work` is never released. So `begin` refuses every later operation, also after the browser closes and opens again. No command has started, so there is no reason to wait. This round made the read part of every batch, also without Partial. `listsNow` has a limit of two seconds for this case.
**Fix:** End the wait when the signal aborts. The run then gives `Not started` for all:

```ts
const stopped = new Promise<readonly BatchStep[]>((resolve) => {
  control.signal.addEventListener("abort", () => resolve(planned), { once: true });
});
steps = await Promise.race([prepare(), stopped]);
```

### IN-05: "The offer changed" can stand over an offer that did not change

**File:** `extensions/pi-claude-marketplace/edge/browser/retry.ts:114-118`
**Classification:** INFO
**Confidence:** high. Both cases are reproduced, and the first text of each is older than this round.
**Issue:** Two unchanged remote plugins count as changed.

- The catalog names version 1.0.0 and `plugin.json` names 1.1.0. Before the download Info gives 1.0.0, and after it 1.1.0. `Retry` of this dependency asks again, although the download is the one that the user agreed to. The fix of CR-05 also ends this case for a dependency.
- `kit` is downloaded for User, and the batch goes into Project. The first install copies the marketplace into Project, whose own download folder is empty. Info now says `remote` with the same version, so the form says `The offer changed.` The user then downloads `kit` a second time and gives the consent again.

With several plugins left, the second case takes Partial from all of them. That is an accepted choice, but it has a visible cost here: at `2c6728c4f` `Retry` installed `zed`, and now it ends with `Needs Partial: kit, zed.` The checks stay, so the user has a next step.
**Fix:** The text can say what is true: `Cannot compare the offer. Check it again.` for a plugin that Info gives as `remote` after it was known. To avoid the second case, read the offer from the marketplace that the user saw, while the source is the same.

---

_Reviewed: 2026-12-26T13:09:42Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
