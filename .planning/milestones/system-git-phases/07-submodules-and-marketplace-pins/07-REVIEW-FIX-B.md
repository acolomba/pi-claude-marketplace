---
phase: 07-submodules-and-marketplace-pins
fixed_at: 2026-11-30T00:00:00Z
review_path: .planning/phases/07-submodules-and-marketplace-pins/07-REVIEW.md
part: B (tests, harness and features)
base: fc4a19c
iteration: 1
findings_in_scope: 13
fixed: 12
skipped: 1
status: partial
---

# Phase 7: Code Review Fix Report, Part B

**Fixed at:** 2026-11-30
**Source review:** `.planning/phases/07-submodules-and-marketplace-pins/07-REVIEW.md` (Part B)
**Iteration:** 1

**Summary:**

- Findings in scope: 13 (CR-01, WR-01 to WR-06, IN-01 to IN-06)
- Fixed: 12
- Skipped: 1 (IN-05, left as is by instruction)

No committed file is under `extensions/`. Two negative checks edited production source for one run and restored it with `git checkout` before any commit (WR-04, IN-03).

## Verification

The checks ran in the isolated agent worktree (`.claude/worktrees/agent-acd85ac802639a0fd`, branch `worktree-agent-acd85ac802639a0fd`), not in the main checkout.

- Every commit ran the pre-commit hook with `npm run check:commit`. The commits that staged shared test support (WR-05 `git-ops-contract.ts`, IN-01 the catalog fixture) ran direct coverage for all pairs, and both passed.
- `npm run check:static` passes on the final tree: typecheck, lint, workflow lint, fallow, format, pairing, and `check:features`.
- The adapter profile passes on every affected feature: `features/plugin/submodules.feature`, `features/marketplace/submodules.feature`, `features/marketplace/commit-pins.feature`, `features/marketplace/failure-messages.feature`, and `features/plugin/install-dependencies.feature` (113 scenarios, 1564 steps).
- The full `npm run check` and the builtin profile did not run, as instructed. None of the changed scenarios is an MCP scenario.

## Fixed Issues

### CR-01: The "default platform" case passes for any platform, so it pins nothing

**Files modified:** `test/domain/commit-pin.test.ts`
**Commit:** 309410f
**Applied fix:** The case now passes the drive path `C:/repos/tools`, which is local only on win32. The expected value is `process.platform !== "win32"`, so a default that reads no platform, or the wrong one, fails. The pair keeps 100% direct coverage.

### WR-01: Planning identifiers in comments and test titles

**Files modified:** `test/platform/git.test.ts`, `test/platform/git-process.test.ts`, `test/orchestrators/marketplace/submodule-step.test.ts`, `features/step_definitions/plugin/publishing.steps.ts`, `features/step_definitions/plugin/git-source.steps.ts`, `features/lib/git-clones.ts`, `features/lib/git-submodules.ts`
**Commit:** 05f21f6
**Applied fix:** Removed every `E-P7-NN`, `research A6`, and `T-07-19/20/24/27` token. Each line keeps its D-SG anchor. The two step comments that had only an `E-P7` token now read in plain words.

### WR-02: Four Scenario Outlines with a single Examples row

**Files modified:** `features/marketplace/submodules.feature`, `features/marketplace/commit-pins.feature`
**Commit:** 40058bc
**Applied fix:** Each of the four outlines is now a plain `Scenario`, with the url source (`https://{git host}/acme/tools.git`) or the github source (`acme/tools`) written out. The url and github scenarios stay separate. The two `declares these marketplaces` tables are realigned. All four scenarios pass.

### WR-03: Cause-chain pins cut git's stderr mid-word

**Files modified:** `features/lib/run-tokens.ts`, `test/architecture/run-tokens.test.ts`, `.agents/skills/cucumber/rules/features.md`, `features/plugin/submodules.feature`, `features/marketplace/submodules.feature`, `features/marketplace/failure-messages.feature`
**Commit:** 4e599c0
**Status:** fixed: requires human verification (a new projection rule in the harness)
**Applied fix:** The harness has a new run token, `{cut git output}`. In a cause chain entry, a `git printed:` output that is exactly 500 characters long is one that the extension cut (D-SG-32). For such an entry, the projection replaces everything except the last three `; `-separated parts with the token. It measures the length on the raw value, before any other token is projected. The last parts are fixed relative to the end of the output, so a port with fewer digits, a redacted path, or a reworded earlier line no longer moves the pin. The pin still holds the refusal reason and git's final lines (for example `fatal: transport 'file' not allowed`), so each scenario still fails without its change.

- Converted cells: `features/plugin/submodules.feature` 338, 368, 399, 426, 493, 526, and 563; `features/marketplace/submodules.feature` 273 and 337 (line numbers are those after WR-02).
- One cell outside the review's list changed under the same rule: the ssh host-key cell in `features/marketplace/failure-messages.feature`, whose output was also cut at 500. Its pin now drops the stand-in banner's earlier lines.
- One listed cell did not change: `features/marketplace/submodules.feature` 303, the review's `:313`. Its output is 499 characters long, so the extension did not cut it, and the cell keeps the whole text. It still depends on git's exact wording.
- Three architecture cases pin the rule: a 500-character output reads as the token plus three parts, a 499-character output stays as written, and a key other than `causeChain` stays as written. The cucumber skill's run-token list documents the token.

### WR-04: No test shows a submodule commit-check refusal leaving the marketplace submodule step

**Files modified:** `test/orchestrators/marketplace/submodule-step.test.ts`
**Commit:** 5d2dc2d
**Applied fix:** Added two cases with a filled clone (a `.git/modules` directory):

- A submodule checked out at another commit than the clone records rejects with `SubmoduleCommitMismatchError`. The case asserts its path, actual commit, and recorded commit.
- A listing that the check cannot read rejects with `SubmoduleCheckError`. The case asserts the detail `unreadable`, the empty path, and the same `cause`.

Negative check: when `runMarketplaceSubmoduleStep` swallowed the check's rejection, both cases failed. That source edit was for one run only and was reverted.

### WR-05: The GitOps contract proves parity only for empty and negative answers

**Files modified:** `test/platform/git-ops-contract.ts`, `test/platform/git-ops-fake.test.ts`, `test/platform/git.test.ts`
**Commit:** f033c32
**Applied fix:** The contract participant has a new method, `submoduleRepository()`. It returns a repository whose index holds a gitlink `libs/sub` at `GITLINK_OID`, a link `link`, a `plugin.json` that names `./libs/sub`, and the exported `SUBMODULE_GITMODULES`. That `.gitmodules` repeats `libs/sub` and records one empty path. Four contract cases use it, and both participants pass them:

- the index modes 160000 and 120000 in git's order, and the gitlink's commit;
- `readGitlinkCommit` returning the recorded commit;
- `readSubmodulePaths` returning the paths in file order, the repeat and the empty value included;
- `grepCached` returning `true`.

The real participant builds the repository with git (`update-index --cacheinfo`). The fake seeds the same answers through its options.

### WR-06: A second behavior in one scenario

**Files modified:** `features/plugin/install-dependencies.feature`
**Commit:** 65084ce
**Applied fix:** The blocked-move report is now its own scenario: "Loading reports that the dependent's range blocks the move of a dependency from its release tag to its newer marketplace submodule (TAGS-01, D-SG-39)". It sets up the install with `Given the user has run ...`, reloads, pins the pending report, and pins that the load sends the git host no request.

The harness requires every result of the last command to be compared, and a reload in the install scenario would emit the pending report. So the install scenario no longer reloads. It pins the staged skill files instead, as its sibling TAGS-01 scenarios do. Those files show the formatter skill at 1.0.0 from the tag copy's submodule.

### IN-01: Minified upstream symbol names in test titles

**Files modified:** `test/orchestrators/submodule-check.test.ts`, `test/orchestrators/plugin/clone-cache.test.ts`, `test/architecture/catalog-uat/fixtures/plugin-install.ts`
**Commit:** 23df9b1
**Applied fix:** Dropped `upstream o9e`, `upstream QHi`, and `upstream GHi` from the six titles, which keep their D-SG-36 anchor. The fixture comment now says "upstream's submodule commit check". The review also asks to record each symbol, with its Claude Code version, in the decision record. That is a planning-document change outside Part B, so it was not done.

### IN-02: Names the unit-test rules forbid

**Files modified:** `test/orchestrators/plugin/clone-cache.test.ts`, `test/platform/git.test.ts`
**Commit:** ec4fb8b
**Applied fix:** The ten `const result = await materializePluginCommitCopy(...)` bindings of the new submodule cases are now `commitCopy`. The five older cases in the file keep `result`, because they predate the change. The new D-SG-40 commit-pin clone double is now `gitProcess`, not `stubGit`. The older `stubGit` doubles are unchanged.

### IN-03: The "runs nothing" scenario passes on stock git defaults

**Files modified:** `features/plugin/submodules.feature`
**Commit:** 054f6f9
**Applied fix:** Added a sibling scenario, "A submodule URL that runs a command is refused and runs nothing even when GIT_ALLOW_PROTOCOL allows ext". It sets `GIT_ALLOW_PROTOCOL` to `https:ext`. Negative check: when the network lane kept the user's `GIT_ALLOW_PROTOCOL`, the new scenario failed and the original one still passed. That source edit was for one run only and was reverted.

### IN-04: A try-arm that can never succeed hides errors

**Files modified:** `test/orchestrators/submodule-check.test.ts`
**Commit:** 4a15738
**Applied fix:** The fixture now runs one clone, `clone -q <clone.dir> plain` with `FILE_ALLOWED`, and has no `.catch` fallback.

### IN-06: Feature descriptions longer than the 2-3 lines the rule asks for

**Files modified:** `features/marketplace/submodules.feature`, `features/plugin/submodules.feature`
**Commit:** c5f747c
**Applied fix:** Each description is now three lines of at most about 110 columns. Each names the capability it protects and the loopback https git host that stands in.

## Skipped Issues

### IN-05: Block moved without a functional reason

**File:** `test/platform/git.test.ts:1735`
**Reason:** skipped: left as is by instruction. Moving the `describe("fetchCommit")` block and `ORIGIN_READ` back means relocating about 1,000 lines of a file that other commits of this fix also change. That is neither trivial nor free of risk.
**Original issue:** The block moved behind the new submodule blocks, so the diff shows it as removed and added.

## Notes for the caller

- Part A: `extensions/pi-claude-marketplace/platform/git-process.ts` still cites `E-P7-05` and `E-P7-06` in the comment above `userProtocolBans`. That is production source, so Part B left it alone.

---

_Fixed: 2026-11-30_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
