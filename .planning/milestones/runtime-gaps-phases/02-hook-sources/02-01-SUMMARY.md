---
phase: 02-hook-sources
plan: 01
subsystem: hooks
status: complete
tags: [hooks, resolver, plugin-json, inline-hooks, install, update, reinstall]
requires:
  - phase: 01-hook-runtime-foundation
    provides: "the hooks bridge's writeHookConfig and the partitioned hooks parser that the composer reuses"
provides:
  - "domain/components/hooks.ts: parseHooksValue, the schema check and module flag of an already parsed hooks value, in the standard-file or the inline form (HSRC-01)"
  - "domain/hooks-composition.ts: composeHooks, which composes hooks/hooks.json first, then each inline element of the plugin.json hooks field, per event with no dedupe, and partitions the result once (HSRC-01, D-RG2-01)"
  - "The resolver's MaterializablePlugin carries hooksValue, the composed supported subset; install, update, and reinstall stage it with no second read (HSRC-05)"
  - "features/hook/sources.feature and the step that declares recording hooks inline in plugin.json"
affects: [02-02, 02-03, the router fills and info that still read hooksConfigPath]
tech-stack:
  added: []
  patterns:
    - "The resolver composes every hook source once, and every staging verb writes the resolver's value"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/hooks-composition.ts
    - test/domain/hooks-composition.test.ts
    - features/hook/sources.feature
    - features/step_definitions/hook/sources.steps.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/lib/hook-files.ts
    - features/hook/configuration.feature
    - test/domain/components/hooks.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/architecture/hooks-foundation.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
key-decisions:
  - "composeHooks puts the groups of hooks/hooks.json first and then each inline element of the plugin.json hooks field in manifest order, per event, with no dedupe at compose time (HSRC-01, D-RG2-01, D-CF5-10)"
  - "An inline plugin.json hooks element that fails the hook schema refuses the plugin through the malformed hooks.json note, and the refusal reason is also written as a hooks debug line (D-RG2-02)"
  - "Install, update, and reinstall stage the resolver's hooksValue, so a hooks file changed after resolution no longer fails the hooks phase (HSRC-05)"
  - "hooksConfigPath stays as a transition signal, set only when hooks/hooks.json was read and the composed supported value is non-empty; 02-02 and 02-03 move its readers"
requirements-completed: [HSRC-01, HSRC-05]
duration: 30 min
completed: 2026-12-15
estimate:
  tokens: 90000
  tasks: 2
actuals:
  tokens: 22500
  tasks: 2
  commits: 2
plan_head_before: 1c822565c2aca3a760f8e35cf1ce2b8ca91f3dd4
plan_head_after: f905e1e3e3b9da149163993b404a1ac545cb106e
coverage:
  - id: D1
    description: "A plugin whose plugin.json declares hooks inline installs without --partial, and its hooks run after a reload"
    requirement: HSRC-01
    verification:
      - kind: unit
        ref: "test/domain/hooks-composition.test.ts#HSRC-01: puts the groups of hooks/hooks.json before the inline groups of the manifest"
        status: pass
      - kind: unit
        ref: "test/domain/hooks-resolution.test.ts#HSRC-01: composes an inline manifest hooks object after the convention hooks and keeps the plugin fully supported"
        status: pass
      - kind: unit
        ref: "test/domain/plugin-resolver.test.ts#HSRC-01: a plugin.json that declares hooks inline resolves installable with the composed hooks value"
        status: pass
      - kind: other
        ref: "npm run test:coverage:direct -- test/domain/hooks-composition.test.ts"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'A plugin whose plugin.json declares hooks inline installs without --partial and its hooks run'"
        status: pass
    human_judgment: false
  - id: D2
    description: "An inline element that fails the hook schema refuses the plugin (D-RG2-02); manifest paths and entry hooks stay unsupported (D-CF5-20)"
    requirement: HSRC-01
    verification:
      - kind: unit
        ref: "test/domain/hooks-composition.test.ts#D-RG2-02: refuses the plugin when an inline element fails the hook schema"
        status: pass
      - kind: unit
        ref: "test/domain/hooks-resolution.test.ts#D-RG2-02: an inline manifest element that fails the hook schema refuses the plugin"
        status: pass
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/hook/configuration.feature"
        status: pass
    human_judgment: false
  - id: D3
    description: "Install, update, and reinstall stage the resolver's composed hooksValue with no second read"
    requirement: HSRC-05
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#HSRC-05: stages the hooks a plugin.json declares inline when the plugin has no hooks file"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#HSRC-05: a swap stages the hooks the new plugin.json declares inline"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#HSRC-05: a swap to a version that declares no hooks removes the staged copy"
        status: pass
      - kind: other
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/update-swap.test.ts"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Updating a plugin stages the hooks its new plugin.json declares inline'"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Reinstalling a plugin keeps the hooks its plugin.json declares inline'"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 01: Inline plugin.json hooks Summary

**The resolver now composes a plugin's hooks from `hooks/hooks.json` and the inline objects of its `plugin.json` `hooks` field (`domain/hooks-composition.ts`). Install, update, and reinstall stage that composed value, so a plugin that declares hooks inline installs without `--partial`, and its hooks run.**

## Performance

- **Duration:** 30 min
- **Started:** 2026-12-15T01:41:51Z
- **Completed:** 2026-12-15T02:11:43Z
- **Tasks:** 2
- **Files modified:** 20 (4 created)

## Accomplishments

- `parseHooksValue(value, form)` in `domain/components/hooks.ts` checks an already parsed value against the hook schema. The `standard-file` form unwraps a `{hooks: ...}` wrapper and reports a declared module. The `inline` form reads the value itself as the event map. `parseHooksConfig` now calls it after its JSON parse.
- `composeHooks` in the new `domain/hooks-composition.ts` reads `hooks/hooks.json` only when it is a file, then each inline element of the manifest `hooks` field (an object, or the objects of an array). Strings, `null`, and `undefined` add nothing. It merges per event through a `Map` and `Object.fromEntries`, so an author `__proto__` key stays an own key and drops as an unknown event (T-02-01). It partitions the composed map once. A non-JSON standard file, or any element that fails the schema, refuses the plugin with a `malformed hooks.json:` note.
- `resolveHooks` records `hooksValue` on the resolution, and `MaterializablePlugin` carries it. `hooksConfigPath` is set only when the standard file was read and the composed value is non-empty. Manifest path strings and the marketplace entry `hooks` field still report `unsupported: ["hooks"]` (D-CF5-20).
- The install hooks phase (`install-outcome.ts`) and `commitUpdateHooks` (`update-swap.ts`, which reinstall reaches through `materialize-latest.ts`) write `hooksValue` and project `hookEntries` from it. Both dropped their re-read and re-parse of the hooks file, and the `hooks.json re-parse failed` error is gone. `resources.hooks` names the plugin exactly when `hooksValue` is present.
- `features/hook/sources.feature` holds the three scenarios. `features/lib/hook-files.ts` gained `publishInlineRecordingHooks`, which the new step in `features/step_definitions/hook/sources.steps.ts` calls.

## Task Commits

1. **Task 1: Compose inline plugin.json hooks with hooks.json** - `ecb4566c` (feat)
2. **Task 2: Update and reinstall stage the composed hooks value** - `f905e1e3` (feat)

## Verification

- RED before each source change (all files in `/tmp/claude-1000/s/146450685420/scratchpad/`):
  - `02-01-red1.txt`: the install scenario failed at `Given the user has run "/claude:plugin install demo@fixtures --scope project"`. The install reported `partially-available` with `{unsupported hooks}` and the `partial-install` hint. See Deviation 2.
  - `02-01-red2.txt` (update) and `02-01-red3.txt` (reinstall): both failed at the runs step with no recorded run (`+ []`).
- GREEN after the change: `02-01-green1.txt` (1 scenario, 13 steps), `02-01-green2.txt` (1 scenario, 16 steps), `02-01-green3.txt` (1 scenario, 14 steps), all under the adapter profile.
- Task 1 `<verify>`: the six unit modules passed. Direct coverage passed (exit 0) for `components/hooks.test.ts`, `hooks-composition.test.ts`, `hooks-resolution.test.ts`, `plugin-resolver.test.ts`, and `install-outcome.test.ts`. The four grep gates and `npm run check:features` passed. The inline scenario passed. `features/hook/configuration.feature` passed under the adapter profile (15 scenarios, 153 steps). Tracer gate: this verify ran on the tree I then committed, so Task 2 went ahead.
- Task 2 `<verify>`: `update-swap`, `update-flow`, `reinstall-flow`, and `state-io` tests passed (945 cases). Direct coverage of `update-swap.test.ts` passed. The two grep gates passed. `git diff --quiet 07ff677c -- persistence/state-io.ts` passed, so `STATE_SCHEMA_VERSION` stays 4. `check:features` and both scenarios passed. `npm run check:static` passed: typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, and check:features.
- Extra runs: `npm run test:modules` passed (20,764 cases) after the ledger-test fix in Deviation 1. `npm run lint` and `npm run fallow` passed before the Task 1 commit. `features/hook/lifecycle.feature` with `sources.feature` passed under the adapter profile (9 scenarios, 139 steps). The commit hook's `check:commit` passed on both commits.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test bug] Two install ledger tests asserted the removed re-parse failure**
- **Found during:** Task 1 (`npm run test:modules`)
- **Issue:** `test/orchestrators/plugin/install-flow-ledger.test.ts` is not in the plan's file list. Two of its tests broke the hooks file after resolution and expected `hooks.json re-parse failed`. Under HSRC-05 that error no longer exists.
- **Fix:** "install rejects a hooks file that changes after resolver validation" became "HSRC-05: install stages the resolved hooks when the hooks file changes after resolution". It now asserts an installed outcome and a staged copy equal to the resolved value. The retry proof "hooks reparse failure after three bridges..." became "hooks staging refusal after three bridges...". Its fault is now a symlink in the plugin's `hooks/` subtree that leaves the plugin root, which the hooks bridge refuses. So the test still proves the three-bridge unwind and the retry. The comment on `assertRetryPartialFailure` no longer names a JSON-position use, because none is left.
- **Files modified:** `test/orchestrators/plugin/install-flow-ledger.test.ts`
- **Commit:** `ecb4566c`

**2. [Plan prediction] The install scenario was RED at its install step, not at its runs step**
- **Found during:** Task 1
- **Issue:** before the change, the install itself refused with `{unsupported hooks}`, so the scenario failed one step earlier than the plan said. The failure still shows the missing behavior.
- **Fix:** none needed. The output is kept in `02-01-red1.txt`.

**3. [Plan file list] reinstall-flow.test.ts needed no change**
- Its fixtures seed `hooks/hooks.json`, and the resolver now derives `hooksValue` from that file, so no fixture needs `hooksValue` by hand. All its cases pass unchanged. The same holds for `update-flow.test.ts`, except for the race test I describe under Questionable decision 6.

**Total deviations:** 1 auto-fixed test bug, plus 2 notes. **Impact:** no production file outside the plan's list changed. `persistence/state-io.ts` is unchanged.

## Known limitation (planned transition)

`refreshHooksCacheAfterUpdate` (update-swap.ts) and the router fills still read the plugin's own `hooks/hooks.json` through `hooksConfigPath`, as the plan says. Inline hooks therefore route only after `/reload`, which rebuilds the routing from the staged copy. All three scenarios reload. 02-02 and 02-03 move these readers and remove `hooksConfigPath`.

## Questionable decisions

1. **Debug line on an inline refusal.** The plan names only the `malformed hooks.json:` note for an inline element that fails the schema. The composer also writes the reason as a `[hooks]` debug line, as `parseHooksConfig` does for a standard-file refusal, so both refusals look the same in the debug log. This is reversible: it is one call in `refused()`.
2. **`readHooksConfig` narrowed to `fileDeclaresModule`.** The referenced-file module check consumes only `declaresModule`, so the helper returns that boolean and no longer builds a resolved config.
3. **`recordingEventMap` stays private** in `features/lib/hook-files.ts`, because no code outside that file uses it.
4. **`composeHooks` takes `entry` but does not read it yet.** The input type keeps the field so that the entry-hooks plan adds behavior without changing the signature. For now, entry hooks stay unsupported (D-CF5-20).
5. **A non-string, non-null manifest `hooks` value now refuses the plugin.** A value such as a number used to read as `{unsupported hooks}`. It now goes through the inline schema check and makes the plugin unavailable through the malformed note (D-RG2-02). The upstream probe did not test this value. Claude Code's manifest schema accepts only a string, an object, or an array there, so a refusal is the closer match, but nobody has confirmed it.
6. **Race tests converted, not deleted.** The update-flow test "a hooks source corrupted after intent marking..." and the install retry proof kept their purpose, a hooks-phase failure that unwinds in order. They now get their fault from a hooks subtree symlink refusal, because a file change after resolution no longer fails the phase.
7. **The update removal test seeds the staged copy directly.** "a swap to a version that declares no hooks removes the staged copy" writes `hooks/hello/hooks.json` under the scope instead of running a first install, to keep the case short.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Files found: `domain/hooks-composition.ts`, `test/domain/hooks-composition.test.ts`, `features/hook/sources.feature`, `features/step_definitions/hook/sources.steps.ts`, this SUMMARY.
- Commits found in HEAD: `ecb4566c`, `f905e1e3`. Neither commit deletes a file.
