---
phase: 07-submodules-and-marketplace-pins
fixed_at: 2026-11-30T00:00:00Z
review_path: .planning/phases/07-submodules-and-marketplace-pins/07-REVIEW.md
part: A (source)
iteration: 1
findings_in_scope: 10
fixed: 6
skipped: 1
accepted: 2
no_change: 1
status: partial
---

# Phase 7: Code Review Fix Report, Part A (source)

**Fixed at:** 2026-11-30
**Source review:** `.planning/phases/07-submodules-and-marketplace-pins/07-REVIEW.md`, Part A
**Worktree base:** `fc4a19c`
**Iteration:** 1

**Summary:**

- Findings in scope: 10 (CR-01, WR-01 to WR-05, IN-01 to IN-05)
- Fixed: 6 (CR-01, WR-01, WR-02, WR-04, IN-02, IN-03)
- Skipped: 1 (WR-05, by the recorded APL-D1 decision; a documentation sentence was added)
- Accepted: 2 (IN-01, IN-04)
- No change: 1 code change, WR-03, by upstream parity (evidence below); IN-05 needed no change
- Extra (coordinator request): planning IDs removed from source comments

Part B items were not touched.

## Fixed Issues

### CR-01: The `-submodules` copy key fails the UF-1 containment regex

**Files modified:** `extensions/pi-claude-marketplace/domain/clone-key.ts`,
`extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts`,
`extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts`,
`test/domain/clone-key.test.ts`, `test/orchestrators/mcp/recorded-servers.test.ts`,
`features/plugin/submodules.feature`
**Commit:** `635e81b`
**Applied fix:** `domain/clone-key.ts` now holds the one key rule: `isPluginCloneKey` (mirror key, per-commit key, and the `-submodules` key) and `perCommitMirrorKey` (the mirror key of a per-commit key). The UF-1 check in `recorded-servers.ts` and the GC in `clone-gc.ts` both use it, and both private regexes are gone. A search of `extensions/` found no other clone-key regex (`features/lib/git-clones.ts` is the harness reader, widened under WR-02).
**Tests:** unit cases for both predicates; two `recorded-servers` cases (a stored-server read and a legacy re-resolve from a `-submodules` root), both shown to fail against the old regex. Scenario `Pi's built-in MCP registers the mcp server of a plugin whose repository has submodules (D-SG-36, UF-1)` (`@builtin-only`) passes with the fix and fails without it (no `plugin_urlp_tools` registered). `plugin info` under both implementations was tried first and does not discriminate, because an unreadable read keeps the stored verdict (MREC-02).

### WR-01: The mirror's submodule commit check ran inside each transport attempt

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts`,
`extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts`,
`test/orchestrators/plugin/clone-cache.test.ts`, `test/orchestrators/marketplace/clone-swap.test.ts`,
`.planning/PROJECT.md` (D-SG-36 row)
**Commit:** `cf36a68`
**Applied fix:** matched upstream rather than the plan-gate shortcut. Upstream's `hCi` retries only a failure that carries the clone-step tag (`nLo`, checked by `oUt`), which only the clone in `mCi` sets; the `D4e` refusal is a plain error, so it is thrown unchanged even after an earlier failed attempt. `mirrorCloneShape` now only clones. The new `mirrorCheck` runs the commit check once after the transport loop: in the cold clone path, and through the new optional `CloneSwapArgs.checkStaging` hook in the swap's re-clone. A failed check removes staging, keeps the live mirror, and is thrown as it is, not through `refreshFailure`. The stale comment at `clone-cache.ts:128` now says that a later fetch, checkout, or submodule commit check never retries. The marketplace clone shape is unchanged: upstream's marketplace loop repeats the whole attempt, submodule step included (`clone-shape.ts` header, research A7).
**Tests:** for a cold clone and for a re-clone over an HTTPS-then-SSH plan whose SSH clone would fail with `ssh-auth`, one clone runs and the error is the refusal itself, classified `unreadable`. Both fail against the old code. Two `clone-swap` cases cover the hook: one check before the swap, and a refusal after an unanswered freshness check, thrown as the refusal.
**No scenario:** stock git cannot produce a commit-check refusal, and the retry needs a GitHub `owner/repo` source with a real ssh probe, which no scenario may run. Part B's review reached the same conclusion for the refusals.

### WR-02: The marketplace tag copy kept the plain per-commit key

**Files modified:** `extensions/pi-claude-marketplace/domain/clone-key.ts`,
`extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts`,
`features/lib/git-clones.ts`, `features/step_definitions/plugin/git-source.steps.ts`,
`features/plugin/install-dependencies.feature`, `test/domain/clone-key.test.ts`,
`test/orchestrators/plugin/clone-cache.test.ts`, `.planning/PROJECT.md` (D-SG-39 row)
**Commits:** `1948344`, `8ce1982`
**Applied fix:** the release-tag copy of a `github` or `url` marketplace takes `marketplaceTagCopyKey` (`<url12>-<sha12>-marketplace`). It cannot collide with a pinned plugin copy (plain key), with a filled plugin copy (`-submodules`, which holds every submodule where the tag copy holds only the selected ones), or with a tag copy that an earlier version made with no submodules. A directory marketplace's copy keeps the plain key, because its tree is the plain checkout. `isPluginCloneKey`, `perCommitMirrorKey`, and the harness `PINNED_KEY` accept the suffix.
**Tests:** a unit case that seeds a plain copy at the tag's plain key and shows the git marketplace's copy is made under the new key, fetched and checked out, with the plain copy untouched. Scenario `Installing a path-source dependency from a release tag ignores the copy of that tag an earlier version made without its submodule (TAGS-01, D-SG-39)` uses a new earlier-version writer (`writeEarlierVersionTagCopy`, which imports nothing from the product). It passes with the fix and fails without it. `8ce1982` updates the two existing tag scenarios whose staged skill files show the copy's path.

### WR-04: A submodule host's auth failure or HTTP status was blamed on the parent's host

**Files modified:** `extensions/pi-claude-marketplace/platform/git.ts`,
`extensions/pi-claude-marketplace/platform/git-failure-kind.ts`,
`extensions/pi-claude-marketplace/shared/errors.ts`,
`extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts`,
`features/plugin/submodules.feature`, `test/platform/git.test.ts`,
`test/platform/git-failure-kind.test.ts`, `test/shared/errors.test.ts`,
`test/shared/git-failure-classifiers.test.ts`, `.planning/PROJECT.md` (D-SG-36 row)
**Commit:** `4d5e27a`
**Applied fix:** `failedRemoteUrl` in `git-failure-kind.ts`, the SG-PRC-05 stderr reader, reads the URL from git's own first failure line (`Authentication failed for`, `could not read Username/Password for`, `repository ... not found`, `unable to access`), and it ignores `remote:` lines (WR-01). For a request that fetches submodules (a recursive clone or a network fill), `runRemote` replaces the failure's remote with that URL, marked `GitRemote.submodule`, when it names another repository than the request's. A URL with no path names only its host. Then:
- the remedy names the submodule's host;
- `framedUrl` gives no `{status} on {url}` frame;
- the bundle maps a refusal to `StoredCredentialRejectedError` only when its own host refused, which includes a submodule on the bundle's host.

A failure on the request's own repository keeps today's remote and frame. A request that fetches no submodules is unchanged.
**Tests:** `git.test.ts` cases for a submodule on another host (raw failure with the submodule's remote), the parent's own refusal (stored credential), a same-host submodule (stored credential for that host), a plain clone (unchanged), failure lines that name no URL or only the request's host, an scp address, a kept cause, and a non-git error. Also cases for `failedRemoteUrl`, the frame, and the `submodule` flag on `GitCommandError`. Scenario `Fetching a plugin whose submodule repository is missing names no status of the plugin's own repository`: without the fix, its row starts with `404 on https://{git host}/acme/urlp.git`. No scenario covers the credential case, because it needs a second loopback host with its own credential check; it shares the remote replacement that the scenario covers.

### IN-02: Stale lane comment

**Files modified:** `extensions/pi-claude-marketplace/platform/git-process.ts`
**Commit:** `74a60b8`
**Applied fix:** the false sentence is replaced with the local lane's callers in `platform/git.ts`: clone reads such as `rev-parse`, `ls-files`, `grep --cached`, the `.gitmodules` read, and the local submodule fill.

### IN-03: `detachHead` read any exit code as "git refused the id"

**Files modified:** `extensions/pi-claude-marketplace/platform/git.ts`, `test/platform/git.test.ts`
**Commit:** `87c9f2f`
**Applied fix:** only a `failed` failure (git's 128 refusal) is `head-refused`. `git-missing`, `git-too-old`, and every other kind propagate with their own remedy. The existing real-git case for an annotated tag id still reads `head-refused`.
**Tests:** two cases (exit 127 `git-missing`, exit 129 `git-too-old`) that now propagate unchanged.
**No scenario:** the update runs after a clone, a fetch, and a ref read in the same clone, so a missing or too-old git fails before it in any reachable setup.

### Coordinator request: planning IDs in source comments

**Files modified:** `extensions/pi-claude-marketplace/platform/git-process.ts`,
`extensions/pi-claude-marketplace/platform/git.ts`, `extensions/pi-claude-marketplace/domain/git-url.ts`,
`extensions/pi-claude-marketplace/domain/github-plugin-transport.ts`
**Commit:** `bef2699`
**Applied fix:** `(E-P7-17)` became `(D-SG-39)`. `(E-P7-05, E-P7-06)` was dropped, because the sentence and the surrounding D-SG-38 anchor already carry the reason. `Pitfall 4`, `Pitfall 11`, and the two `Pitfall 8` tokens were dropped or reworded. `grep -rn "E-P7-\|Pitfall [0-9]" extensions` now finds nothing.

## Skipped Issues

### WR-05: Checkouts and copies made before this phase never get their submodules

**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts:404-414`; `orchestrators/plugin/clone-cache.ts:538-547`
**Reason:** skipped by the recorded decision. The phase recorded "no repair-path discard (APL-D1)": a load changes nothing, and upstream's repair path has no Pi call site. Making the D-SG-10 freshness check report `STALE` for such a checkout would be that repair, so it was not added.
**Documentation:** the D-SG-36 row of `.planning/PROJECT.md` did not say this. Commit `f23fb0f` adds one sentence: a marketplace checkout, or an installed plugin's per-commit copy, that an earlier version made keeps no submodules until its commit changes, because `update` reads it as current; `marketplace remove` then `add`, or `reinstall`, makes a new one sooner.
**Original issue:** `checkFreshness` calls a checkout `CURRENT` while its commit is unchanged, so a pre-phase marketplace checkout or plain plugin copy keeps empty submodule directories.

## No Change

### WR-03: A constraint-selected tag of an unpinned github or url source takes the SHA-pin arm

**Decision:** no code change, by upstream parity. The evidence was read with grep only from the `cc-strings.txt` scratchpad dump; `/opt/claude-code` was never run.

- **Install.** `materializeOne` lists the dependency's tags with `G9o` (over `Wpt`, `ls-remote --tags`) and passes the chosen tag to `adr` as its sixth argument (`_f?_f.tag:ts`). In `adr`, that tag turns a `github`, `url`, or `git-subdir` source into `{...Bt,ref:it.ref,sha:it.sha}`.
- **Update.** `updatePluginOp` takes the tag from `G9o`. For the same three kinds it builds `{...F,ref:$e.ref,sha:$e.sha}`.
- **Clone.** With a `sha`, `mCi` clones `--no-checkout` with no `--branch`, fetches the sha, runs `checkout <sha>`, verifies the pin, and runs the `D4e` check. It runs no `submodule update`, so the submodule directories stay empty. This is the SHA path that analysis A2 records.

So upstream also gives a constraint-selected tag no submodules, and Pi's `{ ...gitSource, sha: <tag oid> }` pin arm matches it. As the coordinator directed, `filledCommitCopy` was left unchanged too.
**Open for the maintainer:** the review's second point still holds. `filledCommitCopy` does not check `isPinnedSource`, so a pinned source can get a `-submodules` copy that an earlier unpinned install made. Upstream's pinned path never fills submodules, so that is a separate A2 parity gap, not part of WR-03's question.

### IN-05: The AGENTS.md NFR-5 text does not name D-SG-36, D-SG-39, or D-SG-40

**Decision:** no change. The orchestrator checked that the AGENTS.md NFR-5 heading already ends with "by D-SG-36, D-SG-39, and D-SG-40", and the body names the submodule fetches.

## Accepted Issues

### IN-01: A `file://` submodule URL is shown unredacted in git's output

**Decision:** accepted, as the review's known item 2 settled. The URL is the plugin author's `.gitmodules` text, not a path Pi composed. Userinfo is still redacted, and the submodule path in the same line is redacted. The only case that shows a user's path is a relative submodule URL under a `file://` plugin source that the user chose. A D-SG-35 follow-up could reduce such a URL to its basename in git's stderr.

### IN-04: The hardening depends on the user's git version

**Decision:** accepted as informational. D-SG-38 records "no version floor". The checks after a fill (`o9e` walk, `assertPathInside`) refuse to use a clone, as upstream does. Naming the minimum git versions in the README note is a documentation follow-up outside this source fix.

## Verification

All checks ran in this isolated worktree (`agent-a9038569e538f3248`), not in the main checkout. That checkout's `node_modules/.cache/optional-peers` was copied in for cucumber.

- Each commit's pre-commit hook passed (`npm run check:commit`: `check:static`, `test:unpaired`, and direct coverage of the staged pairs). One WR-04 attempt failed on `sonarjs/super-linear-regex` and was fixed before its commit.
- Direct coverage was run by hand, at 100%, for `clone-swap.ts`, `clone-cache.ts`, `platform/git.ts`, `git-failure-kind.ts`, `git-failure-classifiers.ts`, and `shared/errors.ts`.
- Owner tests passed for `clone-key`, `recorded-servers`, `clone-gc`, `clone-cache`, `clone-swap`, `fetch`, `git`, `git-failure-kind`, `errors`, `git-failure-classifiers`, `submodule-step`, and marketplace `add`.
- Cucumber, adapter profile: `features/plugin/install-dependencies.feature`, `submodules.feature`, `fetch.feature`, `git-source-update.feature`, `update.feature`, `git-source.feature`, and `features/marketplace/submodules.feature` and `commit-pins.feature` pass, after `8ce1982`. The full adapter run over `features/marketplace`, `features/plugin`, and `features/mcp-server` passed: 1832 scenarios, 22676 steps. The builtin profile over `features/plugin/submodules.feature` and `install-dependencies.feature` passed, the CR-01 scenario included.
- Each new scenario was also run against the code without its fix and failed there.

---

_Fixed: 2026-11-30_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
