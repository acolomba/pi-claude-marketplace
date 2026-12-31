---
phase: 05-installed-plugin-management
fixed_at: 2026-12-27T16:46:34Z
review_path: .planning/phases/05-installed-plugin-management/05-REVIEW-3.md
iteration: 2
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report 2

**Source review:** [05-REVIEW-3.md](05-REVIEW-3.md). The base is `0553f5897`. All checks ran in the working tree of `features/tui`, not in a separate worktree.

All five findings were right, and all five are fixed. "Red" is the result of the new tests on the code of `0553f5897`, and "green" the result after the fix. The logic of each fix still needs a look by a person.

## Findings

### WR-21: Info promises that an update brings unsupported content, and the update then changes nothing

**Status:** fixed: requires human verification. **Commit:** `6a6b6ae65`

`The current installation is supported. Updating introduces unsupported content:` now stands only for a newer version, or for a plugin without a version. An offer with the installed version gets `The offered version leaves out:`, which says nothing about an update. That is true for a local folder, where the update changes nothing, and for a repository with a new commit under the old version, where it changes something.

- Red: 1 test of `info-rows.test.ts` failed, and in Pi U41-same and the new U44-path. Both showed the false sentence.
- Green: the three pass. U44-path goes on to `✓ app is already up to date.`

### WR-22: The read after a refused update can leave an older state on the page

**Status:** fixed: requires human verification. **Commit:** `0a7f181a4`

One rule covers both races: only the newest read decides what a page has.

- A refused offer leaves the pages of its plugin at once, before any read begins. So a late or failed read has no older state to write back, and that branch is gone.
- Each read of a plugin has a number. A page takes a read only if it began after the one that the page shows.
- When the user leaves the form during its read, the page behind it reads the new offer itself.

The search for a race of the same kind found two more, and the same rule fixes both. See "Further defects".

- Red: 4 tests of `plugin-browser.test.ts` and 1 of `open-pages.test.ts` failed.
- Green: both files pass. The reproductions `g1.ts` and `g2.ts` of the review show `disabled` and the offer of 3.0.0.

### IN-21: A marketplace that is gone still gives raw text for Fetch, Install, Enable and Disable

**Status:** fixed: requires human verification. **Commit:** `b51c503b4`

I fixed the code, in all four. It stayed small, in `browse.ts` alone.

| Action | What the browser says now |
| --- | --- |
| Fetch | `Fetch failed for ghp: its marketplace does not offer it now.` |
| Install | `Install failed for app: marketplace not added.` |
| Install of a plugin that needs a download | `Install failed for ghp: its marketplace does not offer it now.` |
| Enable, Disable | `Disable failed for app: not installed, marketplace in user scope.` |

The review proposed `marketplace not added` for an empty fetch. The typed fetch gives the same empty list when the marketplace is there and its catalog lost the plugin, so that reason could be false. The sentence above is true for both.

A row with `already enabled` or `already disabled` keeps its text. Two tests hold that.

- Red: 4 tests of `browse.test.ts` failed, and in Pi X16-gone, R15-gone and E38-gone.
- Green: all pass.

### IN-22: Info does repeat the omissions of a partially installed plugin that is up to date

**Status:** fixed: requires human verification. **Commit:** `6a6b6ae65`, together with WR-21, because both change `updateRows`.

When no newer version is offered, Info leaves out each line that is above, and not only all of them together. Nothing is hidden: the test checks that each omission stands on the page. The test now has the row that the real command writes, with reasons and servers and no name of a hook.

- Red: 2 tests of `info-rows.test.ts` failed, and U45-named in Pi, which showed `⊘ lsp` twice.
- Green: all pass.

The first report, [05-REVIEW-FIX.md](05-REVIEW-FIX.md), says that Info shows all lines if one differs. That is no longer so.

### IN-23: Info says that a version leaves out an option that is only not set

**Status:** fixed: requires human verification. **Commit:** `6a6b6ae65`, together with WR-21.

The note of an option stands right after the version, without a sentence. When parts are lost too, their sentence comes after it. An option without a note keeps `⊘ options not set`.

- Red: 4 tests of `info-rows.test.ts` failed, and U46-option in Pi.
- Green: all pass.

`shownOffer` did not change. It still gives the command the row whose omissions the user can read on the page. For an equal version some of them now stand in the rows about the installation alone.

## Further defects, found and fixed

All in `0a7f181a4`:

- A read that began before a refusal could end after a newer read of the same plugin and replace it. That happened when the user left the page and opened it again.
- A failed read after a refusal also removed the offer of another plugin, when the user had opened its page meanwhile.

## Further points, not changed

- An update is refused, the lists cannot be read again, and at the same moment a page of the plugin is being opened by a read that began before. Then the page can show the refused offer. The next update compares again, so nothing is lost without a question.
- When a message opens, the browser reads the lists. If the user leaves the message during that read, its end draws the page once more. It shows no wrong text.

## Decisions to revisit

| Decision | Alternative | Cost |
| --- | --- | --- |
| An equal version says `The offered version leaves out:`, also for a repository with a new commit, where an update does bring the loss | Ask the source whether its content changed | The offer has no such fact. It needs a change in `info` |
| A plugin without a version keeps the claim about updating | The neutral sentence there too | One condition in `updateRows` and U41-none |
| An empty fetch says that the marketplace does not offer the plugin now | Tell a lost marketplace from a lost plugin | One more read of the records after the fetch |
| The page loses a refused offer at once, and has none until the read ends | Keep the old one until then | The old state could stay again |
| WR-21, IN-22 and IN-23 share one commit | Three commits | All change the same function |

## New points for a person

None beyond the questions in "Prohibitions that a person must judge" of [05-CASES.md](05-CASES.md). A new row there names U44-path and U46-option for the prohibition that Info must not announce content that an update does not bring.

## Weak proofs

- The races of WR-22 have unit tests alone. No scenario can hold a read in Pi at the right moment.
- `no offer that a declined update made old stays when a later read fails too` was green before the fix. It guards the new rule and is no red proof.
- The comparison with the prototype covers only the nearest screens of the six new cases. The prototype cannot reach their ends.
- `Enable` has unit tests alone for the missing marketplace. E38-gone is the `Disable`.

## Checks

The six new scenarios and U41-same failed in Pi on the code of `0553f5897`, each at the row that its finding names, and they pass now. Their seven faults fail at the named step.

| Check | Result |
| --- | --- |
| Direct coverage of `info-rows.ts`, `open-pages.ts`, `plugin-browser.ts` and `browse.ts` | Exit code 0 for each, at the limit of 100 % |
| `npm run test:modules` | Exit code 0 |
| `tui-scenarios.mjs` | 236 of 236 |
| `tui-compare.mjs --self-test` | 38 of 38 |
| `npm run test:tui` | 2 of 2 |
| Cucumber, adapter | All 389 scenarios of the browser passed |
| Cucumber, builtin | 20 of 20 |
| The seven new or changed cases with their faults | 7 of 7 fail at the named step |
| All 377 cases at the default size and 60x20 | 750 of 750 folders, 10,927 steps |
| `--test-audit` and `--audit-cases` | 6 of 6, and adapter 389, builtin 20 |
| Features of the typed commands against `c58db3405` | No difference |

All of them ran on `ae377059e`, the last commit that changes code or tests.

`npm run check`, `check:merge`, the full comparison and the four full streams did not run here.

## New totals

| | Before | Now |
| --- | --- | --- |
| Cases | 371 | 377 |
| Folders of `--all` | 5,946 | 6,042 |
| Transitions of `--all` | 75,691 | 76,615 |
| Scenarios on the prototype | 236 | 236 |
| Proofs, adapter | 383 | 389 |
| Proofs, builtin | 20 | 20 |
| Rows of the ledger | 403 | 409 |

The folders and transitions of `--all` are counted from the case list, not from a run.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
