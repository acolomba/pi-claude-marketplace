---
phase: 07-submodules-and-marketplace-pins
plan: 05
subsystem: plugin-install
tags: [system-git, submodules, clone-cache, plugin-install, d-sg-36, d-sg-37]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-03)
    provides: "GitOps.updateSubmodules on the local and network lanes, the fake's per-lane failures, and the protocol-refused kind of a local fill whose store lacks a commit"
  - phase: 07-submodules-and-marketplace-pins (07-04)
    provides: "the clone-shape seam of the D-SG-10 swap (mirrorRefreshPlans is unchanged here; 07-06 makes the mirror recursive)"
provides:
  - "the per-commit copy's submodule fill (local lane, then the depth-1 network lane after protocol-refused only), in staging, before promotion"
  - "sourceWantsSubmodules (module-private): github and url yes, git-subdir no; a pinned source never reaches the copy"
  - "pluginSubmoduleCopyKey (domain/clone-key.ts): <url12>-<sha12>-submodules"
  - "filledCommitCopy (clone-cache.ts): the fs-only read of a filled copy, used by the install preview"
  - "copyGitDir drops the index of every module git directory, nested ones included"
  - "clone GC and the harness clone table accept the -submodules suffix"
  - "features/lib/git-submodules.ts and features/plugin/submodules.feature"
affects: [07-06 recursive mirror, 07-07 submodule commit check, 07-14 D-SG-36 and D-SG-37 rows]

actuals:
  tokens: 14840
  tasks: 3
  commits: 3

plan_head_before: 11118d433d116f00020391bbaa36a5beccd10dc1
plan_head_after: ac18be0
plan_base: 11118d433d116f00020391bbaa36a5beccd10dc1

tech-stack:
  added: []
  patterns:
    - "A per-commit copy's identity is (clone URL, commit, filled or not); the filled copy takes its own key beside the plain one (add-alongside)"
    - "Submodule fixture repositories: a skill repository published on the git host, attached by .gitmodules (git config -f), a 160000 gitlink (update-index --cacheinfo), and a relative ../<name>.git URL"

key-files:
  created:
    - features/lib/git-submodules.ts
    - features/plugin/submodules.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
    - extensions/pi-claude-marketplace/domain/clone-key.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - features/lib/git-clones.ts
    - features/step_definitions/plugin/publishing.steps.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - test/orchestrators/plugin/install-clone-probe.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/domain/clone-key.test.ts
    - test/orchestrators/plugin/clone-gc.test.ts

key-decisions:
  - "The filled copy is staged from the mirror or, when the mirror lacks the commit, by cloneAtPin in its own staging directory, filled there, and promoted only after the fill"
  - "A present plain copy is reused for a source that wants submodules only when its tree has no .gitmodules; otherwise a filled copy is made beside it"
  - "The cold-root install preview reads filledCommitCopy before the plain presence probe; git-source-probe.ts is unchanged"
  - "Submodule scenarios are separate url and github scenarios, not an Outline, because the github result row carries the clone note and clone url columns"
  - "D-SG-37 is realized by construction: every entry with a sha takes the pin ladder, which runs no submodule step"

patterns-established:
  - "A guard scenario that passes today is proven by breaking the guard once (calling the fill after the pin ladder) and seeing it fail"

requirements-completed: [SG-SUB-01]

coverage:
  - id: D1
    description: "Installing a url or github plugin whose skills live in a submodule and a nested submodule offers both skills after a reload, and the request table lists the plugin repository and both submodule repositories"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin from a url source whose repository has submodules offers the skills inside them"
        status: pass
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin from a github source whose repository has submodules offers the skills inside them"
        status: pass
    human_judgment: false
  - id: D2
    description: "The copy fill runs on the local lane, falls back to the network lane with the source's bundle only after protocol-refused, and removes staging on any other failure; the commit-fallback clone is filled in its own staging directory"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36: a copy that wants submodules fills them from the mirror's stores on the local lane and asks the network nothing"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36: a local fill refused for a missing commit falls back to the network fill with the source's bundle"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, MA-9: a local fill that fails another way propagates, runs no network fill, and leaves no staging"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36: a copy whose mirror lacks the commit clones it by the pin ladder and fills it in that staging directory"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36: a copy drops the index of every module git directory, nested ones included, and nothing else"
        status: pass
    human_judgment: false
  - id: D3
    description: "A filled copy has its own -submodules key; warm-cache branches reuse a filled copy or a plain copy with no .gitmodules and never a plain copy with one; GC keeps a live -submodules copy and its mirror"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/domain/clone-key.test.ts#describe pluginSubmoduleCopyKey"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36: a present plain copy whose tree has .gitmodules is left alone and a filled copy is made beside it"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, upstream QHi: a git-subdir copy and a url copy of one commit keep their own directories"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-gc.test.ts#GIT-02, D-SG-36: keeps a live copy with submodules and its mirror, and removes an orphan one"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts#D-SG-36: a cold unpinned url root whose copy has filled submodules installs from that copy"
        status: pass
    human_judgment: false
  - id: D4
    description: "A git-subdir plugin of a repository with submodules installs without them, from its own copy"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#A git-subdir plugin installs without the submodules of its repository"
        status: pass
    human_judgment: false
  - id: D5
    description: "A plugin whose entry lists a sha installs without its submodules through the pin ladder, in a plain marketplace and in anthropic-plugin-directory"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#A plugin pinned to a commit installs without its submodules, as Claude Code's commit path does"
        status: pass
      - kind: e2e
        ref: "features/plugin/submodules.feature#A pinned plugin of the plugin directory installs without its submodules"
        status: pass
    human_judgment: false

duration: 47min
completed: 2026-11-29
status: complete
---

# Phase 7 Plan 05: Plugin copies with submodules Summary

**A `url` or `github` plugin whose repository has submodules, nested ones included, now installs with them: the per-commit copy fills its submodules in staging from the module stores its `.git` copy holds, falls back to the depth-1 network fill only after a `protocol-refused` local run, and is promoted under its own `<url12>-<sha12>-submodules` key. `git-subdir` and commit-pinned plugins keep upstream's submodule-free tree.**

PLAN_BASE=11118d433d116f00020391bbaa36a5beccd10dc1

## Performance

- **Duration:** about 47 min
- **Started:** 2026-11-29T22:40Z
- **Completed:** 2026-11-29T23:27Z
- **Tasks:** 3
- **Files modified:** 13 (2 created)

## Accomplishments

- `orchestrators/plugin/clone-cache.ts`:
  - `materializePluginCommitCopy` takes `submodules`. `materializeUnpinnedSource` passes `sourceWantsSubmodules(source)`, which is true for `github` and `url` and false for `git-subdir`.
  - With `submodules`, `materializeSubmoduleCopy` stages the commit's tree. It uses the mirror (`checkoutMirrorIntoStaging`), or the `cloneAtPin` ladder in a staging directory of its own when the mirror lacks the commit (`cloneCommitIntoStaging`, which `materializePluginClone` now shares).
  - `fillCopySubmodules` then fills a tree that has a regular `.gitmodules` (lstat): first `updateSubmodules({ lane: "local" })`, then `{ lane: "network", auth }` only after `protocol-refused`. Any other failure removes staging and rethrows with the leak appended (MA-9). After the fill, the copy is promoted.
  - `copyGitDir` also drops the `index` of every module git directory under `.git/modules`, nested ones and slash names included, and leaves everything else.
  - `promoteAndReport` is the one promote-and-report step of the clone, the copy, and the filled copy.
- Copy keys:
  - `domain/clone-key.ts` adds `pluginSubmoduleCopyKey`.
  - A present `-submodules` copy is reused. A present plain copy is reused only when its tree has no `.gitmodules`. A filled copy is promoted under `-submodules`, and any other copy under the plain key. `onCloneCreated` reports the key used.
  - The `PER_COMMIT_KEY` of `clone-gc.ts` and the `PINNED_KEY` of `features/lib/git-clones.ts` accept the suffix, and GC keeps group 1 as the mirror key.
- `features/lib/git-submodules.ts` publishes skill repositories and attaches one repository to another at a path. Two steps in `plugin/publishing.steps.ts` use it: "the git repository {string} holds these skills:" and "the git repository {string} holds the git repository {string} as a submodule at {string}".
- `features/plugin/submodules.feature` has five scenarios: url and github with nested submodules, git-subdir, pinned, and the pinned plugin of `anthropic-plugin-directory`.

## Request tables the new scenarios pin

- url, nested submodules: `urlp` GET info/refs, POST upload-pack, POST upload-pack; the same three for `toolkit`; the same three for `beta`. The mirror is not recursive yet (07-06), so the local fill is refused and the network fill fetches both levels.
- github, nested submodules: the same nine rows, with `ghp` in place of `urlp`. The result row names `via-https` and `https://github.com/acme/ghp.git`.
- git-subdir: `mono` GET, POST, POST only.
- pinned (dir marketplace) and pinned (`anthropic-plugin-directory`): the pin ladder's six rows, GET, POST, POST for the no-checkout clone and GET, POST, POST for the commit fetch, all on `urlp` or `dirp`. The directory plugin records `1.0.0-{dirp revision 2}`.

## Task Commits

1. **Task 1: copy fill, end to end (tracer)** - `37e6c98` (feat)
2. **Task 2: the -submodules key, GC, git-subdir scenario** - `30237df` (feat)
3. **Task 3: pinned plugins get no submodules** - `ac18be0` (test)

**Plan metadata:** this SUMMARY commit (docs)

## Files Created/Modified

- `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts` - the fill, the filled copy and its key choice, `filledCommitCopy`, `cloneCommitIntoStaging`, `promoteAndReport`, the module index drop
- `extensions/pi-claude-marketplace/domain/clone-key.ts` - `pluginSubmoduleCopyKey`
- `extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts` - the widened per-commit key pattern
- `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts` - the preview probe reads a filled copy first
- `features/lib/git-submodules.ts`, `features/lib/git-clones.ts`, `features/step_definitions/plugin/publishing.steps.ts`, `features/plugin/submodules.feature`
- `test/orchestrators/plugin/clone-cache.test.ts`, `test/domain/clone-key.test.ts`, `test/orchestrators/plugin/clone-gc.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts`, `test/orchestrators/plugin/install-clone-probe.test.ts`

## Decisions Made

- The add-alongside key of the plan: only a filled copy takes `-submodules`. Every other copy and every test that names a plain key is unchanged.
- `orchestrators/mcp/recorded-servers.ts` keeps its `CLONE_KEY` pattern. Only a record that predates `mcpServerConfigs` reaches that legacy reader, and no such record names a copy this phase makes. The AMIG-01 probe `makeRecordedShaPresenceProbe` has the same reason.
- `git-source-probe.ts` is unchanged, as the plan prohibits: it probes the mirror of an unpinned source and the plain key of a pinned one.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The cold-root install preview could not find a filled copy**
- **Found during:** Task 2 (first run of `submodules.feature` with the new key)
- **Issue:** `previewedRootCloneProbe` in `install-flow-ledger.ts` reads the copy that the root preview just made through `makePresenceProbe({ ...source, sha })`, which looks for the plain key only. The url and github installs then failed as `unavailable`, `unsupported source`, because the resolver note was `not installed`.
- **Fix:** `clone-cache.ts` exports `filledCommitCopy`, an fs-only read of the `-submodules` copy of a source that wants submodules. The preview probe reads it first, then the plain presence probe. `git-source-probe.ts` stays unchanged.
- **Files modified:** install-flow-ledger.ts, clone-cache.ts, their tests (a ledger case where a filled copy is present)
- **Committed in:** 30237df

**2. [Scenario shape] Two scenarios instead of one Outline over url and github**
- The github result row has the `clone note` and `clone url` columns, and the url row does not. The row step compares whole tables, so one header cannot serve both rows. `.agents/skills/cucumber/rules/features.md` also keeps an Outline for three or more variants. The two scenarios differ only in the source kind, the repository name, the clone columns, and the skill names. Skill names take the plugin prefix: `/skill:urlp-alpha-skill` and `/skill:ghp-alpha-skill`.

**3. [Lint, fallow] `sourceWantsSubmodules` is module-private**
- The plan says to export it. No other production module uses it, so an export would fail `fallow dead-code`. It is tested through `materializeUnpinnedSource` and `filledCommitCopy`. The grep still finds 4 uses.

**4. [Lint] `promoteAndReport` and `copyTarget`**
- `sonarjs/no-invariant-returns` flagged `materializePluginClone` after the shared staging step took out its try/catch, and `fallow dupes` flagged the copy's promote-and-report block. One `promoteAndReport` helper serves the clone, the plain copy, and the filled copy.

**5. [Test update] `install-clone-probe.test.ts` expects `submodules: true` on the copy call of a url source**
- The plan's verify runs this file. One expected call record gained the field.

---

**Total deviations:** 5 (1 bug, 1 scenario shape, 2 lint or fallow, 1 test update)
**Impact on plan:** No reason token, locked sentence, or failure kind changed. The extra product file is `install-flow-ledger.ts`, which got one read-before-fallback in its preview probe.

## Issues Encountered

- TDD and RED evidence. The plan is `type: execute`. Each task's tests went into its own commit, because the hook runs typecheck and 100% direct coverage. RED checks ran locally:
  - Task 1: with the base `clone-cache.ts` written back (`git show <base>:<path>`), both submodule scenarios failed at `Then the git host receives these requests:`. The six `toolkit` and `beta` rows were missing, and the skills were not offered. My version was then restored and checked with `cmp`.
  - Task 2: with `sourceWantsSubmodules` broken to answer true for `git-subdir`, "A git-subdir plugin installs without the submodules of its repository" failed at the request table (the `toolkit` rows appeared). Restored and checked with `cmp`.
  - Task 3 guard break: with `await fillCopySubmodules(gitOps, stagingDir, args.resolveAuth);` inserted before the promotion in `materializePluginClone` (the fill after the pin ladder), both pinned scenarios failed at the request table, because the three `toolkit` rows of the network fill appeared. Restored and checked with `cmp`.
- Tracer gate (Task 1, interactive, `end-of-phase`, automated verify only): the verify passed (unit 249 tests, cucumber 39 scenarios), so the plan went on to the expansion tasks.

## Verification

- Task 1: `node --import scripts/isolated-pi-home.mjs --test test/orchestrators/plugin/clone-cache.test.ts test/orchestrators/plugin/install-clone-probe.test.ts test/orchestrators/plugin/update-preflight.test.ts`: 249 passed. `node scripts/cucumber.mjs --profile adapter features/plugin/submodules.feature features/plugin/git-source.feature`: 39 scenarios passed.
- Task 2: `... --test test/domain/clone-key.test.ts test/orchestrators/plugin/clone-gc.test.ts test/orchestrators/plugin/clone-cache.test.ts test/orchestrators/plugin/git-source-probe.test.ts test/orchestrators/plugin/install-flow-ledger.test.ts`: 583 passed. Cucumber `submodules`, `git-source`, `prune`, `fetch`: 94 scenarios passed. Direct coverage of `clone-cache.ts`, `clone-gc.ts`, `clone-key.ts`, and `install-flow-ledger.ts` exited 0.
- Task 3: cucumber `submodules.feature`: 5 scenarios passed. `npm run --silent check:features` exited 0.
- Plan-level: `npm run --silent check:static` passed (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features). `node scripts/cucumber.mjs --profile adapter features/plugin`: 966 scenarios passed (12461 steps), with no baseline failures in that directory. The commit hook (`npm run check:commit`) passed on all three commits. Every command ran with the session's injected git config removed.
- Acceptance greps (PLAN_BASE value, then final): `sourceWantsSubmodules` in clone-cache.ts 0, then 4. `protocol-refused` in clone-cache.ts 0, then 2. `Feature: Plugin submodules` absent, then 1. `pluginSubmoduleCopyKey` in clone-key.ts 0, then 1. `submodules` in clone-gc.ts 0, then 3. `submodules` in features/lib/git-clones.ts 0, then 3. `anthropic-plugin-directory` in submodules.feature absent, then 5.

## User Setup Required

None - no external service configuration required.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and it leaves no stub, skipped test, or unrun verify.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-07-11 is mitigated. The `-submodules` key separates filled copies, and a plain copy with `.gitmodules` is never reused for a source that wants submodules ("a present plain copy whose tree has .gitmodules is left alone...", "a git-subdir copy and a url copy of one commit keep their own directories").
- T-07-12 is mitigated. The network fill runs only after a `protocol-refused` local run, only from `materializeUnpinnedSource`'s copy step (install, update, reinstall, enable, import, apply), on the network lane with the D-SG-05 hardening. The local lane names no transport.
- T-07-13 is mitigated. The fill runs in staging, every failure removes staging (MA-9), and only a filled copy is promoted.
- T-07-SC holds. No package changed.

## Next Phase Readiness

- 07-06 can make the mirror recursive. The copy's local fill then succeeds from the copied module stores. The submodule scenarios' request tables lose the `toolkit` and `beta` rows on a warm mirror, and the cold-mirror rows become the recursive clone's.
- 07-07 can run the commit check on the staged copy after `fillCopySubmodules` and before `promoteAndReport`.
- 07-14 records the D-SG-36 amendment of NFR-5 (the network fill) and that D-SG-37 holds by construction.

## Self-Check: PASSED

- Files: features/lib/git-submodules.ts, features/plugin/submodules.feature, and every modified file exist.
- Commits: 37e6c98, 30237df, and ac18be0 are ancestors of HEAD; `git rev-list --count 11118d4..HEAD` = 3 before this SUMMARY commit.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-29*
