---
phase: 02-hook-sources
plan: 06
subsystem: hooks
status: complete
tags: [hooks, marketplace-entry, composition, info, catalog]
requires:
  - phase: 02-hook-sources
    provides: "02-05: a refused manifest hooks source carries Claude Code's reason as the first info note"
provides:
  - "domain/hooks-composition.ts: the entry's inline hooks object replaces each event it names (HSRC-03); with no plugin.json it gives the plugin's hooks alone (HSRC-04); `entryFormRefused` for the path and array forms (D-CF5-20)"
  - "hooksEntryFormRefused on HooksResolution and on the materializable resolver arms (never saved)"
  - "info: Claude Code's entry-form sentence as a note, after the workflow notes and before the hook type notes"
  - "catalog state partially-available-with-entry-hooks-form-note"
  - "features/lib/published-marketplace.ts: removePublishedPluginManifest (moved) and setPublishedEntryField"
  - "features/lib/hook-files.ts: publishEntryRecordingHooks"
  - "the neutral step `the published plugin {string} of the marketplace {string} has no plugin.json` in features/step_definitions/plugin/publishing.steps.ts"
affects: [02-07, 02-08]
tech-stack:
  added: []
  patterns:
    - "A Map over Object.entries keeps a replaced event in its place and appends a new one, and Object.fromEntries keeps `__proto__` an own key"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/hooks-composition.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/unsupported-components.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - docs/output-catalog.md
    - features/hook/sources.feature
    - features/hook/configuration.feature
    - features/lib/published-marketplace.ts
    - features/lib/hook-files.ts
    - features/lib/mcp-server-files.ts
    - features/step_definitions/hook/sources.steps.ts
    - features/step_definitions/plugin/publishing.steps.ts
    - features/step_definitions/mcp-server/sources.steps.ts
decisions:
  - "HSRC-03 / HSRC-04: the entry's inline hooks object comes last; beside a plugin.json each named event replaces that event and [] clears it; with no plugin.json an entry naming an event gives the hooks alone, and hooks/hooks.json is still read and checked"
  - "D-CF5-20 as D-RG2-01 narrows it: the entry's path and array forms are never read; the plugin keeps {unsupported hooks} and --partial installs the other sources; info shows Claude Code's sentence"
metrics:
  duration: 48m
  completed: 2026-12-15
estimate:
  tokens: 95000
actuals:
  tokens: 22100
  tasks: 2
  commits: 3
commits: 3
plan_head_before: 688d3263721521bf9821974cec5a35a147defdd1
plan_head_after: 053a723bd1b8d3e17f902f11ac71b10aa45bffe1
---

# Phase 02 Plan 06: Marketplace entry hooks Summary

A marketplace entry's inline `hooks` object now replaces, event by event, the hooks that `hooks/hooks.json` and `plugin.json` compose. With no `plugin.json`, the entry's object gives the plugin's hooks alone. The entry's path and array forms are never read. The plugin stays partially available, and info shows Claude Code's sentence naming the forms an entry accepts.

## Commits

| Commit | Title |
| --- | --- |
| b6c9a948 | test(features): share the step for a plugin with no plugin.json |
| da69f7b2 | feat(hooks): merge marketplace entry inline hooks as Claude Code does |
| 053a723b | feat(hooks): note a marketplace entry hooks form that is not read |

`plan_head_before` is 688d3263. The commits were counted with `git rev-list --count 688d3263..HEAD`, which gives 3. The `actuals.tokens` figure is chars/4 of the diff, 88,404 bytes.

## What changed

- **Composition** (`domain/hooks-composition.ts`):
  - `entrySource` reads the entry's `hooks`.
    - `undefined`, `null`, and `""` declare nothing.
    - A string or an array sets `formRefused`, and nothing is read.
    - Any other value goes through `parseHooksValue(…, "inline")`. A value that fails the schema refuses the plugin with the `malformed hooks.json:` note and its `refusal` (D-RG2-02).
  - `applyEntryEvents` puts the entry's events over the composed map with a `Map`. It starts from the composed map when there is a plugin.json (`input.manifest !== null`), and from nothing when there is none.
  - The result gains `entryFormRefused?: true`.
- **Resolution** (`domain/hooks-resolution.ts`):
  - The entry-file module read and its helpers are gone: `HooksReadDependencies`, `fileDeclaresModule`, `hooksFieldPaths`, `referenceDeclaresModule`, `entryFilesDeclareModule`, and `declaresHooksValue`.
  - `hooksEntryFormRefused` adds `hooks` to `unsupported` once.
- **Resolver**:
  - `resolver-types.ts` and `plugin-resolver.ts` carry `hooksEntryFormRefused` on the materializable arms.
  - The comment in `unsupported-components.ts` now says that no file the entry names is read.
- **Info** (`orchestrators/plugin/info.ts`): `previewFileAdvisories` adds the private `ENTRY_HOOKS_FORM_NOTE` after the workflow notes and before the hook type notes.
- **Catalog**:
  - New state `partially-available-with-entry-hooks-form-note`, under `### Info -- a marketplace entry hooks form this extension does not load (D-CF5-20)`, with its fixture.
  - The pins move: states 349 to 350, parser examples 349 to 350, presented 363 to 364, emitted keys 349 to 350, and UTF-8 bytes 64,433 to 64,829.
- **Harness**:
  - The neutral "has no plugin.json" step moves to `plugin/publishing.steps.ts` in a commit of its own (D-08).
  - `setPublishedEntryField` writes one field of an entry and reads it back. `setPublishedEntryMcpServers` now calls it.
  - The new step "the marketplace entry of the plugin … declares these hooks inline, each recording its runs:" calls `publishEntryRecordingHooks`.

## Scenarios and red evidence

Every scenario-title grep returned 1. All the files below are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

| Scenario | Red | Green |
| --- | --- | --- |
| The marketplace entry's hooks replace the hooks of an event that hooks/hooks.json and plugin.json declare | 02-06-red1.txt (install refused as partially-available) | 02-06-green1.txt |
| A plugin with no plugin.json runs the hooks its marketplace entry declares | 02-06-red2.txt | 02-06-green2.txt |
| Info on a plugin whose marketplace entry replaces one event keeps its other events | 02-06-red3.txt | 02-06-green3.txt |
| Info on a plugin whose marketplace entry declares hooks inline names it available with its hooks (configuration.feature, rewritten) | 02-06-red4.txt | 02-06-green4.txt |
| Info on a plugin whose marketplace entry names a hooks file shows the forms an entry accepts | 02-06-red5.txt (note line removed from info.ts) | 02-06-green5.txt |
| Installing a plugin whose marketplace entry names a hooks file without --partial fails as partially available (guard) | 02-06-mut-a.txt (mutation: the entry reader ignores a string) | 02-06-green6.txt |
| Installing with --partial a plugin whose marketplace entry names a hooks file runs the hooks of hooks/hooks.json (guard) | 02-06-mut-b.txt (mutation: a refused form drops the other sources) | 02-06-green7.txt |

Unit red evidence:

- `02-06-comp-red.txt`: 15 of 64 composition cases failed before the source change.
- `02-06-info-red.txt`: the info note case failed with the note line removed.

## Verification

| Command | Result |
| --- | --- |
| `node --test` on the hooks-composition, hooks-resolution, plugin-resolver, unsupported-components, and list-flow tests | 494 passed (02-06-t1-unit.txt) |
| `npm run test:coverage:direct --` for hooks-composition, hooks-resolution, and plugin-resolver | passed |
| Grep gates: `hooksEntryFormRefused` is in resolver-types; `declaresUnloadedHooks` and `elementDeclaresOtherHooks` are gone; the old step text count is 0 | passed (02-06-t1-verify.txt) |
| `npm run check:features` | passed |
| `npm run test:cucumber:profile -- --profile adapter` on hook/configuration, mcp-server/invalid-configs, mcp-server/sources, plugin/install-dependencies, and hook/sources | 122 scenarios passed |
| `npm run test:modules` | passed (02-06-t1-modules.txt) |
| `npm run fallow` | passed (02-06-t1-fallow.txt) |
| ESLint on the Task 1 files with `--max-warnings 0` | passed |
| `node --test` on the info test and every catalog-uat test | 402 passed (02-06-t2-verify.txt) |
| `npm run test:coverage:direct -- test/orchestrators/plugin/info.test.ts` | passed |
| `npm run check:static` | passed |
| `npm run test:cucumber:profile -- --profile adapter` on hook/sources, hook/configuration, and plugin/partial-install | 44 scenarios passed (02-06-t2-features.txt) |
| `npm run test:cucumber:profile -- --profile builtin features/hook/sources.feature` | selected 0 scenarios: the builtin profile does not take this file (02-06-t2-features-builtin.txt) |
| The pre-commit `check:commit` hook on every commit | passed |

I did not run the full `npm run check`, because the orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The first Task 1 commit failed gitlint**
- **Found during:** Task 1 commit
- **Issue:** The title was 73 characters, and the limit is 72.
- **Fix:** I shortened the title and committed again. Nothing was committed by the failed attempt.
- **Commit:** da69f7b2

**2. [Rule 2 - Coverage] I added resolver cases beyond the plan's list**
- **Found during:** Task 1
- **Fix:** In `test/domain/plugin-resolver.test.ts`, I added these cases:
  - a partially-available arm that carries `hooksEntryFormRefused` (an entry path beside a skill);
  - an inline entry object with no plugin.json and no hooks.json, which now resolves installable with its hooks.

  The old "hooks module in a hooks file the entry names" case now asserts that the file is never read, so the only note is `contains hooks` (D-NSC-01). The NOTINSTALLMSG-01 cases now use an entry path.
- **Commit:** da69f7b2

**3. [Rule 2 - Evidence] The info scenario was seen red by mutation**
- **Found during:** Task 2
- **Issue:** I wrote the `info.ts` change and its unit cases before the scenario.
- **Fix:** I removed the note line from a working copy, ran the scenario red (02-06-red5.txt), and restored the file byte for byte (`cmp`).
- **Commit:** 053a723b

## Questionable decisions

- With no plugin.json, `hasManifest` comes from `input.manifest !== null` inside `composeHooks`. There is no new input. A plugin.json that exists but does not parse refuses the plugin earlier, so the two cases do not meet.
- `entryFormRefused` and `hooksEntryFormRefused` are optional `?: true` fields, not always-present booleans. This matches the other optional resolver flags and keeps the arm shapes of the existing tests.
- When a no-plugin.json entry replaces the hooks, a `modules` declaration in `hooks/hooks.json` still counts as `declaresHookModule`. The file is still read and checked (HSRC-04), and Claude Code also loads the modules of hooks/hooks.json. Not counting it would hide a module that Pi cannot run.
- A refused entry form writes no debug line. The unsupported kind and the info note already report it.
- The entry-field writer `setPublishedEntryField` reads its value back inside the library. This asserts the setup without a second reader in the step module, which fallow dupes would report.
- `skipIfMap` in `domain/components/hooks.ts` lost its only production caller, the removed `fileDeclaresModule`. It is an option of `parseHooksConfig`, so fallow does not report it, and tests still cover it. It is outside this plan's files, so I left it.
- The builtin cucumber profile selected no scenario from `features/hook/sources.feature`. The plan's verify names the adapter profile only, so I did not change the profile selection.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-02-17 holds: no file the entry names is read, and unit cases and the `--partial` scenario (the `e-file` hook never runs) assert it. T-02-18 holds: the entry's `__proto__` event stays an own key.

## Self-Check: PASSED

- The files exist: `domain/hooks-composition.ts`, `orchestrators/plugin/info.ts`, `docs/output-catalog.md`, and `features/hook/sources.feature`.
- The commits are ancestors of HEAD: b6c9a948, da69f7b2, and 053a723b.
