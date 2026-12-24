---
phase: 02-hook-sources
plan: 04
subsystem: hooks
status: complete
tags: [hooks, plugin-json, named-files, composition, containment, stage]
requires:
  - phase: 02-hook-sources
    provides: "02-01: composeHooks over the standard file and inline plugin.json hooks; 02-03: router fills read the staged copy"
provides:
  - "domain/hooks-composition.ts: composeHooks loads each file that a plugin.json hooks path names, after hooks/hooks.json, in manifest order (HSRC-01, HSRC-02)"
  - "parseHooksValue named-file form: the file must carry the hooks or modules wrapper"
  - "hooksNamedFiles on HooksResolution and on MaterializableFields"
  - "bridges/hooks/stage.ts: WriteHookConfigInput.namedFiles, each checked again with assertPathInside before the write (NFR-10, D-14)"
  - "features/hook/sources.feature: three named-file scenarios (install and run, file plus inline object, info order)"
affects: [02-05, 02-06, 02-07, 02-08]
tech-stack:
  added: []
  patterns:
    - "A manifest hooks path is checked with resolveContainedComponentPath at resolve time and with assertPathInside again at stage time"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks.ts
    - extensions/pi-claude-marketplace/domain/hooks-composition.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/bridges/hooks/stage.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/hook/sources.feature
    - features/hook/configuration.feature
    - features/plugin/install-dependencies.feature
    - features/lib/hook-files.ts
    - features/step_definitions/hook/sources.steps.ts
    - test/domain/components/hooks.test.ts
    - test/domain/hooks-composition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/bridges/hooks/stage.test.ts
    - test/bridges/hooks/index.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
key-decisions:
  - "A plugin.json hooks path loads its file after hooks/hooks.json, in manifest order, beside inline objects; a path to hooks/hooks.json is skipped with a debug line (D-CF5-27), and a file named twice loads once with Claude Code's duplicate debug line"
  - "A named file that escapes the plugin root, is missing, is not JSON, or lacks the hooks/modules wrapper makes the plugin unavailable through the malformed hooks.json note (D-RG2-02)"
  - "D-CF5-20 now covers only the marketplace entry's hooks; a manifest path no longer adds hooks to unsupported"
  - "The stage step checks each named file again with assertPathInside(pluginRoot, ...), after the hooks subtree walk and before the target check (NFR-10, D-14)"
requirements-completed: [HSRC-01, HSRC-02]
duration: 60 min
completed: 2026-12-15
estimate:
  tokens: 95000
  tasks: 2
actuals:
  tokens: 29800
  tasks: 2
  commits: 2
plan_head_before: 3ab907e6c16812a26a2046213df020ec6fefd382
plan_head_after: 71ad06e4a2738a4406b28ec897b70c51150a630a
coverage:
  - id: D1
    description: "A plugin whose plugin.json names a hooks file installs without --partial and its hooks run"
    requirement: HSRC-02
    verification:
      - kind: unit
        ref: "test/domain/hooks-composition.test.ts (named-file load, order, escape, symlink, missing, malformed, D-CF5-27, duplicate)"
        status: pass
      - kind: unit
        ref: "test/domain/plugin-resolver.test.ts#HSRC-02: a plugin.json that names a hooks file resolves installable with its hooks and the file it named"
        status: pass
      - kind: e2e
        ref: "features/hook/sources.feature#A plugin whose plugin.json names a hooks file installs without --partial and its hooks run"
        status: pass
    human_judgment: false
  - id: D2
    description: "A plugin.json array of paths and inline objects composes in manifest order, after hooks/hooks.json"
    requirement: HSRC-01
    verification:
      - kind: unit
        ref: "test/domain/hooks-resolution.test.ts#HSRC-01: composes a named file and an inline object in manifest order"
        status: pass
      - kind: e2e
        ref: "features/hook/sources.feature#A plugin whose plugin.json lists a hooks file and an inline object runs the hooks of both"
        status: pass
      - kind: e2e
        ref: "features/hook/sources.feature#Info on a plugin lists the hooks of hooks/hooks.json, then those of a named file, then the inline ones"
        status: pass
    human_judgment: false
  - id: D3
    description: "NFR-10: the stage step refuses a named file that left the plugin root or became a symbolic link, and writes nothing"
    requirement: HSRC-02
    verification:
      - kind: unit
        ref: "test/bridges/hooks/stage.test.ts#HSRC-02 / NFR-10: refuses a named hooks file that is a symbolic link and writes nothing"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/stage.test.ts#HSRC-02 / NFR-10: refuses a named hooks file outside the plugin root and writes nothing"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#HSRC-02 / NFR-10: refuses the hooks phase when a named hooks file became a symbolic link after resolution"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 04: plugin.json hooks files Summary

**A `hooks` path in `plugin.json`, or each path of an array of paths and inline objects, now loads the file it names after `hooks/hooks.json`, in manifest order. The plugin installs without `--partial` and its hooks run. Each path is checked for containment when the plugin resolves, and again when the hooks bridge stages the copy.**

## Performance

- **Duration:** about 60 min
- **Started:** about 2026-12-15T04:20Z
- **Completed:** 2026-12-15T05:19Z
- **Tasks:** 2
- **Files modified:** 21

## Accomplishments

- `composeHooks` reads the standard file, then each manifest element in order. An inline object is composed as before. A path goes through these checks, in order:
  1. `resolveContainedComponentPath`. A failure gives Claude Code's `Path escapes plugin directory: <path> (hooks)`. This covers an absolute path, an escape, and a symbolic link.
  2. A path that resolves to `hooks/hooks.json` is skipped with the D-CF5-27 debug line.
  3. A file already loaded is skipped with Claude Code's duplicate debug line.
  4. A path that is not a file gives `Path not found: <path> (hooks)`.
  5. The file is read and parsed. A parse failure gives Node's message.
  Every refusal becomes the note `malformed hooks.json: <text>`, and the plugin is unavailable (D-RG2-02).
- `parseHooksValue` has a `named-file` form. The value must be an object with a `hooks` or `modules` key, the same wrapper as the standard file.
- `resolveHooks` passes the plugin name to the composer for the debug lines. It records `hooksNamedFiles` (paths relative to the plugin root), and the resolver carries the list on the materializable arm. `unsupported: ["hooks"]` now comes only from the marketplace entry's `hooks` (D-CF5-20). The entry's files are still read only for a hooks module, and the files the composer loaded are not read again.
- `WriteHookConfigInput.namedFiles` is required. `createWriteHookConfig` runs `assertPathInside(pluginRoot, path.resolve(pluginRoot, file), "hooks named file")` for each file, after the subtree walk and before the target check. The install hooks phase and the update swap pass `hooksNamedFiles ?? []`.
- `features/hook/sources.feature` has three new scenarios. `configuration.feature` and `install-dependencies.feature` now expect the new verdicts for a missing named file.

## Task Commits

1. **Task 1: Load the hooks files that plugin.json names** - `9be29e1c` (feat)
2. **Task 2: Check each named hooks file again before staging** - `71ad06e4` (feat)

## Verification

All files are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

- RED before the source change. The title guards (`grep -cF "<title>" features/hook/sources.feature`) each give 1.
  - `02-04-red1.txt` ("A plugin whose plugin.json names a hooks file installs without --partial and its hooks run") failed at `Given the user has run "/claude:plugin install demo@fixtures --scope project"`. The install reported `partially-available` with the `partial-install` hint.
  - `02-04-red2.txt` ("A plugin whose plugin.json lists a hooks file and an inline object runs the hooks of both") failed at the same install step for the same reason.
  - `02-04-red3.txt` ("Info on a plugin lists the hooks of hooks/hooks.json, then those of a named file, then the inline ones") failed at `Then the result has these fields:`. The hooks row was `[Bash, Edit]` with no `Read`, the reason was `unsupported hooks`, and the status was `partially-available`.
- GREEN: `02-04-green1.txt` (14 steps), `02-04-green2.txt` (15 steps), and `02-04-green3.txt` (12 steps). Each has 1 scenario passed under the adapter profile.
- D-CF5-27 guard: I replaced the standard-file check with `false`. The scenario "A manifest that names the convention hooks file keeps the plugin available" then failed with two `Bash` entries (`02-04-cf527-mutated.txt`). I restored the file (`cmp` matched), and the scenario passed (`02-04-cf527-restored.txt`).
- Stage check guard: I replaced `await assertNamedFilesContained(...)` with `void namedFiles`. The install-outcome symlink case then failed and the named-file install case still passed. I restored the file from `02-04-stage.keep`.
- Task 1 `<verify>` (`02-04-t1-verify.txt` via the task output): `VERIFY_RC=0`, 374 unit cases passed, 181 scenarios passed. `configuration.feature` with `install-dependencies.feature` gave 87 scenarios passed (`02-04-conf-run2.txt`). Direct coverage passed for `components/hooks`, `hooks-composition`, `hooks-resolution`, and `plugin-resolver`. `npm run fallow` passed (`02-04-fallow2.txt`). `npm run test:modules` passed after the last change (`02-04-modules1.txt`). Tracer gate: `<verify>` passed on the committed tree, so Task 2 went ahead.
- Task 2 `<verify>` (`02-04-t2-verify.txt`): the four node test files passed (`NODE_RC=0`). Direct coverage passed for `stage`, `install-outcome`, and `update-swap`. The grep gates passed: `namedFiles` appears 5 times in non-comment lines of `stage.ts`, and `hooksNamedFiles` appears in `install-outcome.ts` and `update-swap.ts`. `sources.feature` passed under the adapter profile (12 scenarios, `02-04-t2-cuke.txt`). `npm run check:static` passed (`02-04-t2-static.txt`).
- The commit hook's `check:commit` passed on both commits. `persistence/state-io.ts` is unchanged.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fallow private-type-leak on composeHooks**
- **Found during:** Task 1
- **Issue:** `composeHooks` named the private `ComposeDependencies` type in its signature, and `npm run fallow` failed with `private-type-leak`.
- **Fix:** The parameter type is written inline.
- **Files modified:** `extensions/pi-claude-marketplace/domain/hooks-composition.ts`
- **Commit:** `9be29e1c`

**2. [Rule 1 - Coverage] An entry-module test for hooks-resolution**
- **Found during:** Task 1
- **Issue:** Direct coverage of `hooks-resolution.ts` missed the branch where a file named by the marketplace entry declares a hooks module.
- **Fix:** Added "records a module from an entry-named file".
- **Commit:** `9be29e1c`

### Notes

- **RED one step early.** The two install scenarios failed at the install step and not at the runs step, because before the change the install refused the plugin as partially available. The same thing happened in 02-01.
- **configuration.feature.** The scenario "Info on a plugin whose manifest names a hooks file and declares hooks inline lists the inline hooks" is now a fourth Examples row of the missing-file outline, because both now resolve the same way. The install scenario is "Installing a plugin whose manifest names a missing hooks file is refused", with status `unavailable` and no hint column.
- **install-dependencies.feature.** Only the cause chain of the move refusal changed (`malformed hooks.json: Path not found: ./extra/hooks.json (hooks)`). Only that table was realigned.
- **D-NSC-01 resolver expectation.** The plugin-resolver case for a manifest module now expects the notes `["contains mod"]`, without `contains hooks`, because a manifest path no longer adds `unsupported hooks`.
- **Extra orchestrator cases.** `install-outcome.test.ts` gained a named-file install case and a symlink refusal case. `update-swap.test.ts` gained a named-file swap case, so each `?? []` runs both ways. The plan asked only for explicit `namedFiles` in the callers.

**Total deviations:** 2 auto-fixed, plus notes. **Impact:** no production file outside the plan's list changed.

## Questionable decisions

1. **`namedFiles` is always present on the composed result.** It is an empty list when no file was named. The other option is an optional field.
2. **The plugin name comes from `entry.name`.** `resolveHooks` takes the name for the debug lines from the marketplace entry. The other option is the manifest name, which may be absent.
3. **Empty-string elements declare nothing.** A `""` element, like `undefined` and `null`, is skipped silently. Claude Code's handling of an empty string was not probed.
4. **`hooksNamedFiles` is set when the composed value is empty.** A named file whose wrapper holds no hooks still appears in the list, so the stage check runs on it if anything is staged.
5. **The escape example is `./sub/../../x.json`.** The tests use it beside `/abs.json` and `../x.json`.
6. **A JSON failure in a named file gives Node's bare message.** The note reads `malformed hooks.json: <Node message>`, with no `hooks.json is not valid JSON:` prefix, because the file is not `hooks.json`.
7. **Both tasks are `feat(hooks)`.** Loading named files is new behavior, and the stage check is part of the same feature.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 02-05. Every hooks source of `plugin.json` now composes, and each named file is checked at resolve time and at stage time.

## Self-Check: PASSED

- Files found: this SUMMARY, `features/hook/sources.feature`, `extensions/pi-claude-marketplace/bridges/hooks/stage.ts`.
- Commits found in HEAD: `9be29e1c`, `71ad06e4`. No commit deletes a file.
