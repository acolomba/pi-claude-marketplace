---
phase: 02-hook-sources
plan: 07
subsystem: hooks
status: complete
tags: [hooks, marketplace-entry, strict, resolver, classifiers, catalog, cucumber]
requires:
  - phase: 02-hook-sources
    provides: "02-06: the entry's inline hooks override per event, the no-plugin.json rule, and the entry-form note"
provides:
  - "STRICT_CONFLICT_NOTE_TAIL in shared/probe-classifiers.ts, with a first arm in classifyResolverNote and in classifyResolverReason (install.messaging.ts)"
  - "the strict: false preflight in domain/plugin-resolver.ts (strictConflictNote, STRICT_CONFLICT_KEYS): unavailable with Claude Code's sentence as note and refusal"
  - "catalog state unavailable-with-conflicting-manifests-note and its plugin-info fixture"
  - "features/hook/sources.feature: two conflict scenarios and five cross-command scenarios"
affects: [02-08]
tech-stack:
  added: []
  patterns:
    - "An entry field the entry schema leaves out is read on the entry as a Readonly<Record<string, unknown>> with Object.hasOwn and a narrow === check, so a value of another type stays ignored"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/probe-classifiers.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/manifest.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - docs/output-catalog.md
    - features/hook/sources.feature
    - test/shared/probe-classifiers.test.ts
    - test/orchestrators/plugin/install.messaging.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/architecture/cross-surface-reason-parity.test.ts
    - test/architecture/catalog-uat/fixtures/plugin-info.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
requirements-completed: [HSRC-04, HSRC-05]
decisions:
  - "HSRC-04 / D-RG2-03: an entry with its own boolean strict: false, beside a plugin.json, that holds hooks, commands, agents, skills, outputStyles, or themes (any value) makes the plugin unavailable with {invalid manifest} and Claude Code's sentence; the check runs after the plugin.json read succeeds"
  - "HSRC-05: install, reinstall, disable then enable, and update stage the same composed hooks from every source in the same session; info lists the same four groups"
coverage:
  - deliverable: "A strict: false entry that declares components beside a plugin.json is refused with Claude Code's sentence and {invalid manifest}"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/domain/plugin-resolver.test.ts, test/shared/probe-classifiers.test.ts, test/orchestrators/plugin/install.messaging.test.ts, test/architecture/cross-surface-reason-parity.test.ts, test/architecture/catalog-uat/*"
        status: pass
      - kind: cucumber
        ref: "features/hook/sources.feature#Info on a plugin whose marketplace entry sets strict false and declares hooks beside a plugin.json names it unavailable"
        status: pass
      - kind: cucumber
        ref: "features/hook/sources.feature#Installing a plugin whose marketplace entry sets strict false and declares skills beside a plugin.json is refused"
        status: pass
  - deliverable: "Install, reinstall, enable, update, and info agree on a plugin's hooks from every source"
    human_judgment: false
    verification:
      - kind: cucumber
        ref: "npm run test:cucumber:profile -- --profile adapter features/hook/sources.feature features/hook/lifecycle.feature features/hook/process.feature features/hook/configuration.feature"
        status: pass
metrics:
  duration: 37m
  completed: 2026-12-15
estimate:
  tokens: 85000
actuals:
  tokens: 13300
  tasks: 2
  commits: 2
commits: 2
plan_head_before: ff5c822964e0913da6be6d7bd7f1ae245221f241
plan_head_after: 96756608b6f950363e73cf865500fdbceea75ef2
---

# Phase 02 Plan 07: Strict conflict and cross-command hooks Summary

A marketplace entry with `strict: false` that holds `hooks`, `commands`, `agents`, `skills`, `outputStyles`, or `themes` beside a `plugin.json` now makes the plugin unavailable, as Claude Code does. `info` shows Claude Code's sentence, and every surface gives the reason `{invalid manifest}`. Five new scenarios prove that one plugin with hooks in all four sources runs the same hooks after install, reinstall, disable then enable, and update, and that `info` lists the same groups.

## Commits

| Commit | Title |
| --- | --- |
| 06f48aee | feat(plugin): refuse a strict false entry that clashes with plugin.json |
| 96756608 | test(hooks): prove every command runs the hooks of every source |

`plan_head_before` is ff5c8229. `git rev-list --count ff5c8229..HEAD` gives 2. The `actuals.tokens` figure is chars/4 of the diff (53,033 bytes).

## What changed

- **Classifiers:**
  - `shared/probe-classifiers.ts` exports `STRICT_CONFLICT_NOTE_TAIL`: the sentence after `Plugin <name>`, with its leading space.
  - `classifyResolverNote` and `classifyResolverReason` (`install.messaging.ts`) each have a new first arm. A note that starts with `Plugin ` and ends with the tail is `invalid manifest`. The arm runs before the `lspServers` and `source` substring arms, so the plugin name cannot change the reason.
- **Resolver** (`domain/plugin-resolver.ts`):
  - `strictConflictNote` reads the entry as a `Readonly<Record<string, unknown>>`. It returns the note when a plugin.json was read, the entry's own `strict` is the boolean `false`, and the entry holds a key of `STRICT_CONFLICT_KEYS`.
  - `preflightStages` calls it right after the plugin.json read succeeds and returns `unavailable` with the note and `refusal` equal to the note.
  - `PLUGIN_ENTRY_SCHEMA` is unchanged, so a `strict` of another type stays ignored.
  - The private `unavailable()` extras key `hooksRefusal` is now `refusal`, because a refusal also comes from this conflict.
  - The MM-5 comments of `resolveStrict` and `domain/manifest.ts`, and the `refusal` comment in `resolver-types.ts`, now name D-RG2-03.
- **Catalog:**
  - New state `unavailable-with-conflicting-manifests-note`, under `### Info -- a marketplace entry that conflicts with plugin.json (D-RG2-03)`, with its fixture.
  - The pins move: states 350 to 351, parser examples 350 to 351, presented 364 to 365, emitted keys 350 to 351, and UTF-8 bytes 64,829 to 65,169.

## Scenarios and red evidence

All files below are in `/tmp/claude-1000/s/146450685420/scratchpad/`. Each scenario-title grep returned 1.

| Scenario | Red | Green |
| --- | --- | --- |
| Info on a plugin whose marketplace entry sets strict false and declares hooks beside a plugin.json names it unavailable | 02-07-red1.txt (status `available`, no note, reasons empty) | 02-07-green1.txt |
| Installing a plugin whose marketplace entry sets strict false and declares skills beside a plugin.json is refused | 02-07-red2.txt (the install succeeded: severity `info`, needs reload `true`) | 02-07-green2.txt |
| Installing a plugin runs the hooks of every source in the same session (guard) | 02-07-mut-a.txt | 02-07-t2-features.txt |
| Reinstalling a plugin runs the hooks of every source in the same session (guard) | 02-07-mut-a.txt | 02-07-t2-features.txt |
| Enabling a disabled plugin runs the hooks of every source in the same session (guard) | 02-07-mut-a.txt | 02-07-t2-features.txt |
| Updating a plugin runs the hooks of every source its new version declares in the same session (guard) | 02-07-mut-a.txt and 02-07-mut-b.txt | 02-07-t2-features.txt |
| Info on a plugin with every hook source lists the composed hooks (guard) | 02-07-mut-a.txt | 02-07-t2-features.txt |

Mutations:

- **Mutation A:** `composeHooks` composed `hooks/hooks.json` alone. All five guard scenarios failed (5 of 5).
- **Mutation B:** `refreshHooksCacheAfterUpdate` filled the router from `<pluginRoot>/hooks/hooks.json` in place of the staged copy. The update scenario failed at the `x-guard`, `m-guard`, and `e-guard` rows only.
- After each mutation, I restored the file from a saved copy, and `cmp` against `HEAD` confirmed it (`02-07-hooks-composition.orig.ts`, `02-07-update-swap.orig.ts`).

Unit red evidence: `02-07-unit-red.txt`. Before the source change, 15 cases failed: the conflict resolver cases, the classifier cases, and the parity rows. The cases that start no conflict passed already, as guards.

## Verification

| Command | Result |
| --- | --- |
| `node --test` on probe-classifiers, install.messaging, plugin-resolver, manifest, cross-surface-reason-parity, and the three catalog tests | 578 passed (02-07-t1-unit.txt) |
| `npm run test:coverage:direct --` for probe-classifiers, install.messaging, and plugin-resolver | passed (02-07-t1-verify.txt) |
| The four grep gates of Task 1 and the state count pin 351 | passed |
| `npm run check:features` | passed (Task 1 and Task 2) |
| The two scenario-title greps of Task 1 | 1 each |
| `npx cucumber-js --profile adapter --name` for each conflict scenario | passed |
| ESLint `--max-warnings 0` and `prettier --check` on the Task 1 TypeScript files; `npm run typecheck` | passed |
| The two grep gates of Task 2 | passed |
| `npm run test:cucumber:profile -- --profile adapter` on hook/sources, hook/lifecycle, hook/process, and hook/configuration | 62 scenarios, 799 steps passed (02-07-t2-features.txt) |
| The pre-commit `check:commit` hook on both commits | passed |

I made no builtin-profile run, as the plan says: that profile does not select `features/hook/sources.feature`. I did not run the full `npm run check`, because the orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Clarity] I renamed a private extras key and updated a comment outside the plan's files**
- **Found during:** Task 1
- **Issue:** The private `unavailable()` helper took the refusal as `hooksRefusal`, and the `refusal` comment in `resolver-types.ts` named only a hooks source. The conflict note is a second kind of refusal.
- **Fix:** The key is now `refusal`, and its one other caller passes `{ refusal: hooksRefusal }`. The `resolver-types.ts` comment now names D-RG2-03 too. There is no behavior change.
- **Files modified:** `domain/plugin-resolver.ts`, `domain/resolver-types.ts`
- **Commit:** 06f48aee

**2. [Rule 3 - Blocking] The first title of each commit message was too long**
- **Found during:** the Task 1 commit
- **Issue:** My first titles were 73 to 75 characters, and the limit is 72. I measured them before the commit, so no commit attempt failed.
- **Fix:** I shortened the title to 71 characters.
- **Commit:** 06f48aee

**Total deviations:** 2 auto-fixed (1 clarity, 1 blocking). **Impact:** none on behavior.

## Questionable decisions

- **Where the check runs.** The conflict check runs right after the plugin.json read succeeds, as the plan says. So a malformed `plugin.json`, a bad source, or a missing directory still wins over the conflict, and the note names that defect. The probe did not test which one Claude Code reports first when both apply. The other option was to check the entry before the manifest read. That reads the entry's `strict` even when the manifest cannot be read.
- **The info scenario does not prove the order of the three UserPromptSubmit groups.** They have no matcher, so `info` prints three identical `{"event":"UserPromptSubmit"}` entries. The scenario proves the count (three, then the PreToolUse group), and mutation A breaks it. The existing scenario "Info on a plugin lists the hooks of hooks/hooks.json, then those of a named file, then the inline ones" already pins the order, with distinct matchers. The other option was to give the three hooks matchers in this scenario. That would differ from the plugin of the four command scenarios, which the plan asks for.
- **Four scenarios, not one Outline.** The four command scenarios differ in their number of `Given` steps: update re-publishes all four sources for 1.1.0. One Outline would need a new step that runs a list of commands. I kept four scenarios with the plan's exact titles. The plan's grep accepts either form.
- **The non-conflict resolver cases assert less than the full arm.** For `mcpServers`, `lspServers`, `userConfig`, `workflows`, and `syntaxHighlighting`, the cases assert that the note is absent and that the plugin is not unavailable. Each key has its own resolution rules, and a full-arm assertion would pin behavior that this plan does not own.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-02-19 holds: the conflict arm checks the fixed prefix and the fixed tail first in both classifiers, and the parity rows for `demo`, `lspServers-kit`, and `source-kit` give `invalid manifest`. T-02-20 holds: the preflight returns the unavailable arm before any component stage, and the install scenario asserts that the project scope has no installed plugin.

## Self-Check: PASSED

- The files exist: `shared/probe-classifiers.ts`, `domain/plugin-resolver.ts`, `orchestrators/plugin/install.messaging.ts`, `docs/output-catalog.md`, and `features/hook/sources.feature`.
- The commits are ancestors of HEAD: 06f48aee and 96756608.

Next: plan 02-08 (records and evidence), the last plan of the phase.
