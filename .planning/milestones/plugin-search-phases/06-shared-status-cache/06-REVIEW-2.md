---
phase: 06-shared-status-cache
reviewed: 2026-12-16T04:55:45Z
depth: deep
files_reviewed: 17
files_reviewed_list:
  - extensions/pi-claude-marketplace/domain/manifest-cache.ts
  - extensions/pi-claude-marketplace/domain/manifest.ts
  - extensions/pi-claude-marketplace/shared/completion-cache.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/file-identity.ts
  - test/domain/manifest-cache.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/search.test.ts
  - test/edge/register.test.ts
  - test/integration/plugin-status-freshness.test.ts
  - test/orchestrators/edge-deps.test.ts
  - test/orchestrators/plugin/candidate-facts.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/search.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/shared/completion-cache.test.ts
  - test/shared/file-identity.test.ts
findings:
  critical: 0
  warning: 1
  info: 2
  total: 3
  necessity: 0
status: fixed
---

# Phase 6: Code Review Report, Second Pass

**Reviewed:** 2026-12-16
**Depth:** deep
**Files Reviewed:** 17 (the source and test files of `e0c83fd1..8519c039`)
**Status:** fixed (see the line at the end of each finding)

## Summary

The three fixes close their findings. I reproduced each finding on `e0c83fd1`, and none of them reproduces on `8519c039`.

One warning is new. The header of `manifest-cache.ts` says that only an edit by hand can give a replaced catalog its old identity. That is wrong: `marketplace remove` and then `marketplace add` can do it, and so can git in a local marketplace folder. All of these need a file system with whole-second times and two writes in one second. I found no stale row on a file system with fine times.

The finding numbers continue from `06-REVIEW.md`.

### Do the fixes close the findings?

For the whole-second cases I mounted a real ext4 image with 128-byte inodes through `fuse2fs`. It stores whole seconds and gives every folder one size, so nothing here is simulated unless the text says so.

| Finding | `e0c83fd1` | `8519c039` |
|---|---|---|
| WR-01, two fetches in one second, whole-second file system | 8 of 25 rounds stale, still stale after 2.5 s and in the other Pi | 0 of 25 |
| WR-01, random commands against a build with no cache, whole-second file system | 27 stale lists in 171 steps | 0 in 153 steps |
| WR-02, catalog replaced with equal size and modification time, then read by a second process | the second process prints both rows wrong | right in both processes |
| WR-03, checkout put back before or after the save, on both file systems | `plain` shows `{source missing}` in all 4 runs | right in all 4 runs |
| WR-03 after a crash, put back by `marketplace update` | `{source missing}` | right |

The last row is the path that the first review named and did not run.

### Did the fixes break something?

- **Does a reader or a command change the root each time?** No. I ran 24 commands over a git clone, a commit-pinned clone, a hosted catalog, and a local folder. None changed a marketplace root, and afterwards the cache of the three cached kinds served every time. The local folder is cached for completions only. There the facts are read again after a clone is added, which is the existing rule. These commands also included an install of a plugin whose source is `./`. A refresh that replaces a checkout does change the root, as it must.
- **A missing root** gives the value `absent` and does not fail. The cases for a root that appears and a root that goes away hold in memory and in the file.
- **Does `canHideNextChange` hold back saves on an ordinary file system?** Not after `marketplace add` (a git clone), a `tar` restore with whole-second times, or `utimes` with a past time. The new change time has fractions, so the rule does not apply. One case does hold back saves: a modification time in the future (IN-03).
- 406 random steps and about 13,100 lists by three processes on tmpfs gave no stale row.

### Does a moved fixture now pass for the wrong reason?

No. I put the same 13 faults into both commits and ran the 21 test files of the cache and its readers, with `file-identity.test.ts` added on the new commit (1,724 and 1,754 tests). I then compared which tests failed. For 11 of the faults, every test that failed before still fails, including "never serve a fact", "serve every fact", and "no time limit". The moved cases therefore still depend on the cache.

The other two faults remove one check value each:

- **Without the catalog value**, 8 freshness cases no longer fail. Each of them runs a refresh that replaces both the checkout and the catalog, so either value shows the change. Their titles promise only the new rows, so they are still right. The catalog value alone is covered by 15 other cases.
- **Three "rejects" or "removed" cases** differ only because my fault was written another way in the two commits.

All 14 faults in the new code (the root value, each part of the two-second rule, the identity, and the check after the load) were found by at least one test.

There is no necessity finding. I have no finding against the two test and style skills.

## Narrative Findings (AI reviewer)

## Warnings

### WR-04: The catalog memory has no whole-second rule, and commands can meet the case that its header calls an edit by hand

**File:** `extensions/pi-claude-marketplace/domain/manifest-cache.ts:36-40` (the claim) and `:113-116` (the save)

**Issue:** The header says: "The extension replaces a catalog through a rename, which gives it another inode, so only an edit by hand can do this." A rename gives another inode only while the old file still exists. I checked each writer of a marketplace catalog:

| Writer | Can the new catalog have the old inode? |
|---|---|
| Refresh by swap (`clone-swap.ts:505-529`) | No, the old checkout waits in the backup folder |
| Hosted refresh (`hosted-catalog.ts:100-109`) | No, the old file exists until the rename |
| `marketplace add` that replaces a marketplace (`add.ts:1110`, `:2037`) | No, the old clone is set aside |
| `marketplace remove`, then `marketplace add` (`remove.ts:1167`, `add.ts:2037`) | **Yes**, the old tree is gone first |
| `reset`, then its rebuild | Yes by the same order; I did not run it |
| Two refreshes in a row | Possible, because the first one frees the first inode; not seen in 15 tries |
| A local folder, through `git checkout`, `git pull`, or a tool that writes the file | **Yes**, and the extension does not write there at all |

On a file system with whole-second times, two catalogs of equal size in one second then have the same four values. The memory returns the old one until the file changes again or Pi reloads.

The effect also leaves the process. Two seconds later the status cache accepts saves again. The Pi with the old catalog saves its facts by the old positions, under the check values of the new catalog. Every other Pi then shows wrong rows for up to ten minutes. This is the effect of WR-02 again. D-PS-14 in `PROJECT.md` names only a catalog "edited in place twice" and says that a reload ends it. A reloaded Pi still reads the wrong facts from the file.

It is rare: whole-second times, equal size, and two writes in one second. A person is unlikely to do it by hand. A script or a tool that generates the catalog can.

**Reproduce:** On the ext4 image, with a hosted catalog of two plugins, in one second: `marketplace add`, `list`, swap the two entries at the URL, `marketplace remove market`, `marketplace add`. The first try gave the same inode, size, and times. After `fetch aa@market` and 2.6 s, `list` in the same Pi and then in a new process:

```text
same Pi:   ○ aa v1.0.0 (available)   ◌ zz (remote)
new Pi:    ◌ aa (remote)             ○ zz v1.0.0 (available)     <- both wrong
```

For a local folder, `list`, `git checkout two`, and `list` again showed the old plugin in 9 of 10 rounds. Both runs on tmpfs gave 0.

**Fix:** Use the rule that the status cache has. With this change both runs above gave no wrong row, and the 5 test files that I ran for it pass:

```ts
const checkedAt = Date.now(); // before the first stat
// ...
if (
  after !== undefined &&
  fileIdentity(after) === identity &&
  !canHideNextChange(after, checkedAt)
) {
  entries.set(manifestPath, { identity, ...outcome });
}
```

The cost is one more parse for a read within two seconds of a change, on such a file system only. Add a case to `test/domain/manifest-cache.test.ts`, replace the "Residual risk" paragraph, and remove the matching sentence from D-PS-14. If you keep the limit instead, correct both texts: name the writers above, and say that the wrong facts reach other Pi processes for ten minutes.

**Fixed:** efe85759: the catalog memory keeps no outcome when `canHideNextChange` is true for the `stat` after the load, with the time taken before the first `stat`. The header and D-PS-14 are corrected. On an ext4 image with whole-second times, 15 of 15 replaced catalogs were stale before the fix, and 0 of 15 after it.

## Info

### IN-03: A modification time in the future turns the cache off until that time

**File:** `extensions/pi-claude-marketplace/shared/file-identity.ts:38-45`

**Issue:** The rule takes the newer of the modification time and the change time. Any tool can set the modification time, and tools often set whole seconds. When the catalog, the root, or the clones folder has one in the future, the rule holds back every save until two seconds after it. On tmpfs, `utimes` to 2030-01-01 on each of the three left no cache file after two lists. For the clones folder, this affects every marketplace in the scope. The rows stay right, and the commands are only slower.

**Fix:** Use the change time alone, because no tool can set it and a content change always moves it:

```ts
return ctimeNs % SECOND_NS === 0n && ageNs < LONGEST_CLOCK_STEP_NS; // age of ctimeNs
```

With this, the three cases above fill the cache, and the WR-01 run on the ext4 image still gives 0 of 25. The cases in `completion-cache.test.ts` and `candidate-facts.test.ts` set the modification time because a test cannot set the change time, so they need another way to make a whole-second time. Keeping the rule and accepting this limit is also reasonable.

**Accepted:** no code change. D-PS-14 names the limit.

### IN-04: The two-second rule does not hold when the clock of the file system is behind

**File:** `extensions/pi-claude-marketplace/shared/file-identity.ts:31-37`

**Issue:** The rule compares the time of the file with the clock of the Pi process. The comment covers a file system whose clock is ahead. When it is more than two seconds behind, as a network server can be, a new change already looks old, and the run keeps its facts. I simulated this: the ext4 image, with `Date.now()` moved 5 seconds ahead in each Pi. WR-01 came back in 4 of 25 rounds.

It needs whole-second times and a wrong clock together, so it is very rare.

**Fix:** Name the limit in D-PS-14. A full fix compares with a time from the same file system, as git does with the time of its index file. I do not think that it is worth the code.

**Accepted:** no code change. D-PS-14 names the limit.

## What I ran

All runs used scratch copies under `/tmp`, a temporary home, and `PI_CODING_AGENT_DIR` (Linux 7.3.4, Node v26.15.0). The harness drives the registered command in real separate Node processes, with a mock Pi host, local git repositories in place of GitHub, and a stub in place of the catalog download.

- The reproductions in the first table, on both commits.
- The random run: 45 s on tmpfs (`8519c039`) and 40 s on the ext4 image for each commit. Three readers list without a pause, and after each step every process is compared with a build that has no cache.
- 27 faults against the new commit and 13 against the old one.
- The 11 changed or new test modules other than `update-flow.test.ts`: 820 of 821 pass. The one failure came from a variable that I had set (`CLAUDE_CODE_PLUGIN_PREFER_HTTPS`); without it, all 353 tests of that file pass.
- Direct coverage of `file-identity.ts`, `manifest-cache.ts`, and `completion-cache.ts`: 100% each.

Not run: `npm run check`, the cucumber suite, `update-flow.test.ts` (only comments changed there), and lint. A type check of the scratch copy did not finish in its time limit, so I have no result for it. macOS, Windows, FAT, and network file systems were not tested.

---

_Reviewed: 2026-12-16_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
