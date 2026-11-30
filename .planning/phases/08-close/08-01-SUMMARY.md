---
phase: 08-close
plan: 01
subsystem: git-transport
tags: [system-git, close, isomorphic-git, sg-cls-01, d-sg-01, comments, docs]

requires:
  - phase: 08-close
    provides: "plan 08-02 comment-only edits, already merged into the base"
provides:
  - "the SG-CLS-01 proof, recorded with each command's output and the commit it ran on"
  - "the listRemotes test comment and the resolveRemoteRef doc comment written for system git"
  - "a Since-the-baseline note in three competitive analyses and a reversal pointer in pi-plugins.md"
affects: [08-close verification, milestone audit]

plan_base: c0cd085f8070a51b88cfd42b37cc15e875f3c180
plan_head_before: c0cd085f8070a51b88cfd42b37cc15e875f3c180
plan_head_after: 3c786a2fd2092379450433d6bfbc91ff41fd74f5

actuals:
  tokens: 700
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - test/platform/git.test.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - docs/competitive-analysis/pi-plugins.md
    - docs/competitive-analysis/zmarketplace.md
    - docs/competitive-analysis/asermax-pi-cc-plugins.md

key-decisions:
  - "The competitive analyses keep their v0.13.0 snapshot text. A dated-in-place Since-the-baseline bullet under each Baseline line records what changed, instead of rewriting the analysis (planner's choice recorded here, as the plan asks)."

requirements-completed: [SG-CLS-01]

duration: 25min
completed: 2026-11-30
status: complete
---

# Phase 08-close Plan 01: SG-CLS-01 proof and stale isomorphic-git comments Summary

**SG-CLS-01 proven on the tree with raw command output, two code-tree comments rewritten for system git (no code line changed), and three competitive analyses marked as v0.13.0 snapshots with a note that the extension now runs system git, SSH, and submodules.**

## Performance

- **Duration:** about 25 min
- **Started:** 2026-11-30T10:37:00Z (approx.)
- **Completed:** 2026-11-30T11:03:00Z (approx.)
- **Tasks:** 2
- **Files modified:** 5

## Accomplishments

- SG-CLS-01 holds and is on record below (D-CLS-02). The `isomorphic-git-chokepoint` rule stays a total ban (D-CLS-01); `rule-packs/architecture.json` was not edited.
- `test/platform/git.test.ts` names `isomorphic-git` once, in the `copyOfOldClone` comment (D-SG-11). The `listRemotes` comment now says how the wrapper tells `not-a-repo` from `no-origin` with system git.
- The `GitOps.resolveRemoteRef` doc comment in `orchestrators/marketplace/shared.ts` describes one `ls-remote`, git's own credential helpers (D-SG-27), and the host-bound `auth` bundle (`StoredCredentialRejectedError`, GAUTH-03, GAUTH-04). It no longer names `listServerRefs`.
- Each of the three competitive analyses carries a `**Since the baseline:**` bullet right under its Baseline line, with the same wording. `pi-plugins.md` also has one sentence after its "deliberate trade" caution that points to the reversal (D-SG-01).

## SG-CLS-01 proof

`PLAN_BASE=c0cd085f8070a51b88cfd42b37cc15e875f3c180` (the worktree base). Every command below ran at the repository root of the worktree, on commit `c0cd085f8070a51b88cfd42b37cc15e875f3c180`. Nothing under `extensions/`, `scripts/`, `features/`, `package.json`, or `package-lock.json` differs between that commit and `3c786a2`, except the two comment edits of Task 1. The acceptance greps (A1 to A4) were run again on the edited tree and gave the same answers.

```text
$ grep -c isomorphic-git package.json package-lock.json
package.json:0
package-lock.json:0
exit=1                      # grep exits 1 when a file has no match; both counts are 0

$ test ! -e node_modules/isomorphic-git
exit=0                      # the directory does not exist

$ rg -n "['\"]isomorphic-git(/[^'\"]*)?['\"]" extensions test scripts features
(no output)
exit=1                      # no match: no static import, re-export, dynamic import, or require names the package or a subpath

$ npx fallow dead-code --trace-dependency isomorphic-git
loaded config: .../.fallowrc.json

  UNUSED isomorphic-git (0 import(s))

exit=0

$ npx fallow dead-code --trace-dependency isomorphic-git --format json
{"kind":"trace","package_name":"isomorphic-git","imported_by":[],"type_only_imported_by":[],"used_in_scripts":false,"is_used":false,"import_count":0,...}
exit=0

$ node -e '<read rule-packs/architecture.json, find id isomorphic-git-chokepoint>'
{"id":"isomorphic-git-chokepoint","kind":"banned-import","specifiers":["isomorphic-git"],"files":["extensions/pi-claude-marketplace/**"],"message":"D-SG-01, SG-TRN-01: every git operation runs system git, so no extension file imports isomorphic-git. Reach git through platform/git.ts and the GitOps seam in orchestrators/marketplace/shared.ts."}
has exclude: false
exit=0

$ npx fallow rule-pack test
loaded config: .../.fallowrc.json
no findings:
  error  architecture/no-stdio  banned-call
  error  architecture/no-console  banned-call
  error  architecture/migrate-console-warn-only  banned-call
  error  architecture/debug-log-console-error-only  banned-call
  error  architecture/notify-chokepoint  banned-call
  error  architecture/pi-peer-chokepoint  banned-import
  error  architecture/isomorphic-git-chokepoint  banned-import
  error  architecture/child-process-chokepoint  banned-import
  error  architecture/proper-lockfile-chokepoint  banned-import
  error  architecture/write-file-atomic-chokepoint  banned-import
  error  architecture/no-network-modules  banned-import
  error  architecture/fetch-chokepoint  banned-call
exit=0                      # no WARN line for a rule pack (grep -c 'WARN.*rule pack' gave 0), so the rule still matches files
```

All checks pass. SG-CLS-01 is met. The raw output is at `/tmp/claude-0/-home-user-pi-claude-marketplace/f641c099-e3f5-563d-9ac5-9922f1b9e06a/scratchpad/exec-08-01/proof1.out`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Prove SG-CLS-01 and rewrite the two stale code-tree comments** - `b48ccb7` (docs). The commit hook ran `npm run check:commit` and passed.
2. **Task 2: Mark the competitive analyses' git transport claims as the v0.13.0 baseline** - `3c786a2` (docs). Text hooks only; the commit skipped `npm-check` because `docs/` holds no build input.

**Plan metadata:** the SUMMARY commit that follows these two.

## Files Created/Modified

- `test/platform/git.test.ts` - `listRemotes` comment rewritten in the present tense; `(03-EVIDENCE Q5)` dropped from the `copyOfOldClone` comment.
- `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts` - `resolveRemoteRef` doc comment rewritten.
- `docs/competitive-analysis/pi-plugins.md` - Since-the-baseline bullet and the reversal sentence after the Cautions paragraph's "deliberate trade" sentence.
- `docs/competitive-analysis/zmarketplace.md` - Since-the-baseline bullet.
- `docs/competitive-analysis/asermax-pi-cc-plugins.md` - Since-the-baseline bullet.

## isomorphic-git mentions kept, and why

- `test/platform/git.test.ts`, `copyOfOldClone` comment (D-SG-11): it names the clone keys an `isomorphic-git` clone wrote, which the test reproduces. History, not current behavior.
- `test/platform/git.test.ts` lines 84 to 91: the retired branch-listing `@ts-expect-error` checks. They explain removed exports; the plan says to leave them. (The word `isomorphic` is absent there, so the file's `rg -c -i isomorphic` count is 1.)
- `features/lib/git-clones.ts`, `features/step_definitions/marketplace/checkout.steps.ts`, `features/step_definitions/plugin/git-source.steps.ts`: untouched, as the plan prohibits (clones an earlier release made).
- The three competitive analyses: every v0.13.0 snapshot claim about `isomorphic-git`, SSH, and submodules stays. The new bullet says they describe v0.13.0.
- `rule-packs/architecture.json`, `.planning/`, and the CONVENTIONS and STACK maps: the ban and its documentation, untouched.

## Verification run

- Owner tests (`test/platform/git.test.ts`, `test/orchestrators/marketplace/shared.test.ts`) with `GIT_CONFIG_*` unset: 306 tests, 306 pass, 0 fail.
- `npx prettier --check` and `npx eslint --max-warnings 0` on both code files: clean.
- Acceptance greps of Task 1: A1 `0`, A2 exit `1`, A3 `1`, A4 `1`, A5 `1` (was 2), A6 `0` (was 1), A7 `1` (was 0), A8 `0` (was 1), A9 comment-only diff gate `0`. All meet their EXPECT values.
- Acceptance greps of Task 2: three `Since the baseline` counts of `1`, `D-SG-01` in `pi-plugins.md` `2`, `D-SG-36` in `zmarketplace.md` `1`.
- `pre-commit run --files` on all five files: all hooks pass (mdformat and markdownlint made no change).
- Not run: `npm run check` (the orchestrator runs it at the wave gate).

## Decisions Made

- Used a `Since the baseline` bullet instead of rewriting the snapshot claims, as the plan's planner choice allows.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## Orchestrator actions

None. This plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun `<verify>` was left behind. STATE.md, ROADMAP.md, and `.planning/WINDOWS.md` were not touched.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `test/platform/git.test.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts`, and the three `docs/competitive-analysis/*.md` files exist and carry the edits.
- Commits `b48ccb7` and `3c786a2` are ancestors of HEAD; `rev-list --count c0cd085..HEAD` was 2 when this file was written.

---
*Phase: 08-close*
*Completed: 2026-11-30*
