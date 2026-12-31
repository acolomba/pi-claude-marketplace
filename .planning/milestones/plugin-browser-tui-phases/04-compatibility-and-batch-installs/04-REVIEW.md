---
phase: 04-compatibility-and-batch-installs
reviewed: 2026-12-26T09:35:16Z
depth: standard
files_reviewed: 68
files_reviewed_list:
  - .agents/skills/cucumber/rules/world-and-stand-ins.md
  - .fallowrc.json
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/footer-hints.ts
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/install-form.ts
  - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/message-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/operation.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/browser/selection.ts
  - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - features/lib/https-git-host/server.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/catalog-text.feature
  - features/plugin/tui/fetch.feature
  - features/plugin/tui/install-configuration.feature
  - features/plugin/tui/install-many.feature
  - features/plugin/tui/install-partial.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/install-scope.feature
  - features/plugin/tui/install.feature
  - features/plugin/tui/navigation.feature
  - features/plugin/tui/operations.feature
  - features/plugin/tui/plugin-info.feature
  - features/plugin/tui/pointer.feature
  - features/plugin/tui/reload-now.feature
  - features/plugin/tui/retry.feature
  - features/plugin/tui/search.feature
  - features/plugin/tui/selection.feature
  - features/plugin/tui/terminal.feature
  - features/step_definitions/git-host.steps.ts
  - features/step_definitions/plugin/compatibility.steps.ts
  - features/step_definitions/plugin/installation.steps.ts
  - features/step_definitions/plugin/operations.steps.ts
  - features/step_definitions/plugin/selection.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - scripts/tui-unshipped.mjs
  - scripts/tui-verify.mjs
  - test/architecture/https-git-host-server.test.ts
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/batch.test.ts
  - test/edge/browser/footer-hints.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/install-form.test.ts
  - test/edge/browser/install-outcome.test.ts
  - test/edge/browser/message-rows.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/operation.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/selection.test.ts
  - test/edge/browser/shown-command.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/register.test.ts
findings:
  critical: 3
  warning: 4
  info: 2
  total: 9
  necessity: 0
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-26T09:35:16Z
**Depth:** standard
**Files Reviewed:** 68
**Status:** issues_found

## Summary

The review covers `306ba4b0a..HEAD` on `features/tui`. I read all changed production code under `edge/browser/` and `browse.ts`, and the typed install code behind it (`install.ts`, `install-flow-ledger.ts`, `install-flow-results.ts`), which this phase does not change.

The base of the batch is sound: one typed command for each member, no Cancel into a running install, exceptions kept to their member, and names cleaned before they reach the terminal. The defects are where the batch assumes that a member stands alone:

- A dependency from another marketplace makes later members fail, and one of them is then reported as failed although it is installed (CR-01).
- After Cancel, a member that came in as a dependency is reported as not started (CR-03).
- A changed Scope can be ignored when the next keys arrive before the next frame. The batch then installs into the scope that the user left (CR-02).

The warnings are about consent and about what the form shows: the list can describe another offer than the one that installs, and Partial can cover content that nobody saw.

**How it was checked.** The three critical findings and all four warnings were reproduced. CR-01 ran the real install, info and browse handlers on real folders in a hermetic home. The others drove the real `PluginBrowser` class with a stand-in for the commands. The scripts are in `/tmp/claude-1000/s/748762790455/scratchpad` (`rv1.ts`, `rv2.test.ts`, `rv3.ts`, `rv-lib.ts`). No project suite, lint or Pi terminal was started.

**Limits.** Not everything in scope was read line by line:

- `plugin-browser.test.ts` and `browse.test.ts`: the tests of the batch, of the selected plugins and of the target check were read, the rest by title.
- Features: `selection.feature`, `install-many.feature` and most of `install-partial.feature` were read. The other feature files were not opened.
- Scripts: `tui-unshipped.mjs` was read in part, and the first 560 lines of `tui-compare.mjs`. The changes in the other scripts were not reviewed.

For the parts that were not read, no finding does not mean that they are clean. In the tests that were read, I found one that expects the wrong rule (see CR-01), and none that checks nothing. CR-01 to CR-03 show cases that no test covers.

The necessity rubric was read. It gave no finding.

The reviewed differences, open assumptions and weak proofs of `04-CASES.md` are not repeated here.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A dependency from another marketplace makes later members of the batch fail, also one that is installed

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:284-314`, with `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:686-699`
**Classification:** BLOCKER
**Confidence:** high. Reproduced with the real handlers.
**Issue:** `runBatch` remembers only the marketplace of each installed member in `added`. An install into Project also takes along the marketplace of a dependency (D-MF-04). For a later member of that marketplace, `checkTarget` finds an `own` record, `isAdded` is not set, and `resolved.scope` (`project`) differs from `source.scope` (`user`). The member fails with "The marketplace changed", although nothing changed it but the batch.

Sequence: User has `tools` with `app`, which depends on `lib@extras`, and `extras` with `lib` and `kit`. Check all three, press `i`, choose Project, install.

```text
⊘ Installed app in Project scope. Failed: kit, lib. See Messages.
kit@extras: The marketplace changed. Check the offer again.
lib@extras: The marketplace changed. Check the offer again.
state.json of Project: tools: app (explicit), extras: lib (dependency)
```

`lib` is installed but reported as failed, against D-18, and it does not become explicit, against D-17. A later prune can remove it. `kit` fails for no reason.

The same gap exists for a member that reports `failed` after its state was saved: its marketplace is not in `added` either (from reading, not reproduced).

`batch.test.ts:462-500` expects `isAdded` to be undefined for a member of another marketplace, so it fixes the wrong rule. U12-dependency has both plugins in one marketplace.
**Fix:** Let every member after a change of this batch count its target record as added. `checkTarget` still compares the source identity, so a marketplace with another source still fails.

```ts
let hasChanged = false;
// ...
const result = await perform(command, hasChanged ? { ...check, isAdded: true } : check).catch(/* ... */);
const end = endOf(plugin, result);
ends.push(end);
done += 1;
hasChanged ||= end.kind === "installed" || end.reload;
```

With this change in a scratch copy, the same run gave `✓ Installed 3 plugins in Project scope.`, and `lib` was explicit. The existing suites did not run against it. Change the expectation in `batch.test.ts`, and add a case with a dependency from a second marketplace.

### CR-02: Keys that arrive before the next frame install a batch into the scope that the user just left

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1500-1506`
**Classification:** BLOCKER
**Confidence:** high. Reproduced on the component. The timing in a real terminal was not measured.
**Issue:** For several plugins, `changeScope` replaces the page with a new object and does not call `dropFrame()`. The items of the last frame stay active, and each of them holds the old `form`. Until the next frame, `Install N plugins` calls `submitBatch(oldForm)`, and a change of Partial, Map model or Configuration goes to an object that is no longer shown.

Sequence: check two User plugins, press `i`, go to Scope, then send Left or Right, End and Enter with no frame between them. Both commands ran with `--scope user`. With a frame between the keys, both ran with `--scope project`. The result says only `Installed 2 plugins.` in the first case, without a scope. In a second run, Space on Partial after the scope change left the box empty.

Pi draws at most once in 16 ms, so quick input over SSH, tmux or a key macro can do this. The project already guards the form of one plugin against it (`plugin-browser.test.ts:2208`, "cannot submit a previous scope while the next offer awaits repaint"). The form of several plugins has no such test.
**Fix:** Drop the frame with the page, as other changes do:

```ts
} else {
  this.position.page = { ...form, scope };
  this.dropFrame();
}
```

If keys in one burst must act on the new scope, let the items read the form of the open page when they run. Add the test of line 2208 for two checked plugins.

### CR-03: After Cancel, a member that came in as a dependency is reported as not started

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:293-296`, with `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1561-1571`
**Classification:** BLOCKER
**Confidence:** high. Reproduced on the component, with a stand-in for the install that brings the dependency along. CR-01 shows that the real install does that.
**Issue:** After a stop, each member that is left becomes `not-started` without a look at the target scope. When `app` depends on `lib` and both are checked, a Cancel during `app` lets `app` finish and bring `lib` along. The browser then says:

```text
⊘ Installed app. Not started: lib. See Messages.
lib@tools: not started.
```

The refreshed lists show `lib` as installed and end its check, so the message and the list disagree. The message also has an error mark and offers Retry for `lib`. Closing the browser during `app` has the same path.
**Fix:** Look at the scope once after a stopped run, before the result is composed:

```ts
const ran = await runBatch(steps, { /* ... */ });
const isStopped = ran.some(({ kind }) => kind === "not-started");
const now = isStopped ? await this.options.refresh().catch(() => undefined) : undefined;
const isThere = ({ name, marketplace }: PluginName) =>
  now
    ?.find((m) => m.name === marketplace && m.scope === scope)
    ?.plugins.some((p) => p.name === name && p.installed) === true;
const ends = ran.map((end) =>
  end.kind === "not-started" && isThere(end.plugin)
    ? { ...end, kind: "installed" as const, lines: [] }
    : end,
);
```

The snippet was not run. D-17 wants such a plugin to become explicit, and this run did not do that. Either keep Retry for it, or let the line in Messages say that it came in as a dependency.

## Warnings

### WR-01: The form of several plugins offers and starts in a scope whose marketplace does not have a member

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:42-54`
**Classification:** WARNING
**Confidence:** high. Reproduced: the form offers User, starts there, and sends the command that cannot work.
**Issue:** For several members, `batchScopes` checks only that User has each marketplace, by name. For one member, `installScopes` also checks the plugin. The two scopes can hold different versions of one catalog, for example when only one was updated. With `aonly` only in the Project copy of `tools`, and `kit` in User, the form starts on User and sends `install aonly@tools --scope user`. The typed command refuses that as `{not in manifest}`, although Project would work.

The decision under "Choices" in `04-CONTEXT.md` is "Those that every member permits". The prototype has the same gap, so this is a deviation from the decision and not from the reference.
**Fix:** Intersect the scopes of the members, and fall back to the present rule only when nothing is left:

```ts
const permitted = members.map((member) => installScopes(markets, member));
const common = (["project", "user"] as const).filter((s) => permitted.every((p) => p.includes(s)));
return common.length ? common : ["project"];
```

Check the result against U3-scope and TUI-S66 before you use it, because `installScopes` can be empty for a member whose catalog was lost.

### WR-02: "Selected plugins" can show another offer than the one that the batch installs

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:944-945` and `1429-1431`, with `extensions/pi-claude-marketplace/edge/browser/selection.ts:44-52`
**Classification:** WARNING
**Confidence:** high. Reproduced.
**Issue:** `membersOf` keeps the first row of a plugin, and that is Project's row when both scopes offer it. The form starts on User and installs from User's marketplace. The list, and the page that it opens, still show Project's version, status, description and components.

In the run, Project offered `app` 1 as `○ available` and User offered `app` 2 as `⊖ partially-available`. The form was on User. The list showed `○ app@tools`, and its page showed version 1. With Partial on, `app` 2 was installed with `--partial`, and no page had named what it leaves out. With Partial off, the result says `Needs Partial: app` for a plugin that the list calls available. PBL-03 wants consent that names the omissions.
**Fix:** Give the `members` page the scope of the form, and map each member to its source there:

```ts
// where the page is pushed
this.push({ kind: "members", market: form.market, scope: this.choicesOf(form).scope });
// where its entries are built
const shown = this.membersIn(page).map((p) => this.sourceOf(p, page.scope) ?? p);
entries = this.memberEntries(shown);
```

### WR-03: Retry keeps the consent to Partial when the omissions changed

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:109-111` and `179`, with `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1727-1737`
**Classification:** WARNING
**Confidence:** high. Reproduced for a Retry with one plugin left. The path for several was read, not run.
**Issue:** `hasSameContent` compares only status and version. A plugin from a local folder or an unpinned repository can change without a new version. When it is still `partially-available` with the same version but lacks more parts now, Retry sends `--partial` again.

In the run, the first attempt read `unsupported mcp`. Before Retry, Info read `unsupported hooks` too. Retry installed `kit` with `--partial` and never opened the form. A Retry of a single install compares the whole offer and opens the form for this case. When one plugin of a batch is left, the browser has just read the new omissions and ignores them.
**Fix:** With one plugin left and Partial on, open the form, because no offer was confirmed for it:

```ts
this.installAgain(command, ({ plugin }, source) => {
  const version = this.find(plugin, plugin.scope)?.version;
  const now = seenOffer(source, { status: plugin.status, version });
  return command.partial !== true && isSameOffer(seen, now, scope);
});
```

With several left, the lists hold no omissions. Either store the reasons in `SeenOffer`, or run without Partial, so that such a plugin ends as `needs Partial` and stays checked.

### WR-04: The first attempt sends `--partial` for a plugin that its source does not show

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:154`
**Classification:** WARNING
**Confidence:** high for the flag, which was reproduced. Medium for the effect, which needs a catalog that changes or becomes readable between the read and the command.
**Issue:** `partial && entry?.status !== "remote"` is true when `entry` is undefined. That happens when the target's marketplace lacks the plugin (WR-01) or its catalog could not be read. The content is unknown, as it is for a remote plugin, but the command carries consent. If the catalog can be read when the command runs, it leaves out parts that nobody saw. The comment above the function says the opposite, and `repeatBatch` drops the flag for the same state ("a member that its unread source does not show runs without Partial"). The test of `planBatch` for a lost plugin covers only a Partial that is off.
**Fix:**

```ts
const isKnown = entry !== undefined && entry.status !== "remote";
const options = chosenOptions({ partial: partial && isKnown, mapModel });
```

## Info

### IN-01: An explicit install by another Pi can be reported as "needs Partial"

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:641-645`
**Confidence:** medium. From reading, not reproduced. It needs another Pi between the check and the command.
**Issue:** `dependencyResult` changes every `already installed` result to `needs-partial`. When another Pi makes the record explicit after `checkTarget`, the typed command answers with a `skipped` row, and that result is changed too. The browser then asks for a Partial that is not needed.
**Fix:** Change the result only for a `failed` row, which is what a refused promotion gives. A `skipped` row keeps its own result.

### IN-02: A change that only the hidden part of a source shows does not count as a new source

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:117-119`
**Confidence:** high that the comparison misses it, which was reproduced on `isSameOffer`. Low that it happens.
**Issue:** `SeenOffer.source` is the text for the screen, with query and `=` values masked. `https://h/x.json?channel=stable` and `?channel=evil` both become `?channel=***`, so Retry sees the same source and keeps the consent. Status and version must also match, and the user must have replaced the marketplace under the same name.
**Fix:** Keep the identity that `browse.ts` already has in `sourceIdentities` for this comparison, or a hash of it, and the masked text only for the screen.

---

_Reviewed: 2026-12-26T09:35:16Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
