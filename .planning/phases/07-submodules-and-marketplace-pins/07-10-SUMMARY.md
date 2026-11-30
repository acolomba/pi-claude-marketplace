---
phase: 07-submodules-and-marketplace-pins
plan: 10
subsystem: git
tags: [system-git, submodules, marketplace-add, marketplace-update, d-sg-39, network-seams]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-03)
    provides: "GitOps.updateSubmodules (network lane, select, literal pathspecs) and GitOps.listIndexEntries"
  - phase: 07-submodules-and-marketplace-pins (07-07)
    provides: "checkSubmoduleCommits, the submodule commit check run after a fill"
  - phase: 07-submodules-and-marketplace-pins (07-08)
    provides: "GitOps.readSubmodulePaths, which rejects when HEAD holds no .gitmodules"
  - phase: 07-submodules-and-marketplace-pins (07-09)
    provides: "protocol-refused -> unsupported source, and the submodule fixture writer"
provides:
  - "domain/submodule-selection.ts: selectMarketplaceSubmodules, the pure D-SG-39 rule (upstream Pvi, i9e, Ivi, and the 10,000-path and 24,000-character caps)"
  - "orchestrators/marketplace/submodule-step.ts: runMarketplaceSubmoduleStep, in NETWORK_SEAMS and CREDENTIAL_LEAK_TARGETS"
  - "cloneMarketplaceCheckout runs the step after either clone shape, inside each transport attempt"
  - "classifyGitFailure gives a submodule fill's HTTP status no frame on the caller's URL"
  - "harness: writeMarketplaceSubmodule, assertPushedSubmodule (moved to features/lib), and three marketplace submodule steps"
  - "features/marketplace/submodules.feature (6 scenarios)"
affects: [07-11 root-plugin and tracked-link rules (extend selectedPaths), 07-14 decision records (D-SG-39 row)]

actuals:
  tokens: 21000
  tasks: 2
  commits: 2

plan_head_before: 039ebe1743a4e4daa4d65ff4ab0f39a0d7f39724
plan_head_after: 66b14f35e54bfa1cbfe4684d6c28b54d399e1646
plan_base: 039ebe1743a4e4daa4d65ff4ab0f39a0d7f39724

tech-stack:
  added: []
  patterns:
    - "A pure selection rule in domain/ with the reads in an orchestrator step, so the caps and fallbacks get exhaustive unit tables"
    - "A selection that returns `paths | \"all\"` is built from a helper that returns `paths | undefined`, so sonarjs/function-return-type holds"
    - "A git marketplace keeps an empty directory at each gitlink path, so a later `git add -A` publish keeps the gitlink"

key-files:
  created:
    - extensions/pi-claude-marketplace/domain/submodule-selection.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/submodule-step.ts
    - test/domain/submodule-selection.test.ts
    - test/orchestrators/marketplace/submodule-step.test.ts
    - features/marketplace/submodules.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-shape.ts
    - extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts
    - eslint.config.js
    - test/orchestrators/marketplace/clone-shape.test.ts
    - test/shared/git-failure-classifiers.test.ts
    - test/architecture/gate-targets.ts
    - test/architecture/no-credential-leak.test.ts
    - features/lib/git-submodules.ts
    - features/step_definitions/marketplace/publishing.steps.ts
    - features/step_definitions/plugin/publishing.steps.ts

key-decisions:
  - "The step was ported from the 2.1.332 strings dump (`Xxo`, `Aki`, `Pki`, `$ki`, `N4e`), which matches the research names H1o, xvi, Pvi, Ivi, and i9e"
  - "A .gitmodules that records no path runs no other git and writes no debug line, as upstream returns before its log line; an empty intersection logs `0 submodules recorded, fetching 0`"
  - "An unreadable .gitmodules or index logs `an unknown number of submodules recorded, fetching all`, upstream's wording for an unknown count"
  - "The 10,000 plugin-path cap is ported too: upstream `Pki` applies it to the plain plugin paths before any root-plugin handling"
  - "Upstream's `Aqn` applies a manifest's `metadata.pluginRoot` to the plugin sources first. Pi's manifest has no such field, so the rule reads each source as written. Recorded in the module header, for 07-14"
  - "Only a GitCommandError of a git read selects every submodule; any other error, such as an abort, propagates"
  - "The manifest read refuses links and paths through a file (assertPathInside), opens with O_NOFOLLOW, checks the open file is regular and at most 5 MiB, and reads only the size it reported. Any failure reads as unreadable"
  - "A failed marketplace update whose submodule answered 404 reads `network error` under UPD-11's refresh rule, with the plain `Failed to update marketplace \"tools\".` frame"

patterns-established:
  - "assertPushedSubmodule lives in features/lib/git-submodules.ts and serves the plugin and the marketplace publishing steps"

requirements-completed: [SG-SUB-02]

coverage:
  - id: D1
    description: "The pure selection rule: path normalization, the both-way prefix match without case, the lenient manifest read, root plugins, the 10,000-path and 24,000-character caps, and every-submodule fallbacks"
    requirement: SG-SUB-02
    verification:
      - kind: unit
        ref: "test/domain/submodule-selection.test.ts (31 cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The step: no .gitmodules runs no git; a non-regular .gitmodules, a failed lstat, a failed path or index read, and an unreadable, linked, misplaced, or oversized manifest select every submodule; the intersection with gitlinks; the fill's arguments and auth; the commit check only after a successful fill; real system git fetches only the plugin's submodule"
    requirement: SG-SUB-02
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/submodule-step.test.ts (20 cases)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/clone-shape.test.ts#D-SG-39 (3 cases)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Adding a url or github marketplace fetches the marketplace and its plugin's submodule repository, never the other submodule, then the plugin installs and offers its skill"
    requirement: SG-SUB-02
    verification:
      - kind: e2e
        ref: "features/marketplace/submodules.feature#Adding a marketplace fetches only the submodule that holds its plugin"
        status: pass
      - kind: e2e
        ref: "features/marketplace/submodules.feature#Adding a github marketplace fetches only the submodule that holds its plugin and names its clone transport"
        status: pass
    human_judgment: false
  - id: D4
    description: "An update selects again (the moved plugin's submodule is fetched and installs); a missing submodule repository fails an add with no record and no checkout, and fails an update that keeps the checkout; a local-path submodule URL reads unsupported source on the add's own row"
    requirement: SG-SUB-02
    verification:
      - kind: e2e
        ref: "features/marketplace/submodules.feature (4 scenarios)"
        status: pass
      - kind: unit
        ref: "test/shared/git-failure-classifiers.test.ts#D-SG-39 (2 cases)"
        status: pass
      - kind: unit
        ref: "test/architecture/no-credential-leak.test.ts#AUTH-09 / D-SG-39"
        status: pass
    human_judgment: false

duration: 44min
completed: 2026-11-30
status: complete
---

# Phase 7 Plan 10: Marketplace Submodule Selection Summary

**A marketplace clone now fetches only the submodules that hold its plugin files, as Claude Code 2.1.295 and later do (D-SG-39). After either clone shape, and inside each transport attempt, the step does these things:**

1. It reads the paths that the committed `.gitmodules` records.
2. It keeps the paths that the index holds as gitlinks.
3. It asks a pure rule which of those paths a `./` plugin path of `marketplace.json` touches.
4. It runs one `submodule update --init --recursive --depth 1 -- <paths>`. For every submodule it runs `-c submodule.active=.` with no paths instead.
5. It runs the submodule commit check.

**A failed fill fails the attempt. An add then records nothing, and an update keeps its checkout.**

PLAN_BASE=039ebe1743a4e4daa4d65ff4ab0f39a0d7f39724

## Performance

- **Duration:** about 44 min
- **Started:** 2026-11-30T03:08:52Z
- **Completed:** 2026-11-30T03:52:30Z
- **Tasks:** 2
- **Files:** 15 (5 created, 10 modified)

## Accomplishments

- `domain/submodule-selection.ts` is pure and imports `node:path` only. It exports only `selectMarketplaceSubmodules`.
  - Its private helpers are `normalizedPluginPath` (upstream `i9e`), `pluginPathOf`, `manifestPluginPaths` (upstream `Pvi`), and `submodulesHolding` (upstream `Ivi`).
  - The manifest read is lenient. It needs an object with a `plugins` array. Of each entry it reads only a string `source`. `.` is the root. A `./` source is normalized, and a path that climbs out with `..` is dropped. Any other spelling adds nothing.
  - The rule answers `"all"` when the manifest is unreadable, when it is not an object, when it has no `plugins` array, when it names more than 10,000 paths, or when it has a root plugin. 07-11 ports the root plugin's checks. It also answers `"all"` when the selected paths, joined by spaces, pass 24,000 characters.
- `orchestrators/marketplace/submodule-step.ts`:
  - The step `lstat`s `.gitmodules`. When it is absent, the step runs no git. When it is not a regular file, every submodule is selected.
  - It then runs `readSubmodulePaths`, then `listIndexEntries` (mode `160000`), and intersects the two in recorded order. A `GitCommandError` from either read selects every submodule.
  - It reads the manifest under T-07-24's guard and calls the pure rule.
  - It writes one debug line: `marketplace clone: <n|an unknown number of> submodules recorded, fetching <m|all>`.
  - Then come the network `updateSubmodules` with the attempt's auth bundle and `checkSubmoduleCommits`.
  - The module is listed in `NETWORK_SEAMS`, between `shared.ts` and `update.ts`, with the comment `D-SG-39: selects and fetches a marketplace clone's plugin submodules through gitOps.` Its header carries the sparse note and the gate placement.
- `clone-shape.ts`: `cloneMarketplaceCheckout` is now `clonePlain` or `clonePinned`, followed by `runMarketplaceSubmoduleStep`. Its header and JSDoc say why the step reaches every add, update, autoupdate pass, PUP-2 sync, and apply or import add. A refused commit runs no step.
- `shared/git-failure-classifiers.ts` has a new helper, `framedUrl`. A `GitCommandError` whose operation is `submodule update` gets no `{status} on {url}` frame. Its status came from a submodule's remote, not from the URL the caller names. See Deviation 1.
- `test/architecture`:
  - The step is appended last to `CREDENTIAL_LEAK_TARGETS` and to `DECLARED_MODULE_ORDER`.
  - The 07-07 scan became `assertNoCredentialInAnyLiteral(file)`, and both modules use it.
  - The scan fails when a module writes no debug-log template literal (D-07-03).
- Harness:
  - `features/lib/git-submodules.ts` now has `commitSubmodule` (factored out of `writeSubmodule`), `writeMarketplaceSubmodule`, and `assertPushedSubmodule`. `assertPushedSubmodule` moved here from the plugin steps.
  - `writeMarketplaceSubmodule` keeps an empty directory at the gitlink path, so a later `git add -A` publish keeps the gitlink.
  - The three new marketplace steps are: `the marketplace {string} holds the git repository {string} as a submodule at {string}`, the same step with `, named by its absolute path`, and `the marketplace {string} holds a submodule at {string} from the git repository {string}, which the git host does not have`.

## Request tables each scenario pins

| Scenario | Result | Requests the git host saw |
|---|---|---|
| add, url marketplace, `./plugins/alpha` in submodule `alpha`, beside `vendor/big` | added; `alpha@tools` 1.0.0 installs; `/skill:alpha-skill` offered | tools: GET info/refs, POST, POST; alpha: GET info/refs, POST, POST (nothing for `big`) |
| add, github marketplace, same layout | added, via-https `https://github.com/acme/tools.git`; same install and skill | the same six rows |
| update after the manifest moves `demo` from `plugins/old` to `plugins/new` | updated; `demo@tools` installs at 2.0.0 | tools: GET, POST (freshness); tools: GET, POST, POST (re-clone); new: GET, POST, POST (nothing for `old`) |
| add, submodule from a repository the host lacks | failed, `source missing`; no checkout, no git clones, no `claude-plugins.json` | tools: GET, POST, POST; missing: GET info/refs 404 twice (git's retry) |
| add, submodule URL is the absolute path of a bare repository | failed, `unsupported source`; no checkout, no git clones, no `claude-plugins.json` | tools: GET, POST, POST |
| update to a revision whose selected submodule `gone` is missing | failed, `network error`; `alpha@tools` still installs from the kept checkout, with no request | tools: GET, POST; tools: GET, POST, POST; alpha: GET, POST, POST; gone: GET info/refs 404 twice |

The three cause chains come from the first green run:

- `git submodule update failed: repository-not-found, exit code 1, git printed: plugins/demo'; Cloning into 'demo'...; fatal: repository 'https://{git host}/acme/missing.git/' not found; ...`
- `git submodule update failed: protocol-refused, exit code 1, git printed: Submodule 'plugins/demo' (demo.git) registered ...; fatal: transport 'file' not allowed; ...`
- `Failed to update marketplace "tools"., git submodule update failed: repository-not-found, exit code 1, git printed: ; Cloning into 'alpha'...; Cloning into 'gone'...; ...`

None has a remedy. Like the 07-09 rows, the pinned windows assume the git host's port has 5 digits, which a Linux ephemeral port has.

## Task Commits

1. **Task 1: Adding a marketplace fetches only the submodule that holds its plugin (tracer)** - `a8aa4e5` (feat)
2. **Task 2: Update reselects; a failed step fails the add and keeps the old checkout** - `66b14f3` (test; it also holds the Rule 1 classifier fix, see Deviation 1)

After Task 1, the tracer gate re-ran both of its verify commands: 394 unit tests, and the 2 submodules scenarios. Both passed before Task 2 began.

## TDD evidence (RED run locally, then RED and GREEN committed together)

The commit hook runs typecheck and every architecture test, so a commit that holds only failing tests cannot pass it.

- **Task 1 scenario RED:** I took the step out of `cloneMarketplaceCheckout` temporarily. `cuke.sh adapter features/marketplace/submodules.feature` then gave `2 scenarios (2 failed)` at `Then the git host receives these requests`: the expected `/acme/alpha.git/...` rows were missing. With the call restored, 2 of 2 passed.
- **Task 1 unit RED:** `submodule-selection.test.ts` and `submodule-step.test.ts` import modules that did not exist before this plan. The three D-SG-39 cases in `clone-shape.test.ts` expect `readSubmodulePaths`, `listIndexEntries`, and `updateSubmodules` calls, which the old shape never made.
- **Classifier fix RED:** `framedUrl` was disabled temporarily. `unit.sh test/shared/git-failure-classifiers.test.ts` then gave `ℹ tests 139`, `ℹ fail 2`, the two `D-SG-39: frames nothing for a submodule fill's ...` cases. With the fix, 139 of 139 passed. The scenario showed the same fault first: the update row read `404 on https://{git host}/acme/tools.git, git submodule update failed: ...`.

## Verification

- `unit.sh test/domain/submodule-selection.test.ts test/orchestrators/marketplace/submodule-step.test.ts test/orchestrators/marketplace/clone-shape.test.ts test/orchestrators/marketplace/add.test.ts test/orchestrators/marketplace/clone-swap.test.ts`: 394 pass.
- `unit.sh test/architecture/no-credential-leak.test.ts`: 121 pass.
- `unit.sh test/shared/git-failure-classifiers.test.ts`: 139 pass.
- `cuke.sh adapter features/marketplace/submodules.feature`: 6 scenarios, 97 steps pass.
- `cuke.sh adapter features/marketplace features/plugin/update.feature features/plugin/submodules.feature`: 673 scenarios pass.
- `cuke.sh adapter features/plugin`: 977 scenarios pass. No baseline failure occurred in these directories, and no existing row changed. A marketplace without `.gitmodules` sends the requests it sent before.
- `npm run --silent test:coverage:direct -- --base 039ebe1743a4e4daa4d65ff4ab0f39a0d7f39724`: exit 0. The three new or changed source pairs and the classifier pair are at 100%.
- `npm run --silent check:features`: exit 0.
- The commit hook (`check:static` with both complexity gates, `test:unpaired`, and the staged pairs' direct coverage) passed on both commits. Task 2's run covered every pair, because it staged `test/architecture/gate-targets.ts`.
- Acceptance greps:
  - `orchestrators/marketplace/submodule-step.ts` appears once in `eslint.config.js` (0 before) and once in `test/architecture/gate-targets.ts` (0 before).
  - `runMarketplaceSubmoduleStep` appears 3 times in `clone-shape.ts` (0 before).
  - `Feature: Marketplace submodules` appears once in the feature, which did not exist before.
  - `unsupported source` appears once in the feature, which did not exist before.
- Not run: the full `npm run check`, which the wave gate runs, and the builtin cucumber profile. The new scenarios carry no MCP tag, so that profile runs none of them.

## Decisions Made

See `key-decisions` in the frontmatter. 07-14 records them in the D-SG-39 row.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A submodule fill's HTTP status framed the marketplace's URL**
- **Found during:** Task 2, in the update scenario's first run.
- **Issue:** `classifyGitFailure` framed every classified HTTP status on the caller's `remoteUrl`. A fill whose submodule answered 404 made the update's cause chain start `404 on https://{git host}/acme/tools.git`, but the marketplace URL had answered 200.
- **Fix:** A new helper, `framedUrl`, passes no URL for a `GitCommandError` whose operation is `submodule update`. The reason is unchanged: `network error` under UPD-11's refresh rule, `source missing` under the add rule. The update row's first frame is now `Failed to update marketplace "tools".`.
- **Files modified:** `extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts`, `test/shared/git-failure-classifiers.test.ts`.
- **Committed in:** `66b14f3`. That commit's type is `test`, but it also holds this source fix. The commit skill forbids `--amend`, so the type stayed.

**2. [Rule 3 - Blocking] The scenario split follows the result tables**
- **Found during:** Task 1.
- **Issue:** A github add row carries `clone note` and `clone url` columns, and a url add row has neither. So one Outline over both kinds cannot compare the marketplaces table, and a row that no step compares fails the scenario.
- **Fix:** Two single-kind Outlines (`@url` and `@github` Examples blocks), as `commit-pins.feature` already does. Each kind keeps its own request table.
- **Committed in:** `a8aa4e5`.

**3. [Rule 3 - Blocking] Lint forms**
- **Issue:** `sonarjs/super-linear-regex` flagged `/^\/+|\/+$/g`, and `sonarjs/function-return-type` flagged the `paths | "all"` returns.
- **Fix:** `path.posix.normalize` leaves at most one slash at each end, so `/^\/|\/$/g` gives the same result. The selection returns `selectedPaths(input) ?? "all"`.
- **Committed in:** `a8aa4e5`.

**4. [Scope note] `assertPushedSubmodule` moved to `features/lib/git-submodules.ts`**
- `features/step_definitions/plugin/publishing.steps.ts` is not in the plan's file list. The move keeps the plugin and marketplace steps from carrying a duplicated clone group, which fallow would report.

**5. [Scope note] The redundant folder check was dropped**
- The plan says the manifest read "refuses a path through a non-directory". `assertPathInside` already rethrows the `ENOTDIR` of a path through a file, and `open` would fail the same way. So a separate `lstat`-is-directory check could never run, and it was removed to keep 100% branch coverage. The unit case "a manifest that sits under a file" proves the behavior.

---

**Total deviations:** 5 (1 bug fix, 2 blocking, 2 scope notes).
**Impact on plan:** The behavior is as planned. Deviation 1 corrects text that the new step made reachable.

## Issues Encountered

- The worktree harness refuses commands that name git in compound forms, or paths that contain `git`. Scripts in the scratch directory ran the work: `unit.sh`, `cuke.sh`, `pair.sh`, `lcov.sh`, `lint.sh`, `npmrun.sh`, `precommit.sh`, `commit.sh`, and `commitlist.sh` with file lists.
- During Task 2's first commit attempt, the all-pairs hook run failed one unrelated case: `test/platform/git-process.test.ts` "D-SG-38: leaves a remote helper that the user's protocol list leaves out to the config, as upstream does". The exit code was `null` where 128 was expected, so git was likely killed under load. The case passed 3 of 3 times alone, and the retried commit passed the hook. It is noted here as a possible flake under parallel load. This plan did not touch `git-process.ts`.

## Known Stubs

None.

## Threat Flags

None. No security-relevant surface outside the plan's `<threat_model>` was introduced.

T-07-24: the manifest read goes through `assertPathInside`, `O_NOFOLLOW`, a check that the open file is regular, and the 5 MiB cap. Each failure reads as unreadable and selects every submodule. T-07-25: the 5 MiB, 10,000-path, and 24,000-character caps, `--depth 1`, and the per-command git limit. T-07-26: the paths go after `--` under 07-03's literal pathspecs. T-07-SC: no package was added, removed, or upgraded.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`.

## User Setup Required

None.

## Next Phase Readiness

- 07-11 adds the root-plugin checks (`SKILL.md`, the component directories, the `Cvi` paths, the grep) and the tracked-link rule to `selectedPaths`. The root branch now answers `undefined` (every submodule).
- 07-14 records D-SG-39, with the `metadata.pluginRoot` note, the debug-line wording, the 10,000-path cap, and Deviation 1's frame rule.

## Self-Check: PASSED

- Every created file exists. Commits `a8aa4e5` and `66b14f3` are ancestors of HEAD.
- `git rev-list --count 039ebe1..66b14f3` = 2.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-30*
