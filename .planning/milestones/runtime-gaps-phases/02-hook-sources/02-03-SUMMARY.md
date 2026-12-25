---
phase: 02-hook-sources
plan: 03
subsystem: hooks
status: complete
tags: [hooks, router, staged-copy, install, enable, update, plugin-json, inline-hooks]
requires:
  - phase: 02-hook-sources
    provides: "02-01: hooksValue on the materializable arms, staged by install, update, and reinstall; 02-02: info no longer reads hooksConfigPath"
provides:
  - "orchestrators/plugin/shared.ts: stagedHooksPath, the checked path <hooksDir>/<plugin>/hooks.json (HSRC-05, NFR-10)"
  - "Install, enable, and update fill the hook router after the state commit from the staged copy, so a plugin's inline plugin.json hooks run in the same session (HSRC-05)"
  - "hasStagedHooks on HydratableMember, CascadeMemberOutcome, and EnableCascadeHydratableMember"
  - "hooksConfigPath and the composer's standardFileRead are gone; hooksValue is the one signal that a plugin has hooks"
  - "features/hook/sources.feature: three same-session scenarios (install, enable, update)"
affects: [02-04, 02-05, 02-06]
tech-stack:
  added: []
  patterns:
    - "Every router fill after a command reads the staged copy under the command's own scope, as the load does"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/hooks-composition.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
    - features/hook/sources.feature
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/domain/hooks-composition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
    - test/architecture/hooks-foundation.test.ts
key-decisions:
  - "Install, enable, and update fill the hook router from the staged copy <hooksDir>/<plugin>/hooks.json through stagedHooksPath, which checks the name (assertSafeName) and the path (assertPathInside), never from the plugin's own hooks file (HSRC-05, NFR-10)"
  - "Each router fill builds the staged-copy path inside its post-save try block, so a refused path is a debug line and never fails the command that committed the state"
  - "hooksConfigPath is removed; hooksValue is the one signal that a plugin has hooks"
requirements-completed: [HSRC-05]
duration: 37 min
completed: 2026-12-15
estimate:
  tokens: 85000
  tasks: 3
actuals:
  tokens: 15900
  tasks: 3
  commits: 3
plan_head_before: cec7a049c064c5b27d1cc5bce051bfdd2d5cc678
plan_head_after: 7a18bdd1bf90850dbdad0cd33eee99778cee397e
coverage:
  - id: D1
    description: "A plugin installed in this session runs the hooks its plugin.json declares inline, with no reload"
    requirement: HSRC-05
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/shared.test.ts#HSRC-05: names the plugin's staged hooks copy under the scope's hooks directory"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts#HSRC-05: an install fills the router from the staged copy of each member that staged hooks"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-results.test.ts#HSRC-05: marks a re-materialized dependency whose plugin.json declares hooks inline as one that staged hooks"
        status: pass
      - kind: other
        ref: "npm run test:coverage:direct for shared, install-flow-ledger, install-flow-results, install-cascade"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'A plugin installed in this session runs the hooks its plugin.json declares inline'"
        status: pass
    human_judgment: false
  - id: D2
    description: "Enable and update fill the router from the staged copy, so inline hooks run in the same session"
    requirement: HSRC-05
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts#HSRC-05: an enabled plugin's inline plugin.json hooks reach the routing cache from its staged copy with no /reload"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts#HSRC-05: a re-enabled member's inline plugin.json hooks reach the routing cache from its staged copy with no /reload"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#HSRC-05: a swap fills the routing cache from the staged copy of the hooks the new plugin.json declares inline"
        status: pass
      - kind: other
        ref: "npm run test:coverage:direct for enable-disable and update-swap; npm run fallow"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Enabling a disabled plugin in this session runs the hooks its plugin.json declares inline'"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Updating a plugin in this session runs the hooks its new plugin.json declares inline'"
        status: pass
    human_judgment: false
  - id: D3
    description: "NFR-10: a staged-copy path from an unsafe name or through an escaping symlink is refused, and a refused fill is a debug line"
    requirement: HSRC-05
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/shared.test.ts#NFR-10: refuses a plugin name that holds a path separator"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/shared.test.ts#NFR-10: refuses a staged copy that a symlink leads out of the hooks directory"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts#NFR-10: a staged copy that a symlink leads out of the hooks directory is a debug line, and the other members still fill"
        status: pass
    human_judgment: false
  - id: D4
    description: "hooksConfigPath no longer exists in extensions/ or test/"
    requirement: HSRC-05
    verification:
      - kind: other
        ref: "git grep hooksConfigPath -- extensions test (no line); npm run check:static"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 03: Router fills read the staged copy Summary

**Install, enable, and update now fill the hook router from the staged copy `<hooksDir>/<plugin>/hooks.json`, through the new `stagedHooksPath`. So a plugin whose `plugin.json` declares hooks inline runs them in the same session, with no reload. `hooksConfigPath` is gone.**

## Performance

- **Duration:** 37 min
- **Started:** 2026-12-15T03:38:28Z
- **Completed:** 2026-12-15T04:15:35Z
- **Tasks:** 3
- **Files modified:** 24

## Accomplishments

- `stagedHooksPath(locations, plugin)` in `orchestrators/plugin/shared.ts` checks the name with `assertSafeName`, joins `<hooksDir>/<plugin>/hooks.json`, and checks the result with `assertPathInside(locations.hooksDir, ...)` (NFR-10).
- `hydrateInstalledHooks` reads the staged copy of each member with `hasStagedHooks` under `locationsFor(scope, cwd)`. The path is built inside the existing try block, so a refused path is a debug line like any other fill failure. `HydratableMember` and `CascadeMemberOutcome` carry `hasStagedHooks`, set to `resolved.hooksValue !== undefined` where each member is built.
- Enable: a fresh enable reads the root's staged copy when its arm carries `hooksValue`. `EnableCascadeHydratableMember` carries `hasStagedHooks`, and `hydrateReEnabledMemberHooks` reads each member's staged copy.
- Update: `refreshHooksCacheAfterUpdate` drops the cached config, then refills it from the staged copy when the new version's arm carries `hooksValue`.
- `hooksConfigPath` is gone from `MaterializableFields`, `HooksResolution`, `recordHooksConfig`, and the resolver's fields. The composer's `standardFileRead` is gone too, because nothing read it after that. The resolver tests now assert the composed `hooksValue` where they asserted the path.
- `features/hook/sources.feature` has three new scenarios: install, enable, and update, each with no reload before the prompt.

## Task Commits

1. **Task 1: A plugin installed in this session runs its inline plugin.json hooks** - `79e9b25f` (fix)
2. **Task 2: Enable and update fill the hook router from the staged copy** - `a471d999` (fix)
3. **Task 3: Remove hooksConfigPath** - `7a18bdd1` (refactor)

## Verification

- RED before each source change. All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`:
  - `02-03-red1.txt`: the install scenario failed at `Then the hooks record these runs:` with no recorded run.
  - `02-03-red2.txt` (enable) and `02-03-red3.txt` (update): both failed at the runs step with no recorded run (`+ []`). I ran them on the HEAD copies of `enable-disable.ts` and `update-swap.ts`, with my edits set aside in the scratch directory and restored after.
  - `02-03-unit-red-enable.txt`: both new enable unit cases fail on the old `enable-disable.ts`. `02-03-unit-red-update.txt`: the new update routing case fails on the old `update-swap.ts`. The drop case passes there too, as a guard should.
- GREEN: `02-03-green1.txt`, `02-03-green2.txt`, `02-03-green3.txt`. Each is 1 scenario passed under the adapter profile.
- Task 1 `<verify>`: all of it passed. The four unit modules passed (505 cases in shared and install-flow-ledger, 170 in results and cascade). Direct coverage passed for the four pairs. The three grep gates, `check:features`, and the title guard passed. The scenario passed. `process.feature` passed under the adapter profile (11 scenarios, 163 steps). Tracer gate: this verify ran on the tree I committed, so Task 2 went ahead.
- Task 2 `<verify>`: all of it passed. The two unit modules passed (584 cases). Direct coverage passed for both pairs. The three grep gates passed. `npm run fallow` passed. `check:features` and both title guards passed. Both scenarios passed. `lifecycle.feature` with `process.feature` passed under the adapter profile (17 scenarios, 259 steps).
- Task 3 `<verify>`: all of it passed. The eleven unit modules passed (1,705 cases). Direct coverage passed for `hooks-composition`, `hooks-resolution`, and `plugin-resolver`. The `hooksConfigPath` gate found no line; `git grep hooksConfigPath -- extensions test features` finds no comment either. `npm run check:static` passed: typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, and check:features.
- Plan verification: `sources.feature` passed under the adapter profile (9 scenarios, 112 steps). `lifecycle.feature` and `process.feature` passed in Task 2. The commit hook's `check:commit` passed on all three commits. `persistence/state-io.ts` is unchanged.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Fill failure must not fail the command] The enable root builds its path after the save**
- **Found during:** Task 2
- **Issue:** The plan has `materializeEnableRoot` set `addRoutesAfterSave.hooksJsonPath` from `stagedHooksPath`. That function runs inside the state lock, before the save. A refused path there would throw and fail the enable, which breaks the must-have "a failure of the fill is a debug line that never fails the command".
- **Fix:** `EnableRouteEffect` no longer holds a path. `addCachedHooks` builds it with `stagedHooksPath(locationsFor(scope, opts.cwd), opts.plugin)` inside its existing post-save try block. `addRoutesAfterSave` is still present exactly when `resolved.hooksValue` is set.
- **Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts`
- **Commit:** `a471d999`

**2. [Plan note] The code-duplication marker of `hydrateReEnabledMemberHooks` is not restored**
- **Found during:** Task 2
- **Issue:** I deleted the marker and ran `npx fallow dupes`. It reported no clone group: the enable loop and the install loop no longer match. The rules allow the marker only above a line that a reviewed group still spans, and no group is left.
- **Fix:** The marker stays deleted. `npm run fallow` passed.
- **Commit:** `a471d999`

**3. [Plan file list] Three listed files needed no change**
- `orchestrators/plugin/info.ts`, `test/orchestrators/plugin/info.test.ts`, and `test/orchestrators/plugin/install-outcome.test.ts` no longer named `hooksConfigPath` when Task 3 started, because 02-02 had already moved them. I changed nothing in them.

**Total deviations:** 1 auto-fixed, plus 2 notes. **Impact:** no production file outside the plan's list changed.

## Questionable decisions

1. **Where the enable root builds its path** (Deviation 1). I build the staged-copy path in the post-save fill and not in `materializeEnableRoot`, so a refused path cannot fail the enable. The other option is the plan's literal form: build it before the save and carry it on `EnableRouteEffect`.
2. **Update uses `args.locations`.** `refreshHooksCacheAfterUpdate` passes the swap's own `args.locations` to `stagedHooksPath`. These are the locations that `commitUpdateHooks` wrote the copy with, for the same scope and cwd. The other option is a fresh `locationsFor(args.scope, args.cwd)`, as install and enable do. Both give the same path.
3. **The update drop case is a guard.** "a swap to a version that declares no hooks drops the plugin's routing entries" passes on the old source too. It proves the behavior that the plan names ("only removes the cached config when it does not"), not the change.
4. **Commit types.** Tasks 1 and 2 are `fix(hooks)`, because inline hooks that need a reload to run are a bug a user sees. Task 3 is `refactor(hooks)`.
5. **Stronger resolver assertions.** Where a resolver test asserted `hooksConfigPath`, it now asserts the events (or, for the matcher mix, the matchers) of `hooksValue`. The other option is to only drop the line.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 02-04. Every router fill after a command reads the staged copy, and `hooksValue` is the only hooks signal on the resolver arms.

## Self-Check: PASSED

- Files found: this SUMMARY, `features/hook/sources.feature`, `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts`.
- Commits found in HEAD: `79e9b25f`, `a471d999`, `7a18bdd1`. No commit deletes a file.
