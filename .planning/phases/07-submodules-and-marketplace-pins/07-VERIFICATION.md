---
phase: 07-submodules-and-marketplace-pins
verified: 2026-11-30T12:00:00Z
status: passed
score: 7/7 must-haves verified
covered_files:
  - .planning/phases/07-submodules-and-marketplace-pins/07-01-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-01-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-02-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-02-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-03-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-03-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-04-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-04-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-05-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-05-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-06-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-06-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-07-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-07-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-08-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-08-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-09-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-09-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-10-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-10-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-11-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-11-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-12-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-12-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-13-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-13-SUMMARY.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-14-PLAN.md
  - .planning/phases/07-submodules-and-marketplace-pins/07-14-SUMMARY.md
  - extensions/pi-claude-marketplace/domain/clone-key.ts
  - extensions/pi-claude-marketplace/domain/commit-pin.ts
  - extensions/pi-claude-marketplace/domain/git-url.ts
  - extensions/pi-claude-marketplace/domain/github-plugin-transport.ts
  - extensions/pi-claude-marketplace/domain/name.ts
  - extensions/pi-claude-marketplace/domain/submodule-selection.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-shape.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/submodule-step.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/submodule-check.ts
  - extensions/pi-claude-marketplace/platform/git-failure-kind.ts
  - extensions/pi-claude-marketplace/platform/git-process.ts
  - extensions/pi-claude-marketplace/platform/git.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts
  - extensions/pi-claude-marketplace/shared/github-base-url.ts
  - features/marketplace/commit-pins.feature
  - features/marketplace/submodules.feature
  - features/plugin/install-dependencies.feature
  - features/plugin/submodules.feature
covered_digest: "v4:sha256:354513c3be616224f722f3060c9221633a9309074cf22d57c15fbe869c476b1a"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "On a machine with network access, add a real github.com marketplace pinned to a full commit id (`owner/repo#<40-hex sha>`), then run `marketplace update` and `apply` with a changed id."
    expected: "The add clones with --no-checkout --filter=blob:none, fetches branches and tags into refs/marketplace-pin/, checks the commit out, and lists only the plugins of that commit; an unchanged id reports up-to-date with no request; a changed id re-clones at the new commit."
    why_human: "Scenarios run only against a loopback git host with uploadpack.allowFilter on; GitHub's own partial-clone server and lazy fetch during read-tree cannot be reached from the test suite."
  - test: "Install a real GitHub plugin whose repository has submodules (on github.com, and one whose submodules sit on another host), over SSH with a configured key and over HTTPS."
    expected: "The mirror clones recursively and shallowly, the per-commit copy fills its submodules from the mirror with no extra network, and a submodule host's auth failure names that host, not github.com."
    why_human: "No scenario may run a real ssh or reach a real remote; the ssh probe, SSH-then-HTTPS retry, and per-host credential helpers only exist on a real machine."
  - test: "Repeat a submodule plugin install and a submodule marketplace add on Windows (Git for Windows)."
    expected: "Clones succeed with core.longpaths=true, the submodule commit check passes, the Windows transport order applies, and a drive-letter submodule path is refused as a local path."
    why_human: "CI and the scenario harness run on Linux only."
  - test: "Run the refused-URL cases (file://, local path, ext::) with a git built against OpenSSL or Secure Transport instead of GnuTLS, and with git 2.38.1 or later from another distribution."
    expected: "Each refusal reads {unsupported source} and no command runs; the cut git output still ends with the same final fatal lines."
    why_human: "The scenario cells pin stock Ubuntu git 2.43 (GnuTLS) wording; another build's stderr can differ and the refusal of file:// depends on the git version."
---

# Phase 7: Submodules and Marketplace Pins Verification Report

**Phase Goal:** A plugin whose repository uses submodules installs with them, a marketplace fetches only the submodules that hold plugin files, a SHA-pinned marketplace clones and updates through upstream's SHA path, and no submodule URL opens a way to run code or to write outside the clone.
**Verified:** 2026-11-30T12:00:00Z
**Status:** human_needed
**Re-verification:** No (initial verification)

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | (SC1, SG-SUB-01) A git-source plugin whose repository has submodules installs with them, shallowly; `--no-recurse-submodules` is kept where upstream keeps it (commit pin, `git-subdir`, `directoryPin`) | ✓ VERIFIED | `platform/git.ts` `shallowCloneOptions` emits `--recurse-submodules --shallow-submodules` only with `recurseSubmodules`, else `--no-recurse-submodules`; `clone-cache.ts` `mirrorCloneShape`, `sourceWantsSubmodules` (false for `git-subdir`), `fillCopySubmodules` (local lane first, network only on `protocol-refused`), `materializeSubmoduleCopy` (`-submodules` key). Pinned sources take the pin ladder (`--no-recurse-submodules`, no fill), which also covers D-SG-37. Scenarios in `features/plugin/submodules.feature` lines 7, 74, 116, 145, 177, 209, 245, 299 pass (re-run here). |
| 2 | (SC1, SG-SUB-01) A submodule whose URL uses a refused protocol, or a local path outside the clone root, is refused; nothing from it runs or stays written | ✓ VERIFIED | `git-process.ts` `configPairs` bans ext/fd/git/ftp/ftps, `userProtocolBans` turns `GIT_ALLOW_PROTOCOL` into bans and removes it, `GIT_LFS_SKIP_SMUDGE=1`, ceiling dirs. `submodule-check.ts` refuses blocked/untracked/mismatched submodules and runs `assertPathInside` per submodule (NFR-10). Scenarios lines 345, 372, 402, 433, 461, 586, 618 pass: each reads `{unsupported source}`, "the command of the submodule url has not run", and "the project scope holds no git clones". |
| 3 | (SC2, SG-SUB-02) Adding or updating a marketplace fetches only the submodules that hold plugin files | ✓ VERIFIED | `clone-shape.ts` clones plain (`--no-recurse-submodules`) then always runs `runMarketplaceSubmoduleStep`; `submodule-step.ts` intersects `.gitmodules` with index gitlinks, asks `domain/submodule-selection.ts`, runs one `submodule update --init --recursive --depth 1` for the selection, then the commit check. Swap reuses the same shape (`clone-swap.ts:160`). All 9 scenarios of `features/marketplace/submodules.feature` pass; the first pins that only `alpha.git` is fetched, never `big.git`. |
| 4 | (SC3, SG-PIN-01) A marketplace source pinned to a SHA ref adds and updates through upstream's SHA path and ends at the pinned commit | ✓ VERIFIED | `clone-shape.ts` `clonePinned` → `clone --no-checkout --no-recurse-submodules --origin origin [--filter=blob:none]`, then `git.ts` `checkoutPinnedCommit`: fetch into `refs/marketplace-pin/*`, `for-each-ref --contains`, `update-ref --no-deref HEAD`, `rev-parse` confirm, `read-tree -u --reset HEAD` with lazy fetch. `clone-swap.ts` `checkFreshness` compares a full SHA with HEAD and asks no remote. `features/marketplace/commit-pins.feature` (8 scenarios) passes: the add lists only `demo` (the pinned commit, not the later `later`), the update sends no request, apply moves to another commit. |
| 5 | The submodule commit check (upstream `o9e`) refuses a filled clone whose submodule is off its recorded commit, a link, a file, or untracked, and runs once after the transport loop | ✓ VERIFIED | `orchestrators/submodule-check.ts`; called from `fillCopySubmodules`, `mirrorCheck` (after the transport loop, per WR-01 fix), and `runMarketplaceSubmoduleStep`. Unit tests in `test/orchestrators/submodule-check.test.ts` (incl. NFR-10 link-after-walk), `submodule-step.test.ts` (mismatch and unreadable refusals) pass. No scenario: stock git cannot produce the state (known item, accepted). |
| 6 | SHA-path refusals: a commit no branch or tag holds, a value git does not read as a commit, and a reserved name pinned to a commit | ✓ VERIFIED | `MarketplaceCommitRefusedError` (`not-contained`, `not-a-commit`), `detachHead` maps only git's 128 refusal (IN-03 fix), `domain/name.ts` `reservedShaRefRefusal` used by add and update. Scenarios `commit-pins.feature` lines 77 and 235 pass. |
| 7 | The D-SG-09 tag copy of a marketplace gets the same submodule step, keyed so it never collides with plugin copies or pre-phase copies | ✓ VERIFIED | `clone-cache.ts` `checkOutMarketplaceTagCopy` runs the step; `domain/clone-key.ts` `marketplaceTagCopyKey` (`-marketplace`), `isPluginCloneKey` shared by `recorded-servers.ts` (CR-01 fix) and `clone-gc.ts`. The four TAGS-01 D-SG-39/40 scenarios of `install-dependencies.feature` pass; the builtin-profile UF-1 scenario passes. |

**Score:** 7/7 truths verified (0 present, behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `domain/commit-pin.ts` | commit-id ref and blob-filter rules | ✓ VERIFIED | Used by `clone-shape.ts` and `add.ts` |
| `domain/submodule-selection.ts` | upstream selective rule | ✓ VERIFIED | 513 lines; used by `submodule-step.ts` |
| `orchestrators/marketplace/clone-shape.ts` | one marketplace clone shape | ✓ VERIFIED | Used by `add.ts:1030` and `clone-swap.ts:160` |
| `orchestrators/marketplace/submodule-step.ts` | selective fill plus check | ✓ VERIFIED | Called by `clone-shape.ts` and the tag copy |
| `orchestrators/submodule-check.ts` | `o9e` walk and containment | ✓ VERIFIED | Three call sites |
| `platform/git.ts` / `git-process.ts` | flags, new subcommand rules, hardening | ✓ VERIFIED | Operand rules for `submodule`, `ls-files`, `grep`, `read-tree`, `update-ref`, `for-each-ref` |
| `orchestrators/plugin/clone-cache.ts` | recursive mirror, filled copy | ✓ VERIFIED | Reached by install, update, reinstall, fetch, info |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| `add.ts` / `clone-swap.ts` | `clone-shape.ts` | `cloneMarketplaceCheckout` | WIRED |
| `clone-shape.ts` | `submodule-step.ts` | `runMarketplaceSubmoduleStep` after either shape | WIRED |
| `submodule-step.ts`, `clone-cache.ts` | `submodule-check.ts` | `checkSubmoduleCommits` | WIRED |
| `clone-cache.ts` `materializeUnpinnedSource` | `materializePluginCommitCopy({submodules})` | `sourceWantsSubmodules` | WIRED |
| `recorded-servers.ts`, `clone-gc.ts` | `domain/clone-key.ts` | `isPluginCloneKey`, `perCommitMirrorKey` | WIRED |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Plugin submodules, marketplace selection, commit pins | `node scripts/cucumber.mjs --profile adapter features/marketplace/commit-pins.feature features/marketplace/submodules.feature features/plugin/submodules.feature` | 35 scenarios, 547 steps passed | ✓ PASS |
| Tag copy with submodules / commit pin | `... --profile adapter features/plugin/install-dependencies.feature --name 'D-SG-(39\|40)'` | 4 scenarios passed | ✓ PASS |
| Built-in MCP with a `-submodules` copy (CR-01) | `... --profile builtin features/plugin/submodules.feature` | 1 scenario passed | ✓ PASS |
| Unit owners | `node --test` over submodule-check, submodule-step, clone-shape, commit-pin, submodule-selection, clone-key, recorded-servers | all passed | ✓ PASS |

Orchestrator gate evidence on the merged tree (not re-run): `check:static`, `test:unpaired`, `test:integration`, `test:coverage:direct:all`, builtin profile 262/262; adapter profile only the 5 known fd-missing failures in `features/hook/tool-use.feature` plus two cells that `2a4a635` corrected.

### Probe Execution

Not applicable: the phase declares no probe scripts.

### Requirements Coverage

| Requirement | Source Plan | Status | Evidence |
| --- | --- | --- | --- |
| SG-SUB-01 | 07-03, 05, 06, 07, 09, 13, 14 | ✓ SATISFIED | Truths 1, 2, 5 |
| SG-SUB-02 | 07-03, 08, 10, 11, 12, 13, 14 | ✓ SATISFIED | Truths 3, 7 |
| SG-PIN-01 | 07-01, 02, 04, 12, 13, 14 | ✓ SATISFIED | Truths 4, 6 |

No orphaned requirement: REQUIREMENTS.md maps only these three IDs to Phase 7.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (5/5, `check.decision-coverage-verify`).

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| (phase diff 48d776f..HEAD) | | no TBD/FIXME/XXX/TODO added | ℹ️ Info | None |
| `orchestrators/plugin/install-flow-ledger.ts` | 333 | `filledCommitCopy` does not check `isPinnedSource`, so a pinned source can reuse a `-submodules` copy an earlier unpinned install made | ⚠️ Warning | Known item. The plugin then has more files than upstream's pinned path gives; nothing runs or escapes the clone. A parity gap left open for the maintainer (07-REVIEW-FIX-A). |
| `orchestrators/marketplace/clone-swap.ts` | 407 | Checkouts and copies made before this phase keep no submodules until their commit changes | ℹ️ Info | Known item, recorded APL-D1 decision, documented in the D-SG-36 row of PROJECT.md and the CHANGELOG. |
| `platform/git-process.ts` stderr | | `file://` submodule URL shown unredacted | ℹ️ Info | Accepted (07-REVIEW IN-01): author text, no credential. |

### Test Quality Audit

| Test File | Linked Req | Skipped | Circular | Assertion Level | Verdict |
| --- | --- | --- | --- | --- | --- |
| `test/orchestrators/submodule-check.test.ts` | SG-SUB-01 | 0 | No | Value (typed error fields, real git fixtures) | OK |
| `test/orchestrators/marketplace/submodule-step.test.ts` | SG-SUB-02 | 0 | No | Value + behavioral | OK |
| `test/domain/submodule-selection.test.ts` | SG-SUB-02 | 0 | No | Value | OK |
| `test/domain/commit-pin.test.ts` | SG-PIN-01 | 0 | No | Value (platform case fixed, Part B CR-01) | OK |
| cucumber features (4 files) | all three | 0 | No | Behavioral (request tables, result rows, files) | OK |

Disabled tests on requirements: 0. Circular patterns: 0. Insufficient assertions: 0.

### Human Verification Required

### 1. Real GitHub SHA-pinned marketplace

**Test:** Add a github.com marketplace pinned to a full commit id, update it, then apply a changed id.
**Expected:** Checkout at the pinned commit; unchanged id is up-to-date with no request; changed id re-clones.
**Why human:** Only a loopback host with `uploadpack.allowFilter` is exercised; GitHub's partial-clone server and lazy fetch are unreachable from tests.

### 2. Real GitHub plugin with submodules over SSH and HTTPS

**Test:** Install a plugin with same-host and other-host submodules, with an SSH key and over HTTPS.
**Expected:** Recursive shallow mirror, offline fill of the copy, and an auth failure that names the submodule's host.
**Why human:** No scenario may run real ssh or reach a real remote.

### 3. Windows

**Test:** Repeat a submodule plugin install and a submodule marketplace add with Git for Windows.
**Expected:** Long paths work, the commit check passes, drive-letter submodule paths are refused.
**Why human:** The suite runs on Linux only.

### 4. Non-GnuTLS or other-distribution git

**Test:** Run the refused-URL cases with a git built against OpenSSL or Secure Transport.
**Expected:** Same `{unsupported source}` refusal; nothing runs.
**Why human:** The scenario cells pin stock Ubuntu git 2.43 wording.

### Human Validation (2026-11-30)

As in Phases 4 to 6, the four environment checks above are left for the pull request: a real github.com SHA-pinned marketplace, a real GitHub plugin with submodules over SSH and HTTPS, Windows, and a git built without GnuTLS or from another distribution. The maintainer chose this for checks that need a real host or another platform (see "Human Validation" in `.planning/phases/05-credential-surface/05-VERIFICATION.md`). They do not block the phase. The items stay in `human_verification` so the pull request carries them, and the status is `passed`.

### Gaps Summary

No gaps. All three roadmap success criteria hold in the code and in passing cucumber scenarios: plugin submodules are fetched shallowly with the upstream exceptions, refused submodule URLs (file, local path, ext, with or without `GIT_ALLOW_PROTOCOL`) fail as `{unsupported source}` with no command run and no clone left behind, marketplace clones fetch only the selected submodules, and a SHA-pinned marketplace follows the commit-pin path and stays at its commit on update. The review's critical finding (CR-01, the `-submodules` key failing UF-1) and WR-01, WR-02, WR-04 are fixed with tests. The remaining open items are the known, recorded ones above. Status is `human_needed` only for checks that need a real host, a real ssh, Windows, or another git build.

---

_Verified: 2026-11-30T12:00:00Z_
_Verifier: Claude (gsd-verifier)_
