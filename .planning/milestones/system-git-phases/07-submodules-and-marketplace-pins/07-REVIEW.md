---
phase: 07-submodules-and-marketplace-pins
reviewed: 2026-11-30T00:00:00Z
diff: 48d776f..b5c1e81
parts: [A source (21 files, deep), B tests, harness and features (50 files, standard)]
findings: {critical: 2, warning: 11, info: 11}
status: issues_found
---

# Phase 7 Code Review

Two reviewers split the diff. IDs below carry their part letter (A or B). Overlap: A WR-01 settles known item 1 (fix now), A IN-01 settles known item 2 (accept). A IN-05 is wrong: the AGENTS.md NFR-5 heading already ends with "by D-SG-36, D-SG-39, and D-SG-40" (checked by the orchestrator), so no fix is needed.

# Part A: source


# Phase 7: Code Review Report

**Reviewed:** 2026-11-30
**Depth:** deep
**Files Reviewed:** 21
**Status:** issues_found

## Summary

I reviewed the 21 production files in `git diff 48d776f..HEAD -- extensions`. I traced the callers into `recorded-servers.ts`, `builtin-registration-step.ts`, `install-clone-probe.ts`, `install-outcome.ts`, `update-preflight.ts`, `github-transport.ts`, and `domain/github-plugin-transport.ts`. I checked upstream behavior against `cc-strings.txt` (`mCi`, `hCi`, `oUt`, `D4e`, `kCi`).

**Security.** I found no way for a submodule URL, `.gitmodules`, a gitlink, a tracked symlink, a manifest path, or a commit-id ref to run code or escape the operand rules on a supported git:
- Every new subcommand has a rule. `submodule` puts its paths after `--` and sets literal pathspecs. `grep` puts each pattern after its own `-e` and adds `:(literal,icase)` to every path. `ls-files` takes no operand. `config --blob=HEAD:.gitmodules --no-includes` reads the committed blob only. `update-ref` and `for-each-ref` take a SHA that passed a regex first. `fetch` passes `--upload-pack=git-upload-pack`.
- The selected submodule operands come from git's own `.gitmodules`-and-index intersection, never from manifest text.
- The link and manifest reads use `lstat`, `readlink`, `assertPathInside`, and `O_NOFOLLOW`, and they are bounded.
- The protocol bans are correct. Removing `GIT_ALLOW_PROTOCOL` and adding `-c protocol.<x>.allow=never` keeps ext, fd, git, ftp, and ftps banned. git's `protocol.file.allow=user` default, with git-submodule's `GIT_PROTOCOL_FROM_USER=0`, refuses `file://` submodules.
- Credentials in submodule URLs are redacted in git's output (verified by running `redactShownText` on sample git stderr).
- Staging cleanup covers every failure path I traced: copy checkout, pin-ladder clone, fill, check, mirror cold clone, swap re-clone, and tag copy.

**Correctness.** One blocker. The new `-submodules` copy key is not recognized by the UF-1 containment check in `recorded-servers.ts`. So every plugin installed from a filled copy has its MCP servers read as `uncontained`: they are never registered with Pi's built-in MCP, and its MCP verdicts read as unreadable.

**Known item verdicts.**
1. **07-07 (commit check inside each transport attempt): fix now (WR-01).** Upstream does not do this. In `hCi`, upstream retries only when `oUt(H)`, which means the error carries the `nLo` clone-step tag. `D4e` throws a plain error, so upstream never retries a refused submodule check. Pi's own `runCloneStep` header says only the clone step retries. HTTPS goes first only when the ssh probe found no configured key. So the SSH retry almost always fails with `ssh-auth`. The both-failed error then classifies by that last attempt and reads `{authentication required}`, not the refusal. The 07-07 summary says the last attempt is "the same refusal", which holds only when SSH works.
2. **07-09 (`file://` submodule URL unredacted in the cause chain): accept, recorded as IN-01.** The URL is the plugin author's text from `.gitmodules`, not a path Pi composed. It carries no credential (userinfo is still redacted), and the submodule path in the same line is redacted. One narrow case shows the user's own path: a relative submodule URL resolved against a user-chosen `file://` plugin source. The user wrote that source themselves.

There are no necessity findings. The `assertPathInside` after the `lstat` walk in `submodule-check.ts` is the recorded NFR-10 second layer, which the rubric excludes as defense in depth.

## Critical Issues

### CR-01: The `-submodules` copy key fails the UF-1 containment regex, so a filled plugin's MCP servers are dropped

**File:** `extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts:226` (caused by `domain/clone-key.ts:58` and `orchestrators/plugin/clone-cache.ts:544`)

**Issue:** `CLONE_KEY = /^[0-9a-f]{12}(?:-[0-9a-f]{12})?$/` accepts only `pluginCloneKey` and `pluginMirrorKey` outputs. A github or url plugin whose tree has `.gitmodules` is now promoted to `plugin-clones/<url12>-<sha12>-submodules/` (`materializeSubmoduleCopy`), and its record's `resolvedSource` points there.
- `owningRoot` (`:270-272`) then throws `plugin root is not inside a plugin clone`, so `isPluginRootContained` answers false.
- `readRecordedServers` (`:127`) throws `refusal(source, "uncontained")` for every record, including new ones that carry `mcpServerConfigs`, and `readLegacyServers` (`:353`) does the same.
- So `recordedMcpServers` answers `unreadable`:
  - `builtin-registration-step.ts:234` skips the record, and its servers are never registered with Pi's built-in MCP.
  - `mcp-verdict-read.ts` gives an unreadable verdict in list, info, install, update, and convergence.
  - `recordedMcpServerNames` returns `[]`, so the hooks `mcp_server` table loses the plugin.

`node -e` confirms the regex rejects `0123456789ab-0123456789ab-submodules`. No test under `test/orchestrators/mcp/` or `features/` installs an MCP plugin that has submodules. `clone-gc.ts:35` was widened for the new key, but this second key-shape check was not.

**Fix:** Keep one key predicate in `domain/clone-key.ts` and use it in both places:

```ts
// domain/clone-key.ts
const PLUGIN_CLONE_KEY_RE = /^([0-9a-f]{12})(?:-[0-9a-f]{12}(?:-submodules)?)?$/;
export function isPluginCloneKey(key: string): boolean {
  return PLUGIN_CLONE_KEY_RE.test(key);
}
// recorded-servers.ts:270
if (!isPluginCloneKey(cloneKey)) { throw ... }
```

Add a unit case in `test/orchestrators/mcp/recorded-servers.test.ts` with a `-submodules` root. Add a cucumber scenario (AGENTS.md "Behavioral tests"): an MCP plugin that has a submodule installs, and its server registers or shows in `info`.

## Warnings

### WR-01: The plugin mirror's submodule commit check runs inside each transport attempt, so a refusal is re-cloned over SSH and reported as an auth failure (known item 1: fix now)

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts:169-182`, `:936`; `domain/github-plugin-transport.ts:219-220`; `orchestrators/github-transport.ts:218-251`

**Issue:** `mirrorCloneShape` runs `checkSubmoduleCommits` inside the closure that `runCloneStep` and the swap's re-clone pass to `cloneOverGitHubTransports`. The plan's `after` returns the SSH attempt for any HTTPS failure that does not stop the clone. The Windows plan does the same after HTTPS. So a deterministic `SubmoduleCommitMismatchError` or `SubmoduleCheckError` causes a second full recursive clone, from the network, of the same commit.
- HTTPS goes first only when `httpsMayGoFirst` finds the probe `not-configured`, so the SSH retry almost always fails with `ssh-auth`.
- `bothFailedError` on the plugin surface always wraps both attempts in a `GitHubTransportsFailedError`. `classifyGitFailure` classifies it by its last attempt.
- So the row reads `{authentication required}` with an SSH remedy, instead of `{source missing}` or `{unreadable}` with the D-SG-33 text.

Upstream does not do this. `hCi` retries only `if (oUt(H))`, where `oUt = e instanceof Error && nLo in e`, and only the clone-step failure in `mCi` carries `nLo`. The `D4e` refusal (`new C(..., "plugin submodule check refused the clone")`) is never retried. This also breaks the module's own invariant at `clone-cache.ts:128`: "Only the clone step runs here: a later fetch or checkout never retries (upstream `N1t`)."

**Fix:** Port upstream's gate. Do not retry a clone this extension refused to use. The smallest change is to treat it like `stopsTheClone` in both plugin plans:

```ts
// domain/github-plugin-transport.ts (ownerRepoPlan and windowsPlan)
after: (failure, failed) =>
  Promise.resolve(
    failed.transport === "https" && !stopsTheClone(failure) && !(failure instanceof RepositoryRefusedError)
      ? ssh
      : undefined,
  ),
```

With that change, `runAfter` throws the first failure unchanged. An alternative is to move the check out of the attempt: after `runCloneStep` for the cold clone, and in a new `CloneSwapArgs.verifyStaging` hook that runs once after `cloneOverGitHubTransports` in `clone-swap.ts:485`. Then update the OQ-8 tests in 07-07 so the SSH retry fails with `ssh-auth` and the expected reason stays the refusal.

### WR-02: The marketplace tag copy now holds submodules but keeps the plain per-commit key, so it collides with pinned-plugin copies and with copies made before this phase

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts:1459-1463`, `:1153`

**Issue:** `materializeMarketplaceTagClone` keys its copy `pluginCloneKey(marketplaceUrl, tagOid)` and reuses any directory present under that key. Before this phase, that tree was the same as every other plain copy of the commit. Now `checkOutMarketplaceTagCopy` runs `runMarketplaceSubmoduleStep` and fills the selected submodules. That breaks the rule the phase itself recorded for plugin copies ("a submodule copy and a pinned or git-subdir copy of the same commit never collide"):
- **Same repository, same commit.** A plugin pinned with `sha` whose canonical URL is the marketplace's own (the same-repository layout that `seedSameRepoPluginMirrors` exists for) resolves `pluginCloneKey(url, sha)`, the same directory.
  - If the pinned copy lands first, the tag copy reuses a tree with empty submodule directories, and a path plugin that lives in a submodule fails `resolveGitSubdirRoot`.
  - If the tag copy lands first, the pinned plugin gets submodules, against A2 ("SHA-pinned plugins get no submodules").
- **Upgrade.** A tag copy made by an earlier version is "a byte-equivalent warm cache" and is never filled.

**Fix:** Key a git marketplace's tag copy separately from plain copies, for example `pluginSubmoduleCopyKey(marketplaceUrl, tagOid)` or a dedicated `-marketplace` suffix. Widen `PER_COMMIT_KEY` in `clone-gc.ts:35` and the CR-01 predicate to match.

### WR-03: A constraint-selected tag of an unpinned github or url source takes the SHA-pin arm and gets no submodules, and `filledCommitCopy` ignores the pin

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts:841`, `update-preflight.ts:549`, `install-clone-probe.ts:89`, `clone-cache.ts:654-667`

**Issue:** RESV-03 and D-10-17 route a constrained dependency install, and an update that a range moves to a release tag, through `{ ...gitSource, sha: <tag oid> }`. `isPinnedSource` is then true, so `probeInstallClone` takes `materializePluginClone`, whose ladder clones `--no-recurse-submodules` and runs no fill. So the same plugin at the same commit has its submodules when installed plainly and loses them when a dependent declares a version range. D-SG-36 exempts plugins "pinned (`sha` in the entry)", and these entries have no `sha`.

Separately, `filledCommitCopy` checks only `sourceWantsSubmodules(source)`, which ignores `sha`. So `previewedRootCloneProbe` (`install-flow-ledger.ts:333`) gives a pinned or overridden source the `-submodules` copy whenever an earlier unpinned install made one. Whether a pinned plugin gets submodules then depends on cache history.

I did not trace how upstream's `materializeOne` materializes a chosen tag (`ts`, passed to `adr`). If upstream clones with `--branch <tag>` through `mCi`, this is a parity gap.

**Fix:**
1. In `filledCommitCopy`, return `undefined` when `isPinnedSource(source)`.
2. Carry the override as a distinct field, for example `tagPin`, instead of `sha`. `probeInstallClone` can then fill submodules for a tag-selected unpinned source, through `materializePluginCommitCopy({ submodules: true })` after the pin ladder clone. If the maintainer prefers the current behavior, record it as a decision.

### WR-04: A submodule host's auth failure or HTTP status is attributed to the parent repository's host

**File:** `extensions/pi-claude-marketplace/platform/git.ts:454-470`; `shared/git-failure-classifiers.ts:164-172`

**Issue:** `runWithAuthBundle` checks `bundleOrigin(wireUrl, auth.host)` against the request's URL. It turns any `https-auth`/`rejected` failure into `StoredCredentialRejectedError(auth.host)`. A recursive mirror clone or a submodule fill also contacts each submodule's own host. If `other.example` rejects the user's stored credential (`fatal: Authentication failed for 'https://other.example/...'`), Pi tells the user that the parent host (for example github.com) refused their stored credential, and the remedy points at the wrong host. A user may then delete a valid GitHub credential.

`framedUrl` already drops the `{status} on {url}` frame for the `submodule update` operation. It does not drop it for a recursive `clone`, whose submodule 404, 410, or 5xx is still framed with the parent's URL.

**Fix:** When the request fetches submodules, map the failure to the bundle only when the URL in git's `Authentication failed for '<url>'` line has the bundle's origin. Otherwise rethrow the raw `GitCommandError`. In `framedUrl`, also skip the frame for a clone request that recursed into submodules. Carry a `fetchedSubmodules` flag on the `GitCommandError` details instead of matching the operation string.

### WR-05: Checkouts and copies made before this phase never get their submodules, and `apply` then `/reload` cannot repair them

**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts:404-414`; `orchestrators/plugin/clone-cache.ts:538-547`

**Issue:** The selection "runs again on every re-clone and swap", but `checkFreshness` calls a checkout `CURRENT` whenever the remote HEAD (or the pinned SHA) equals the local HEAD. So a marketplace added before this phase, whose plugin files live in a submodule, keeps empty submodule directories until its branch moves. A plugin record whose plain per-commit copy predates this phase is "current" on `update` too, and keeps its empty submodules. The plugin copy path handles this when a new copy is made (`materializeSubmoduleCopy` re-stages a plain copy that has `.gitmodules`), but nothing makes one for an unchanged commit. NFR-2 (amended by APL-D2) requires that `apply` then `/reload` suffice. Here the only repair is `marketplace remove` plus `add`, or `reinstall`.

**Fix:** Make the D-SG-10 freshness check report `STALE` for a git checkout whose tree has a regular `.gitmodules` file but no `.git/modules` directory, or for one with no marker such as `.git/pi-submodule-step-v1` that the submodule step writes. A plain re-clone then runs the step once. Record the migration in the CHANGELOG.

## Info

### IN-01: A `file://` submodule URL is shown unredacted in git's output (known item 2: accept)

**File:** `extensions/pi-claude-marketplace/platform/git-process.ts` (stderr via `redactShownText`); `shared/redact-absolute-paths.ts:55`

**Issue:** Running `redactShownText` on `fatal: clone of 'file:///home/u/secret/repo.git' into submodule path '/home/u/.pi/.../sub' failed` gives `... 'file:///home/u/secret/repo.git' into submodule path 'sub' failed`. The submodule path is redacted. The URL is not, by WR-04's design. The URL is author-supplied `.gitmodules` text and carries no credential, because userinfo is still redacted. Only a relative submodule URL under a user-chosen `file://` plugin source yields a path that git composed.

**Fix:** Accept for this phase. As a D-SG-35 follow-up, consider reducing the path in a `file://` URL to its basename inside git's stderr only, which `redactShownText` gets.

### IN-02: Stale lane comment

**File:** `extensions/pi-claude-marketplace/platform/git-process.ts:60-61`

**Issue:** "No production caller uses the local lane until the clone transport moves to system git." That is false. `platform/git.ts` now runs 17 local-lane requests, including `updateSubmodules({lane:"local"})`, `listIndexEntries`, `grepCached`, and `readSubmodulePaths`.

**Fix:** Delete the sentence, or name the local-lane callers.

### IN-03: `detachHead` reads any exit code as "git refused the id"

**File:** `extensions/pi-claude-marketplace/platform/git.ts:1134`

**Issue:** `error.exitCode !== null` also catches 127 (`git-missing`) and 129 (`git-too-old`). These become `head-refused`, then `MarketplaceCommitRefusedError("not-a-commit")`, then `{unsupported source}` with a message about the id's length. The user gets the wrong remedy.

**Fix:** Return `head-refused` only for `error.failure.kind === "failed"` (git's 128 refusal), and rethrow every other kind.

### IN-04: The hardening depends on the user's git version, and the checks after a fill cannot undo a write git already made

**File:** `extensions/pi-claude-marketplace/orchestrators/submodule-check.ts:165`; `platform/git-process.ts:35-39`

**Issue:** The `file://` refusal relies on git 2.38.1 or later. The `-c` pairs reaching submodule children through `GIT_CONFIG_PARAMETERS` relies on git 2.13 or later, which dropped submodule config sanitizing. The `o9e` walk and `assertPathInside` refuse to use a clone, but a symlink-class submodule CVE on an old git has already written outside the root by then. D-SG-38 records "no version floor", so this is informational.

**Fix:** Make sure the README note names these minimum versions, and the November 2026 advisories once they are verified.

### IN-05: The AGENTS.md NFR-5 text does not name D-SG-36, D-SG-39, or D-SG-40

**File:** `AGENTS.md` (Constraints, Network policy)

**Issue:** `.planning/PROJECT.md:1960` lists the submodule fetches, the marketplace step, and the commit-pin path. The NFR-5 constraint text in AGENTS.md, which agents follow, does not. Agents reading AGENTS.md alone would judge submodule fetches during `enable`, `apply`, or the D-SG-09 tag copy as NFR-5 violations.

**Fix:** Bring the AGENTS.md NFR-5 paragraph in line with PROJECT.md.


# Part B: tests, harness and features


# Phase 7 (part B): Code Review Report

**Reviewed:** 2026-11-30
**Depth:** standard
**Branch:** features/system-git, HEAD b5c1e81, range 48d776f..HEAD
**Scope:** tests, cucumber harness and feature files (not production source)

## Summary

The suite is in good shape on the points the caller asked about.

- **Hermeticity.** No new test reaches a real remote host or runs a real ssh.
  - Cucumber uses the loopback https git host. The github kind goes through `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`, so no ssh probe runs. Every submodule fixture is a bare repository on the harness host or on disk.
  - Unit tests use `HttpsGitHost` on loopback, `file://` repositories under `mkdtemp` roots, or stub `GitProcess` objects. The `ssh://git@git.example`, `https://mirror.example` and `https://github.com/...` strings are inputs to pure functions or to stubs that spawn nothing.
  - The one hostile fixture is `COMMAND_SUBMODULE_URL` (`ext::sh -c touch% ~/submodule-command-ran`). If the refusal ever regressed, it would touch one file in the sandbox HOME. The `Given` and the `Then` both check that the file does not exist.
- **Request tables.** Pinned in every new git-source scenario. No sleeps, timers, `Math.random`, `process.env` writes or fixed ports in the new code. Randomness is limited to the host's ephemeral port, which only moves a 500-character cut point (WR-03).
- **Runs.**
  - `npm run check:features` passes.
  - The adapter profile on `features/plugin/submodules.feature`, `features/marketplace/submodules.feature` and `features/marketplace/commit-pins.feature` passes: 33 scenarios, 518 steps.
  - `test/platform/git.test.ts -- "lazy fetch"` passes on the local git 2.43.0.
  - I did not run the builtin profile, the whole unit suite or direct coverage. None of the new scenarios is an MCP scenario, so builtin runs none of them.
- **Fakes and contract.** `git-ops-fake.ts`, `git-ops-contract.ts`, `system-git-ops.ts`, `git-ops-fake.test.ts` and the prune-test call-key tables are in step: every new `GitOps` verb appears in all of them. Parity of the positive paths is thin (WR-05).
- **Known accepted gap (07-07 commit-check refusals, no scenario).** The unit tests cover it well at the module and at the clone-cache wiring.
  - `test/orchestrators/submodule-check.test.ts` runs real git and covers:
    - mismatch at two levels, asserting path, actual and recorded;
    - the three `blocked` and `untracked` details with their exact debug line;
    - five `unreadable` variants, `ENAMETOOLONG`, and the TOCTOU symlink-after-walk case;
    - the no-`.git/modules`, empty-directory and missing-directory skip arms, and the non-gitlink entries.
  - `clone-cache.test.ts` shows the refusal removing staging and never promoting the copy at three call sites: filled copy, cold mirror, re-clone swap.
  - `test/shared/errors.test.ts`, `git-failure-classifiers.test.ts` and the three catalog fixtures (`failure-submodule-commit-mismatch`, `-unconfirmed`, `-url-refused`) cover the reason mapping and the rendered text.
  - The one hole is the marketplace path: nothing proves a refusal propagates out of `runMarketplaceSubmoduleStep` (WR-04).
  - A scenario really is unreachable with stock git, so I agree the gap is acceptable once WR-04 is closed.

## Critical Issues

### CR-01: The "default platform" case passes for any platform, so it pins nothing

**File:** `test/domain/commit-pin.test.ts:67`
**Issue:** `acceptsBlobFilter(url, platform = process.platform)` is tested with `https://git.example/acme/tools.git` and the title "reads the platform Node runs on when none is given". An `https://` URL answers `true` on every platform, so the case passes if the default were `"linux"`, `"win32"`, or never read at all. A wrong implementation passes, which makes this a lying case by the unit-test review rule.
**Fix:** Use a URL whose answer depends on the platform, and compute the expectation from the platform the test runs on.
```ts
test("reads the platform Node runs on when none is given", () => {
  // arrange
  const url = "C:/repos/tools"; // a drive path is local only on win32
  const expectedFiltered = process.platform !== "win32";

  // act
  const accepts = acceptsBlobFilter(url);

  // assert
  assert.strictEqual(accepts, expectedFiltered);
});
```
If a conditional in a test is unwanted, drop the case and let the explicit `platform` rows plus direct coverage carry the default parameter.

## Warnings

### WR-01: Planning identifiers in comments and test titles

**File:** several, listed below
**Issue:** `.agents/skills/typescript-style/rules/comments.md` allows decision and requirement IDs only. These are planning-artifact references:
- `E-P7-05`, `E-P7-06`, `E-P7-08`, `E-P7-10` and `E-P7-14` are research-evidence IDs of the phase. They sit at `test/platform/git.test.ts:2454`, `:2491`, `test/platform/git-process.test.ts:3077`, `features/step_definitions/plugin/publishing.steps.ts:244`, `:257`, `:268`, `:577` and `features/lib/git-submodules.ts:416`. Two of them are in test titles.
- `research A6` is in `features/lib/git-clones.ts:241` and `features/step_definitions/plugin/git-source.steps.ts:217`.
- `T-07-19`, `T-07-20`, `T-07-24` and `T-07-27` are plan threat-model IDs. They are in test titles at `test/platform/git.test.ts:1488`, `:1655` and `test/orchestrators/marketplace/submodule-step.test.ts:326`, `:555`, `:662`. Phase numbers repeat across milestones: `T-07-02` in `clone-gc.test.ts`, `T-07-05` and `T-07-03` in the frontmatter tests and `T-07-04` in `discover.test.ts` already mean other things. The token is ambiguous on its own.

**Fix:** Drop the token and keep the surviving D-SG-NN anchor and the rationale sentence. Examples:
- `// D-SG-38: the gitlink names the child by its relative URL, ...`
- Test title: `"D-SG-39: reads the committed .gitmodules and follows none of its includes"`.
- If a threat deserves a durable name, give it a decision ID in the planning docs and cite that.

### WR-02: Four `Scenario Outline`s with a single `Examples:` row

**File:** `features/marketplace/submodules.feature:8` and `:52`; `features/marketplace/commit-pins.feature:7` and `:47`
**Issue:** `features.md` says an Outline is for three or more variants of one behavior. Each of these has exactly one row (`@url` or `@github`). The first and second of each pair differ only in kind and in the clone-note column, so the Outline buys nothing and hides the real source in a placeholder. `check:features` does not catch it.
**Fix:** Make them plain `Scenario`s with the source written out, for example `marketplace add https://{git host}/acme/tools.git --scope project`. Keep the two scenarios (url and github), because their result tables differ.

### WR-03: Cause-chain pins cut git's stderr mid-word, so they depend on its exact length and wording

**File:** `features/plugin/submodules.feature:338`, `:368`, `:399`, `:426`, `:493`, `:526`, `:563`; `features/marketplace/submodules.feature:283`, `:313`, `:347`
**Issue:** The cause chain shows the last 500 UTF-16 units of git's redacted stderr (`boundedNote(..., "tail")`). The cells therefore start at arbitrary points: `git printed: bmodule 'skills' (ext::...`, `git printed: '...; Submodule 'vendored'`, `git printed: plugins/demo'; Cloning`, `git printed: ; Cloning into 'alpha'...`. The expected text holds only while all of these stay constant:
- git's progress and error wording, which varies by git version (the "Submodule ... registered", "Retry scheduled" and `--depth is ignored in local clones` lines);
- the digit count of the ephemeral `{git host}` port (the cut shifts by one if a port has 4 digits);
- the order of the retries.

The suite already has a precedent for this problem: `{dropped connection error}` exists because libcurl wording differs per build. These cells are the same kind of fragile pin, and a failure on another git version says nothing about the extension.
**Fix:** Either project the volatile prefix into a token (a `{git printed}` token that matches any head of the redacted output, ending in the exact last line), or pin the typed line, the remedy and the final `fatal:` line only, and move the full git text into a unit test of `serializeCauseChain` with a stub. At minimum, document in the feature description that the table pins stock git's wording.

### WR-04: No test shows a submodule commit-check refusal leaving the marketplace submodule step

**File:** `test/orchestrators/marketplace/submodule-step.test.ts:122`, `:356`; `test/orchestrators/marketplace/clone-shape.test.ts:190`
**Issue:** `runMarketplaceSubmoduleStep` ends with `await checkSubmoduleCommits(gitOps, dir)` (`submodule-step.ts:132`).
- The tests prove the check runs (a second `listIndexEntries`). They do not prove a refusal escapes: the in-memory fake clone has no submodule directories, so the check skips every entry.
- A wrong implementation that wraps the check in `try/catch` and carries on passes every case. The commit-check refusals are the part of 07-07 that no cucumber scenario can show, so this is the case that must exist at unit level.
- The three clone-cache call sites have a refusal case (`clone-cache.test.ts:5254` and neighbours); the marketplace step does not.

**Fix:** Add a case like the clone-cache one. Fake `updateSubmodules` creates `.git/modules`, and a `listIndexEntries` override rejects on the second call. Assert `runMarketplaceSubmoduleStep` rejects with `SubmoduleCheckError` (`detail: "unreadable"`, same `cause`). Better, add one real-git case that checks out a submodule at another commit and expects `SubmoduleCommitMismatchError`.

### WR-05: The GitOps contract proves parity only for empty and negative answers of the new verbs

**File:** `test/platform/git-ops-contract.ts:49-55`, `:236-350`; `test/platform/git-ops-fake.ts:366-388`
**Issue:** The new contract cases are:
- `updateSubmodules`: a repository with no submodule;
- `readSubmodulePaths`: a file that records none;
- `readGitlinkCommit`: `undefined`;
- `grepCached`: `false`;
- `listIndexEntries`: one regular file.

The fake answers `readGitlinkCommit`, `readSubmodulePaths`, `grepCached` and gitlink or link index entries purely from configured tables. The real adapter is never held to the same answers on the positive path (a recorded gitlink, a path list with repeats or an empty value, a match, mode 160000 and 120000 entries). A drift in how the real `readSubmodulePaths` orders or de-duplicates paths would not be caught where the fake is used.
**Fix:** Add contract cases with a participant method for a repository that holds a gitlink and `.gitmodules`: `readGitlinkCommit` returns the recorded oid, `readSubmodulePaths` returns the paths in file order, `grepCached` returns `true` for a name the index holds, and `listIndexEntries` reports mode 160000 for the gitlink. The fake participant seeds the same data through its options.

### WR-06: A second behavior in one scenario

**File:** `features/plugin/install-dependencies.feature:851-905` (the scenario whose title ends `(TAGS-01, D-SG-39)`, reload at line 892)
**Issue:** The scenario's title and first half prove the install of a dependency from a release tag with its submodule. After `When the user reloads pi` it adds a second behavior: the pending report that a dependent's range blocks the dependency's move to 2.0.0 (`dependents constrain`, severity warning, `Reconcile pending`). If the pending report regressed, a scenario titled for the install would fail and mislead. `features.md` says a second `When` that carries a different behavior should be a second scenario.
**Fix:** Split the last three `Then` blocks into their own scenario with its own title (a pinned dependency whose marketplace submodule moved on is reported as blocked by its dependents), or drop them if the pending report is already covered.

## Info

### IN-01: Minified upstream symbol names in test titles

**File:** `test/orchestrators/submodule-check.test.ts:164`, `:211`, `:241`; `test/orchestrators/plugin/clone-cache.test.ts:4820`, `:5069`, `:5128`; `test/architecture/catalog-uat/fixtures/plugin-install.ts:521`
**Issue:** `upstream o9e`, `upstream QHi` and `upstream GHi` are minified identifiers of one Claude Code build. They change on every release, so they cannot be traced later. The ID that matters (D-SG-36) is already in the title.
**Fix:** Say what the upstream function does ("upstream's submodule commit check") and put the symbol, with the Claude Code version it came from, in the decision record.

### IN-02: Names the unit-test rules forbid

**File:** `test/orchestrators/plugin/clone-cache.test.ts` (13 new `const result = await materializePluginCommitCopy(...)`, first at about line 4102); `test/platform/git.test.ts` (new `const stubGit: GitProcess` doubles, for example in the D-SG-40 commit-pin clone cases)
**Issue:** `cases.md` forbids `result` and a `stub`/`fake`/`mock` prefix in a double's name. The old cases in the same file use `result`, so the new cases follow the file's convention, but they add 13 more.
**Fix:** Name the value for what it is (`commitCopy`, `copy`) and the double for its role (`gitProcess`).

### IN-03: The "runs nothing" scenario passes on stock git defaults

**File:** `features/plugin/submodules.feature:408`
**Issue:** Stock git already refuses `ext::` for a submodule clone (`protocol.ext.allow` defaults to `never`), so the scenario holds if the extension adds no hardening. What it pins is the reason mapping and the clean staging. The one scenario that fails without D-SG-38 is the `GIT_ALLOW_PROTOCOL=https:file` one at line 377, and that covers `file` only.
**Fix:** Add `Given pi runs with the environment variable "GIT_ALLOW_PROTOCOL" set to "https:ext"` to this scenario (or to a sibling). Then stock git would run the command, and only the extension's bans keep the marker file absent.

### IN-04: A try-arm that can never succeed hides errors

**File:** `test/orchestrators/submodule-check.test.ts:136-138`
**Issue:** The fixture runs `git clone path.dirname(clone.dir) plain` and, on any failure, retries with the real source. `path.dirname(clone.dir)` is the plain temp root that `twoLevelClone` created, which is not a repository, so the first command always fails. The `.catch` is a dead first attempt, and it would also swallow a real failure of the first clone.
**Fix:** Delete the first clone and call `clone -q ${clone.dir} plain` with `FILE_ALLOWED` directly.

### IN-05: Block moved without a functional reason

**File:** `test/platform/git.test.ts:1735`
**Issue:** The `describe("fetchCommit")` block and `ORIGIN_READ` moved about 1,000 lines down, behind the new submodule blocks. The diff shows the whole block as removed and added, which hides what changed in it and mixes style churn with a functional change.
**Fix:** Keep the block where it was and add the new `describe`s after it.

### IN-06: Feature descriptions longer than the 2-3 lines the rule asks for

**File:** `features/marketplace/submodules.feature:3-6`, `features/plugin/submodules.feature:3-5`
**Issue:** `features.md` asks for a 2-3 line description. The marketplace one runs four lines, and the plugin one is three lines of about 120 columns each, joining three behaviors.
**Fix:** Cut each to the capability it protects and the stand-in it uses.
