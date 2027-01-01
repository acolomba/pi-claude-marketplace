---
phase: 04-compatibility-and-batch-installs
reviewed: 2026-12-26T15:46:22Z
depth: standard
files_reviewed: 17
files_reviewed_list:
  - docs/output-catalog.md
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - features/plugin/info.feature
  - features/plugin/tui/install-many.feature
  - features/plugin/tui/retry.feature
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-compare.mjs
  - scripts/tui-scenarios.mjs
  - test/edge/browser/batch.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/orchestrators/plugin/info.test.ts
findings:
  critical: 0
  warning: 1
  info: 1
  total: 2
  necessity: 0
status: issues_found
---

# Phase 4: Code Review Report, Fifth Round

**Reviewed:** 2026-12-26T15:46:22Z
**Depth:** standard
**Files Reviewed:** 17
**Status:** issues_found

## Summary

The review covers the fourth fix round, `cb3685244..f00237abb`. The ids go on from [04-REVIEW-4.md](04-REVIEW-4.md).

The fixes do what the report says. One of them has a side effect: the choice of Partial that the session now keeps also survives the rule that takes Partial away while another plugin waits for a consent (WR-11). The old code did not have this problem. IN-08 is a gap in the typed `info --fetch` that is older than this round.

### The findings of the fourth round

| Finding | State | How it was checked |
| --- | --- | --- |
| WR-10, gaps A and B | Fixed | Read in the code. Info names the dependencies of a plugin that installs in part, for a folder and for a downloaded repository. An `unavailable` row names none |
| Gap C | Fixed | Read in the code. A dependency with the same offer keeps the consent of the others in five real runs |
| IN-06 | Fixed | A read that ends 1 second after Ctrl+X keeps the consent. One that ends after 2.6 seconds does not |
| N4 | Fixed, but see WR-11 | The form of a dependency that is gone takes the choice of the user |
| N5 | Fixed | The text was true in four runs: a newer whole version, a newer partial version, a whole copy, and a copy without a version |
| IN-07 | Accepted | Not checked again |

**How it was checked.** The runs used the real browse, install and info handlers on real folders in a hermetic home, with local git repositories for the remote plugins. The scripts are `a.test.ts` to `e.test.ts` in `/tmp/claude-1000/s/748762790455/scratchpad/r5`, with their logs. The folder `bt` ran `b` on the code of `cb3685244`. The folder `ft` ran `b` on a copy of `f00237abb` with the fix of WR-11. The scripts print screens, commands and records, and assert nothing. They change `state.json` by hand to remove or disable a plugin, and they make an install fail with an error in the handler.

**The points of the request:**

- **Two or more Retries.** Two failed attempts to make a dependency explicit, then a third one: both plugins keep `--partial` and install. After a failed attempt, a disabled dependency that is alone opens its form with the choice of the user. With a second plugin left, both lose Partial, no command runs, and the form of the dependency opens with Partial off. A direct run after `ownInstall` with a kept choice cannot happen, because the offer is then empty. So the line that starts `selection` and not `own.command` does no harm.
- **`checkConsent`.** An unchanged dependency does not take the consent. I tried a whole one, one in part, one with an MCP server that goes from User into Project, and two from git, with and without a version in the catalog. A dependency whose first read failed takes the consent once. The other plugin then leaves the unfinished ones and stays checked, so nothing loops.
- **The stop race.** I tried reads that end within the two seconds, that end after them, and that fail in either case, and a browser that closes during the reads. No install command ran after Cancel in any of them. Each batch left one message.
- **`repeatBatch`.** The difference is right. A step that becomes explicit needs the command as it was kept, because `promotionOf` reads the choice from it when the session has none yet. The other step needs the command without the flag of the copy.
- **Texts.** `dependencyResult` was true in each run. The new line of `info` stands last, as the catalog says.

**Limits.** I ran no repository suite on the tree, no lint and no Pi terminal. The changes in `scripts/`, in the features and in the tests were read as a diff. The points under "Accepted" and "Decisions to revisit" of the fix report are not repeated. The necessity rubric gave no finding.

## Narrative Findings (AI reviewer)

## Warnings

### WR-11: The form of a dependency that is gone has Partial on while another plugin waits for a consent

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1824-1828`, with `extensions/pi-claude-marketplace/edge/browser/batch.ts:196-204`
**Classification:** WARNING
**Confidence:** high for the code, low for how often it occurs. Reproduced in both scopes, and new in this round.
**Issue:** While a plugin waits for its consent, `installRest` takes `partial` from the command of the last plugin, because no other plugin may bring the waiting one in (PBL-03). But it passes `only.seen` on as it is. After an attempt to make the plugin explicit, `seen.wantsPartial` holds the choice of the user, and `ownInstall` prefers it to the command. So the flag comes back.

Steps, with Partial on. All three plugins have an unsupported hook, and `app` needs `lib`:

1. Install `app`, `kit` and `lib`, and press Ctrl+X while `app` installs. `lib` comes in as a dependency.
2. `kit` now leaves out one more hook. `Retry` fails for `lib` and says `Needs Partial: kit.`
3. Another Pi removes `app` and `lib`, and `lib` now needs `kit`.
4. `Retry` opens the form of `lib` with `[x] Partial`. The form does not name `kit`.
5. Install runs `lib@tools --partial` and says `Installed lib. Omitted: unsupported hooks. kit@tools: Omitted: unsupported hooks.` So `kit` is there without the hook that nobody agreed to leave out.

On the code of `cb3685244` the same steps open the form with `[ ] Partial`, and Install says `lib needs Partial.` V14-open asks for the same. No new test has a dependency that is gone while another plugin waits.
**Fix:** Take the kept choice away together with the flag. Change it only when it is true, because a plain `false` would empty the offer of a plugin that no attempt made explicit:

```ts
const seen = isWaiting && only.seen.wantsPartial ? { ...only.seen, wantsPartial: false } : only.seen;
this.installAgain({ ...command, ...(partial && !isWaiting && { partial }) }, seen);
```

With this change, on a copy, the form opens with Partial off in both scopes, and `plugin-browser.test.ts` passes.

## Info

### IN-08: `info --fetch` of a plugin that is not here yet leaves out its dependencies

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:1654-1665`, `docs/output-catalog.md:3574`
**Classification:** INFO
**Confidence:** high. Reproduced for a whole plugin and for one that installs in part. The cause is older than this round, and the browser is not affected, because it reads Info again after a download.
**Issue:** `info` reads the dependencies from the files of the plugin before `--fetch` gets them. So the first `info far@tools --fetch` takes them from the catalog entry, and shows no line when the entry has none. The row itself says `(partially-available)` with all components. The same command without `--fetch` then shows `dependencies: base@tools`. The new sentence of the catalog says that a plugin that is not installed shows the line in both states, because the consent covers the dependencies. In this case it does not, and nothing tells the user that the list was not read.
**Fix:** Read the dependencies again from the tree that the fetch got, inside `runFetchLocked` in `buildGitNotInstalledRow`:

```ts
const own = await readOwnManifestDependencies(reader, pluginRoot);
const fetched = own.kind === "readable" ? renderDependencyList(own.dependencies, mpRecord.name) : dependencies;
```

A list that is `undefined` after a readable manifest means a bad manifest and needs the present `invalid manifest` row. An empty one means no line. If this is left for later, the catalog should say that the line of a first `--fetch` comes from the catalog entry.

---

_Reviewed: 2026-12-26T15:46:22Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
