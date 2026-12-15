---
phase: 02-hook-sources
plan: 02
subsystem: hooks
status: complete
tags: [hooks, info, resolver, plugin-json, inline-hooks]
requires:
  - phase: 02-hook-sources
    provides: "02-01: composeHooks, hooksValue on the materializable arms"
provides:
  - "info.ts: the hooks line comes from the arm's hooksValue (supported groups in staged order, then the dropped hooks) or hooksDeclaredEvents (one lenient line per event), with no hooks file read (HSRC-05)"
  - "composeHooks returns declaredEvents; HooksResolution, MaterializableFields, and the unavailable arm carry hooksDeclaredEvents for a plugin whose hooks stage nothing (HSRC-05, D-NSC-01)"
  - "features/hook/sources.feature: three info scenarios of the composed hooks"
affects: [02-03, 02-04, 02-05, 02-06]
tech-stack:
  added: []
  patterns:
    - "info reads the resolver's hook fields; only the stand-in of an unavailable plugin without declared events reads hooks/hooks.json"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/domain/hooks-composition.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
    - features/hook/sources.feature
    - features/hook/configuration.feature
    - test/orchestrators/plugin/info.test.ts
    - test/domain/hooks-composition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
key-decisions:
  - "Info takes the hooks line from the resolver arm: hooksValue gives the strict entries and the dropped ones, hooksDeclaredEvents gives lenient lines, and neither reads a hooks file (HSRC-05)"
  - "The stand-in of an unavailable plugin with no declared events, such as one a malformed source refused, keeps the INFO-05 lenient read of hooks/hooks.json; it is the one display-only reader of that file outside the resolver"
  - "An available plugin with no composed hooks reads no hooks file, so a hooks/hooks.json that is a directory no longer shows {unreadable}"
requirements-completed: [HSRC-05, HSRC-01]
duration: 30 min
completed: 2026-12-15
estimate:
  tokens: 70000
  tasks: 2
actuals:
  tokens: 17100
  tasks: 2
  commits: 2
plan_head_before: 63662121977c7fdb530d2abf0c460f2844803366
plan_head_after: ab08057547a6182c334700cd5a96dd3228d123be
coverage:
  - id: D1
    description: "Info lists the composed hooks of every source, hooks/hooks.json first, then plugin.json, then the dropped hooks, with no hooks file read"
    requirement: HSRC-05
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-05: info takes the hooks line from the resolution and reads the hooks file once"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-05: info lists the groups of hooks/hooks.json before the inline groups of plugin.json"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-05: info lists the supported inline hooks of a partially-available plugin, then the dropped ones"
        status: pass
      - kind: other
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/info.test.ts"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Info on a plugin with hooks in hooks/hooks.json and in plugin.json lists the groups of hooks/hooks.json first'"
        status: pass
    human_judgment: false
  - id: D2
    description: "Info on a plugin whose plugin.json declares hooks inline shows them, and the plugin is available"
    requirement: HSRC-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-05: info lists the inline plugin.json hooks of a plugin with no hooks file in declared order"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Info on a plugin whose plugin.json declares hooks inline names it available with its hooks'"
        status: pass
    human_judgment: false
  - id: D3
    description: "The composer, the resolution, and both arms carry the declared events of a plugin that stages no hook; info shows them as lenient lines with no file read"
    requirement: HSRC-05
    verification:
      - kind: unit
        ref: "test/domain/hooks-composition.test.ts#HSRC-05: lists the declared events in composed order, without a blank key or an empty group list"
        status: pass
      - kind: unit
        ref: "test/domain/plugin-resolver.test.ts#HSRC-05 / D-NSC-01: a plugin whose only hooks all drop resolves unavailable with its declared events"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HSRC-05: info lists the declared events of a plugin whose inline hooks stage nothing, with no hooks file read"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#INFO-05: info reads hooks/hooks.json leniently for a plugin that a malformed plugin.json makes unavailable"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Info on a plugin whose plugin.json declares only a prompt hook on SessionStart shows the event'"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 02: Info reads the composed hooks Summary

**`info` now takes a plugin's hooks line from the resolver arm. It lists the hooks of `hooks/hooks.json` and of `plugin.json` in staged order, and the declared events of a plugin whose hooks stage nothing, without opening a hooks file.**

## Performance

- **Duration:** 30 min
- **Started:** 2026-12-15T02:32:58Z
- **Completed:** 2026-12-15T03:02:53Z
- **Tasks:** 2
- **Files modified:** 12

## Accomplishments

- `hookSummaryEntriesOf` in `info.ts` picks the hooks line. With `hooksValue`, it projects the supported groups and then the dropped hooks. With `hooksDeclaredEvents`, it gives one lenient line per event. Only a stand-in that carries `lenientHooksFile: true` reads `hooks/hooks.json`, through the INFO-05 lenient reader. `readHookSummaryEntries` and `parseHooksForInfo` are gone, with their `homedir`, `parseHooksConfig`, `HookConfigParseResult`, and `DroppedHook` imports.
- `composeHooks` returns `declaredEvents`: the composed events with a non-blank key and at least one group, in composed order. `recordHooksConfig` sets `hooksDeclaredEvents` only when the supported value is empty and at least one event is declared.
- `hooksDeclaredEvents` is on `MaterializableFields` and on the unavailable arm. `unavailable()` takes it in an optional third argument, and only the D-NSC-01 branch of `decideResolution` passes it.
- The unavailable stand-ins in `buildNonInstallableRowFields` and `buildWarmGitNonInstallableRow` pass the arm's declared events through `unavailableHookFields`, or `lenientHooksFile: true` when the arm has none.
- `features/hook/sources.feature` has three new info scenarios.

## Task Commits

1. **Task 1: Info lists the composed hooks of a plugin, hooks/hooks.json first** - `2f338edf` (feat)
2. **Task 2: Info shows the declared events of a plugin whose composed hooks all drop or mismatch** - `ab080575` (feat)

## Verification

- RED before each source change. All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`:
  - `02-02-red1.txt`: the inline scenario failed at `Then the result has these fields:`. The result had no `plugin components hooks` row.
  - `02-02-red2.txt`: the two-source scenario failed at the same step. The hooks row held only `[{"event":"PreToolUse","matcher":"Bash"}]`.
  - `02-02-red3.txt`: the new `configuration.feature` scenario (Deviation 1), run on the base `info.ts`, failed at the fields step with no hooks row.
  - `02-02-red4.txt`: the SessionStart prompt scenario failed at the fields step with no hooks row. I ran it after the Task 1 commit and before the Task 2 source change.
  - `02-02-unit-red1.txt` and `02-02-unit-red2.txt`: the new info unit cases, run on the base `info.ts`, fail. The two INFO-05 guard cases pass there too, as a guard should.
- GREEN: `02-02-green1.txt`, `02-02-green2.txt`, and `02-02-green4.txt`, each 1 scenario passed under the adapter profile.
- Task 1 `<verify>`: all of it passed. The info unit module passed. Direct coverage of `info.test.ts` passed. The two grep gates and both title guards passed. `check:features` passed. Both scenarios passed. `configuration.feature` with `handler-types.feature` passed under the adapter profile (23 scenarios, 235 steps). The first run of that last command failed on the Outline row that Deviation 1 describes. I fixed the row and ran the command again. Tracer gate: the verify ran on the tree I committed, so Task 2 went ahead.
- Task 2 `<verify>`: all of it passed. The four unit modules passed. Direct coverage passed for `hooks-composition`, `hooks-resolution`, `plugin-resolver`, and `info`. The three grep gates passed. `check:features` and the title guard passed. The new scenario passed. `sources`, `handler-types`, `session`, and `stop-failure` passed under the adapter profile (76 scenarios, 899 steps). `npm run check:static` passed: typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, and check:features.
- Extra runs: `configuration.feature`, `matchers.feature`, and `features/plugin/info.feature` passed under the adapter profile (39 scenarios, 424 steps). `npm run test:modules` passed. The commit hook's `check:commit` passed on both commits. `persistence/state-io.ts` is unchanged.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test expectation] The mixed row of the hooks configuration Outline**
- **Found during:** Task 1 (`configuration.feature` under the adapter profile)
- **Issue:** The third row of "Info on a plugin whose manifest declares hooks names it partially available with unsupported hooks" sets `"hooks": ["./extra/hooks.json", { inline PreToolUse Bash }]`. Since 02-01, install stages that inline group, and info now lists it, so the row's table, which states no hooks row, failed. The new output is the intended HSRC-05 behavior.
- **Fix:** The row became its own scenario in `configuration.feature`, "Info on a plugin whose manifest names a hooks file and declares hooks inline lists the inline hooks". It states the hooks row `[{"event":"PreToolUse","matcher":"Bash"}]`, status `partially-available`, and reasons `unsupported hooks`. It failed on the base `info.ts` (`02-02-red3.txt`). So that the Outline keeps three variants, its third row is now two paths, `["./extra/hooks.json", "./more/hooks.json"]`.
- **Files modified:** `features/hook/configuration.feature` (not in the plan's file list)
- **Commit:** `2f338edf`

**2. [Rule 1 - Test expectation] A hooks/hooks.json that is a directory**
- **Found during:** Task 2
- **Issue:** "a lenient hooks path targeting a directory folds the read failure exactly" expected `(available) {unreadable}`. That came from info's lenient read of a symlink to a directory. The resolver treats that path as no hooks file. After Task 2, info reads no hooks file for an available plugin, so the row is a plain `(available)`.
- **Fix:** The case became "HSRC-05: info reads no hooks file for an available plugin whose hooks/hooks.json is a directory". A new case, "INFO-05: a lenient hooks read of a directory folds the read failure exactly", keeps the EISDIR fold proof on the path that still reads: an unavailable plugin with a malformed `plugin.json`. Two more INFO-05 rows cover the lenient reader's non-object `hooks` value and its blank-key and empty-list filter. Before Task 2, the available-arm cases covered those branches.
- **Files modified:** `test/orchestrators/plugin/info.test.ts`
- **Commit:** `ab080575`

**3. [Rule 1 - Stale test] The PHOOK-05 race case**
- **Found during:** Task 1
- **Issue:** "PHOOK-05: an available plugin whose hooks.json mutates between resolve and the strict re-read..." proved the strict re-read's fallback. That re-read is gone.
- **Fix:** It became "HSRC-05: info takes the hooks line from the resolution and reads the hooks file once". The same reader serves malformed JSON after its first read. The case asserts that the hooks line is shown and that the file is read once. This is the plan's "no file read" proof. Test comments and titles that named `hooksConfigPath` or "the strict reader" now describe `hooksValue`.
- **Commit:** `2f338edf`

**4. [Rule 2 - Own stale comment] `shared/concerns/hooks.ts`**
- The doc comment of `HookSummaryEntry` named the strict reader and `hooksConfigPath` as producers of lenient entries. Task 2 removed both, so I rewrote the comment to name the producers that remain. This is a comment-only change outside the plan's file list.
- **Commit:** `ab080575`

**Total deviations:** 4 auto-fixed (3 test or feature expectations, 1 comment). **Impact:** no production behavior beyond the plan's. `configuration.feature` and `shared/concerns/hooks.ts` are outside the plan's file list.

## Questionable decisions

1. **The display-only lenient read of `hooks/hooks.json` stays for one case.** An unavailable plugin that carries no declared events, such as one that a malformed `plugin.json` or a malformed hooks source refused, still shows the events of `hooks/hooks.json` through the INFO-05 lenient reader. This is the one reader outside the resolver that still opens that file. I kept it, as the plan says, so those rows keep showing what the plugin declares. The other option is to show no hooks line for such a plugin and read no file at all.
2. **Declared events win over the dropped list on a materializable arm.** When no hook is staged, info shows one lenient line per declared event, flagged by bucket-A membership, and not the per-group dropped lines. So a `PreToolUse` whose only group drops on its matcher shows as a plain `PreToolUse` line, as the lenient file read showed it before. The other option is to show the dropped groups with `(unsupported)` when `droppedHooks` is present.
3. **A hooks/hooks.json that is a directory now gives a plain `(available)` row** (Deviation 2). Info now agrees with the resolver and install, which treat that path as no hooks file. Before, the row showed `{unreadable}` and `components: not resolved`.
4. **The configuration Outline's new third row** (Deviation 1) is a two-path array. I chose it to keep three variants. The other option is a two-row Outline.
5. **`unavailable()` gets `partial` as its extras argument** in the D-NSC-01 branch, and spreads only `hooksDeclaredEvents` from it. A literal `{ hooksDeclaredEvents: partial.hooksDeclaredEvents }` cannot pass under `exactOptionalPropertyTypes` when the value is undefined.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 02-03. It moves the router fills and `refreshHooksCacheAfterUpdate` off `hooksConfigPath` and removes that field. Info no longer reads `hooksConfigPath`.

## Self-Check: PASSED

- Files found: this SUMMARY, `features/hook/sources.feature`, `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts`.
- Commits found in HEAD: `2f338edf`, `ab080575`. Neither commit deletes a file.
