---
phase: 08-close
plan: 05
subsystem: codebase-docs
tags: [system-git, close, codebase-docs, sg-cls-03]

requires:
  - phase: 07-submodules-and-marketplace-pins
    provides: the submodule, commit-pin, and protocol-ban modules and decisions the docs now describe
provides:
  - STACK.md names the ssh settings the extension reads and the git version note
  - STRUCTURE.md maps every module the milestone added and the git harness under features/lib
  - TESTING.md says how the suites run system git
  - the other four codebase docs checked against the tree and corrected in place
affects: [every later phase that plans from .planning/codebase/*.md]

actuals:
  tokens: 18664
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns: [measure every count from the tree in the task that writes it]

key-files:
  created: []
  modified:
    - .planning/codebase/STACK.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/TESTING.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/CONCERNS.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/INTEGRATIONS.md

key-decisions:
  - "Fixed counts, versions, and references that had drifted before this milestone as well, because the plan's truth is that every count a doc names matches the tree; the frontmatter last_mapped_commit and last_mapped_at of STRUCTURE.md, TESTING.md, CONCERNS.md, and INTEGRATIONS.md stay as they are, because this is a check and not a re-map (D-CLS-13)"

requirements-completed: [SG-CLS-03]

coverage:
  - id: D1
    description: "STACK.md lists GIT_SSH_COMMAND, GIT_SSH, and core.sshCommand, says git sources need the system git with no version floor in code, and names --end-of-options (git 2.24) as the newest option"
    requirement: SG-CLS-03
    verification:
      - kind: other
        ref: "grep -c 'GIT_SSH_COMMAND' .planning/codebase/STACK.md; grep -c 'end-of-options' .planning/codebase/STACK.md (both 1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "STRUCTURE.md names every production module the milestone added (18 files in the diff against the merge base) and the git harness under features/lib"
    requirement: SG-CLS-03
    verification:
      - kind: other
        ref: "for each file in git diff --name-only --diff-filter=A 2204054 HEAD -- extensions/pi-claude-marketplace, grep -F its basename in STRUCTURE.md (0 missing)"
        status: pass
    human_judgment: false
  - id: D3
    description: "TESTING.md has a System Git in the Suites section naming hermetic-git-environment.test.ts, system-git-ops.ts, the HTTPS and SSH git host stand-ins, and the GitHub redirect"
    requirement: SG-CLS-03
    verification:
      - kind: other
        ref: "grep -c 'hermetic-git-environment.test.ts|system-git-ops.ts|https-git-host' .planning/codebase/TESTING.md (each >= 1)"
        status: pass
    human_judgment: false
  - id: D4
    description: "No doc names a deleted module or the old credential rule, every count matches the tree, and all seven docs carry the date 2026-11-30"
    requirement: SG-CLS-03
    verification:
      - kind: other
        ref: "the Task 3 acceptance commands: 7 docs dated, fallow-ignore 54 = 54, 5 footers, 0 deleted names, 19 seams"
        status: pass
    human_judgment: false

duration: 7min
completed: 2026-11-30
status: complete
plan_head_before: c0cd085f8070a51b88cfd42b37cc15e875f3c180
plan_head_after: 08c8bf0a56995b870855caec0341db009e0fca8c
---

# Phase 08 Plan 05: Codebase docs check Summary

**Seven codebase docs checked against the system git tree: ssh settings and git version note in STACK.md, the 18 milestone modules and the git harness in STRUCTURE.md, a system git section in TESTING.md, and every count, version, and stale reference in the other four docs corrected and dated 2026-11-30.**

## Performance

- **Duration:** 7 min
- **Started:** 2026-11-30T10:54:57Z
- **Completed:** 2026-11-30T11:01:45Z
- **Tasks:** 3
- **Files modified:** 7

PLAN_BASE: `c0cd085f8070a51b88cfd42b37cc15e875f3c180` (the worktree base; all baselines below were measured on it).

## Accomplishments

- STACK.md: one Environment entry for `GIT_SSH_COMMAND`, `GIT_SSH`, and `core.sshCommand` (`userSshOverride` in `platform/git.ts`, D-SG-18), and a Platform Requirements entry for git (no version probe, no floor in code, README documents 2.25, `--end-of-options` needs 2.24, D-SG-06, D-CLS-07).
- STRUCTURE.md: all 18 production files that the milestone added (the plan counted ten; the diff against merge base `2204054` now lists 18, and eight were already in the doc) are named with roles, plus `github-base-url.ts`, `redact-credentials.ts`, `redact-absolute-paths.ts` (`redactShownText`), and `auth-host.ts`; the `features/` entry names `hermetic-git.ts`, `https-git-host/`, `ssh-git-host/`, and `github-redirect/`.
- TESTING.md: a `System Git in the Suites` section (hermetic git environment and its architecture test, `system-git-ops.ts`, the HTTPS git host, the SSH stand-in, the GitHub redirect, and the six architecture tests of those modules).
- ARCHITECTURE, CONCERNS, CONVENTIONS, INTEGRATIONS checked and corrected; every doc dated 2026-11-30.

## Task Commits

1. **Task 1: STACK.md (tracer)** - `54679d5` (docs)
2. **Task 2: STRUCTURE.md and TESTING.md** - `42e2f6d` (docs)
3. **Task 3: ARCHITECTURE, CONCERNS, CONVENTIONS, INTEGRATIONS** - `08c8bf0` (docs)

**Plan metadata:** this SUMMARY, committed after the three task commits (the orchestrator owns STATE.md, ROADMAP.md, and WINDOWS.md).

The tracer gate: Task 1's `<verify>` (pre-commit on STACK.md plus the three greps) re-ran clean before Task 2 started; no checkpoint was needed (auto mode, automated-only verify).

## Per-doc check list

For each doc: what I checked, the measured counts, and each correction.

### STACK.md (Task 1)

- Checked: every `isomorphic-git` mention (STACK lines 52, 54, 61: all name the ban or say it is not a dependency), the Environment list, Platform Requirements, the rule-pack and zone counts, the versions of the tools it names against `package.json`.
- Measured: rule-pack rules 12 (`rule-packs/architecture.json`), boundary zones 14 (`.fallowrc.json`).
- Corrections:
  - Added the ssh settings entry (D-SG-18, D-SG-05, SG-PRC-02) and the git entry under Platform Requirements > Production.
  - Added to the `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` entry that `test:e2e`, `test:e2e:nightly`, and `test:coverage:e2e` set it to `1` (the milestone's `package.json` change, commit `cadf8a1`).
  - Drift that predates the milestone, fixed because the plan asks the docs to match the tree: package version `0.20.1` to `0.23.0`, `eslint` `^10.4.0` to `^10.11.0`, `fallow` `^3.41.0` to `3.44.0` (exact), `typebox` `^1.1.38` to `^1.3.34`, `eslint.config.js` `~520 lines` to `~840 lines` (wc -l 839).
  - Analysis date and footer set to 2026-11-30.

### STRUCTURE.md (Task 2)

- Checked: every file name in the Contains lines against the tree (all exist; no deleted module is named), the layout counts, the fixtures paragraph, the `features/` entry.
- Measured (2026-11-30): extension `.ts` files 404 (151,268 lines); `.test.ts` files 514, by directory: architecture 73, bridges 110, domain 55, e2e 8, edge 44, integration 27, orchestrators 124, persistence 9, platform 17, shared 43, transaction 3, plus `test/index.test.ts` (73+110+55+8+44+27+124+9+17+43+3 = 513, +1 = 514); `orchestrators/plugin/*.ts` 65 files.
- Corrections:
  - Added `git-url.ts`, `github-transport.ts`, `github-plugin-transport.ts` (domain); `github-transport.ts`, `submodule-check.ts` (orchestrators); `marketplace/clone-shape.ts`, `marketplace/submodule-step.ts`; `child-output.ts`, `git-failure-remedy.ts`, `upstream-flag.ts`, `github-base-url.ts`, `redact-credentials.ts` (shared), each with its role and decision ID; widened the `redact-absolute-paths.ts` entry (`redactShownText`, D-SG-35) and `auth-host.ts`.
  - Counts: 268 to 404 files, ~85k to ~151k lines, 343 to 514 tests, and each per-directory count above.
  - `plugin/*.ts` 51 to 65 files.
  - `test/bridges/_fixtures/` no longer exists: dropped it from the bridges line and the fixtures paragraph, which now names `test/fixtures/` and the `_fixtures/` directories under `test/orchestrators/plugin/`, `test/orchestrators/marketplace/`, and `test/e2e/`.
  - Architecture line: "73 tests — source-scan gates, the harness module tests under features/lib/, catalog-uat/".
  - `features/` entry: named the git harness. Analysis date and footer set to 2026-11-30.
- Acceptance: the module-diff loop prints 0 missing for all 18 added production files (plan baseline HEAD=10; the plan's own count was 10, the tree has 18).

### TESTING.md (Task 2)

- Checked: Run Commands against `package.json` scripts, the directory listing, the verified counts, the mocking table and the `GitOps` fake paragraphs, `withHermeticHome`, the `strong-mock` count, Test Types.
- Measured: `.test.ts` 514 (73 architecture); 479 under the `npm test` glob (479 + 27 + 8 = 514); 27 integration; 8 e2e; `strong-mock` importers 60; `withHermeticHome` definitions 12 (exported by `update-flow.test.ts` and `install-flow-fixture.ts`).
- Corrections:
  - Added the `System Git in the Suites` section (hermetic git environment, `hermeticGitProcess`/`recordingGitProcess`/`systemGitOps`, HTTPS git host, SSH stand-in, GitHub redirect, harness tests).
  - `GitOps` contract table row names real system git through `systemGitOps`.
  - Removed "credential-store" from What to Mock (the credential port was deleted).
  - `npm run check` line now lists `check:features` and `test:cucumber`; added a `test:cucumber` line; `test:e2e` notes `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`.
  - Counts: 343 to 514, 321 to 479, 16 to 27, 6 to 8 (e2e, twice), 40 to 60 (`strong-mock`), 15 to 12 (`withHermeticHome`); added `test/chmod-denial.ts` to the listing.
  - Analysis date and footer set to 2026-11-30.

### ARCHITECTURE.md (Task 3)

- Checked: `isomorphic-git` mentions (lines 144 and 237, both the ban), the credential and authentication paragraphs, and every name this doc gives from Phases 6 and 7 (`authBundleFor`, `GIT_PROCESS_IMPORTERS`, `defaultPluginTransportContext`, `withOwnCloneNotes`, `checkSubmoduleCommits`, `runMarketplaceSubmoduleStep`, `cloneMarketplaceCheckout`, `selectMarketplaceSubmodules`, `gitHubSubmoduleInsteadOfPairs`, `redactShownText`, and 20 more: all exist).
- Measured: `NETWORK_SEAMS` 19 entries in `eslint.config.js` (the doc says 19 and lists all 19); rule-pack rules 12; zones 14; `GitOps` verbs 12 (`systemGitOps`, and the interface); `pi.on(` call sites in `event-router.ts` 15; admitted hook events 11 (`ADMITTED_EVENT_NAMES`); `plugin-resolver.ts` 1,016 lines; `runPhases(` production calls 4 (two in `enable-disable.ts`, one each in `install-cascade.ts` and `install-outcome.ts`).
- Corrections: `runPhases` "THREE production call sites" to "FOUR ... in three modules"; `plugin-resolver.ts` "738 lines" to "1,016 lines"; analysis date and footer set to 2026-11-30.

### CONVENTIONS.md (Task 3)

- Checked: Fallow section, suppressions, logging, DI paragraph, barrels.
- Measured: `fallow-ignore` markers 54 (6 `unused-file`, 17 `unused-export`, 5 `private-type-leak`, 1 `unused-type`, 25 `code-duplication`; sum 54); the 17 `unused-export` sites match the doc's 12 + 1 + 3 + 1; rule-pack rules 12; zones 14; barrels `bridges/*/index.ts` 6; type-only `no-empty-test-file` owners 10; `unbound-method` disables 3 (matches); `sonarjs/assertions-in-tests` disables 12.
- Corrections: "credential store" removed from the dependency-injection examples; barrels "all five" to "all six"; type-only owners "Seven" to "Ten"; call-site exceptions "Five" to "Twelve" with their files; the link to `02-SONAR-POLICY.md` now points at `.planning/milestones/test-backlog-phases/02-sonar-rules-for-tests/` (the file moved) and says the policy records dispositions as measured when it was written; analysis date and footer set to 2026-11-30.

### CONCERNS.md (Task 3)

- Checked: each concern against the tree (rule pack, `write-file-atomic` callers, ledger lists, BACKLOG `UAT-02`, hook exclude patterns).
- Corrections: the `fallow` "near-vacuous under `production: false`" concern was untrue (`.fallowrc.json` sets `production: { deadCode: true, ... }`); rewritten as the production-scoping gap it is now. `classifyInstallFailure` line refs updated (`install.messaging.ts:745`, `install-flow-results.ts:657`). The Prettier glob now names `features`, `scripts/**/*.mjs`, and `demos/**/*.ts`. Analysis date and footer set to 2026-11-30.

### INTEGRATIONS.md (Task 3)

- Checked: the Git hosting, Auth, and Network policy bullets (no mention of the removed sign-in, Device Flow, or `git credential`); the five `child-process-chokepoint` files against `rule-packs/architecture.json` (match); `test/architecture/no-shell-out.test.ts` and `no-credential-leak.test.ts` exist; `StoredCredentialRejectedError` and `redactShownText` exist; `NETWORK_SEAMS` 19.
- Corrections: added a GitHub transport bullet (ssh probe, retry over the other transport, `ssh -G` and `ls-remote --get-url` reads, the ssh settings that skip the probe, SSH-by-default tag reads, HTTPS preference and base override) from NFR-5 as amended by D-SG-18, D-SG-20, D-SG-24; analysis date and footer set to 2026-11-30.

## Acceptance results (re-run after Task 3)

- Dated 2026-11-30: 7 of 7 docs (plan EXPECT 7).
- Footers `analysis: 2026-11-30`: 5 of 5 (ARCHITECTURE, CONVENTIONS, STACK, STRUCTURE, TESTING).
- Deleted names (`device flow`, `github-auth.ts`, `auth-registry.ts`, `git-credential.ts`, `git-auth-callbacks`, `stored credentials only`, `simple-get`, `listServerRefs`): 0 (EXPECT 0).
- The phrase "the 19 files in `NETWORK_SEAMS`": 1 in ARCHITECTURE.md; `eslint.config.js` lists 19 entries (EXPECT 1).
- `fallow-ignore` total in the tree 54, CONVENTIONS "exactly **54**" (equal).
- STACK greps: `GIT_SSH_COMMAND` 1, `end-of-options` 1, date 1, footer 1. STRUCTURE/TESTING greps: `ssh-git-host` 1 (STRUCTURE), `hermetic-git-environment.test.ts` 2, `system-git-ops.ts` 2, `https-git-host` 2 (TESTING), both dated.
- Pre-commit (`SKIP=npm-check`, text hooks, gitlint, trufflehog) passed for every commit.

## Decisions Made

- Corrected drift that predates this milestone (counts, versions, a moved file, one stale concern) in the same pass, because the plan's success truth is that every count a doc names matches the tree. Each is listed above.
- Left the frontmatter `last_mapped_commit` and `last_mapped_at` (2026-10-05) of STRUCTURE.md, TESTING.md, CONCERNS.md, and INTEGRATIONS.md unchanged: this pass is a check, not a re-map (D-CLS-13), and those fields name the commit a full map was taken at.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Doc statements that did not match the tree, beyond the milestone's own changes**
- **Found during:** Tasks 1 to 3
- **Issue:** Versions, counts, a moved policy file, a removed fixtures directory, a changed fallow production setting, and a `runPhases` call-site count in the docs differed from the tree. The plan's truth "every count a doc names matches the tree" covers them.
- **Fix:** Corrected each from a measurement in the same task (listed per doc above).
- **Files modified:** all seven docs
- **Verification:** the acceptance commands above
- **Committed in:** `54679d5`, `42e2f6d`, `08c8bf0`

**2. [Rule 1 - Bug] The plan's module count was ten; the tree has 18**
- **Found during:** Task 2
- **Issue:** `git diff --name-only --diff-filter=A 2204054 HEAD` lists 18 added production files at this base, not the ten the plan measured at `0a9dff0`. Eight were already named in STRUCTURE.md from earlier phases.
- **Fix:** Verified all 18 by basename; added the ten the plan names plus the milestone's other additions to the Contains lines, so the plan's acceptance loop prints 0.
- **Committed in:** `42e2f6d`

**3. [Commit message] Task 1 title shortened to fit gitlint's 72-character limit**
- The first attempt was rejected by the gitlint hook (74 characters). The title became `docs(codebase): add the ssh settings and git version note to the stack`. No code changed.

---

**Total deviations:** 2 auto-fixed (both Rule 1) and 1 commit-message fix
**Impact on plan:** Documentation only. No scope creep beyond making the named counts true.

## Issues Encountered

None that blocked a task. The harness refuses git commands whose text names several commands or names `git` inside a longer command, so the checks that needed a loop ran from small scripts in the scratch directory.

## Deferred Issues (out of scope, not fixed)

- STACK.md Key Dependencies does not list `acorn`, `semver`, and `strip-json-comments`, which `package.json` has under `dependencies` (not caused by this milestone).
- STRUCTURE.md's `platform/`, `shared/`, `orchestrators/`, and `domain/` Contains lines do not name every module in those directories (for example `platform/hosted-manifest-fetch.ts`, `platform/package-manager.ts`, `domain/user-config.ts`); a full re-map is out of scope (D-CLS-13). Run `/gsd-map-codebase` for a full refresh.

## User Setup Required

None - no external service configuration required.

## Orchestrator actions

None required by this plan: it asks for no `gsd-tools windows append`. The orchestrator owns the STATE.md, ROADMAP.md, and `.planning/WINDOWS.md` writes after the wave merges. If the orchestrator wants the two deferred items above in the ledger, it can append them with the milestone prefix that `AGENTS.md` requires.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

Threat register: T-08-09 (every count measured from the tree in the task that wrote it, every added module taken from the git diff of the milestone, each check and correction listed above) and T-08-SC (no package added, removed, or upgraded; `package.json` and `package-lock.json` untouched) are both mitigated.

## Next Phase Readiness

The seven codebase docs describe the system git transport and its test harness. The phase gate runs `npm run check` (none of these files is a build input).

## Self-Check: PASSED

- Files: all seven `.planning/codebase/*.md` files exist and are modified.
- Commits `54679d5`, `42e2f6d`, and `08c8bf0` are ancestors of HEAD (measured count from `c0cd085` is 3).
- Plan acceptance and verification commands re-run after the last commit; results above.

---
*Phase: 08-close*
*Completed: 2026-11-30*
