---
phase: 02-hook-sources
verified: 2026-12-15T12:00:00Z
status: passed
score: 5/5 must-haves verified
covered_files:
  - ".planning/phases/02-hook-sources/02-01-PLAN.md"
  - ".planning/phases/02-hook-sources/02-01-SUMMARY.md"
  - ".planning/phases/02-hook-sources/02-02-PLAN.md"
  - ".planning/phases/02-hook-sources/02-02-SUMMARY.md"
  - ".planning/phases/02-hook-sources/02-03-PLAN.md"
  - ".planning/phases/02-hook-sources/02-03-SUMMARY.md"
  - ".planning/phases/02-hook-sources/02-04-PLAN.md"
  - ".planning/phases/02-hook-sources/02-04-SUMMARY.md"
  - ".planning/phases/02-hook-sources/02-05-PLAN.md"
  - ".planning/phases/02-hook-sources/02-05-SUMMARY.md"
  - ".planning/phases/02-hook-sources/02-06-PLAN.md"
  - ".planning/phases/02-hook-sources/02-06-SUMMARY.md"
  - ".planning/phases/02-hook-sources/02-07-PLAN.md"
  - ".planning/phases/02-hook-sources/02-07-SUMMARY.md"
  - ".planning/phases/02-hook-sources/02-08-PLAN.md"
  - ".planning/phases/02-hook-sources/02-08-SUMMARY.md"
covered_digest: "v4:sha256:beb4b5d6532021e21f2120187e2182ff7d6f2a83125ec5d6bca70068cf79b66a"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 2: Hook Sources Verification Report

**Phase Goal:** A plugin's hooks come from every source that Claude Code reads: `hooks/hooks.json`, the `hooks` field of `plugin.json` (a path, an inline object, or an array of either), and the inline `hooks` of the marketplace entry. They merge in Claude Code's order, and every command that reads a plugin's hooks reads the same merged set.
**Verified:** 2026-12-15 (branch `features/runtime-gaps`, HEAD `b64df70f`)
**Status:** passed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (the five roadmap success criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A plugin whose `plugin.json` declares `hooks` as a path, an inline object, or an array of either installs with no `{unsupported hooks}` for that field and its hooks run. For each event the groups of `hooks/hooks.json` come first, then the manifest's in declared order (HSRC-01). | VERIFIED | `domain/hooks-composition.ts` `composeHooks`: standard file read first, `manifestSources` walks the field (`Array.isArray(field) ? field : [field]`) in order, `mergeEvents` appends per event. `resolveHooks` (`domain/hooks-resolution.ts`) is the only caller and records `hooksValue` with no `unsupported` push for a manifest field. Scenarios (HEAD `features/hook/sources.feature`): "A plugin whose plugin.json declares hooks inline installs without --partial and its hooks run", "A plugin whose plugin.json names a hooks file installs without --partial and its hooks run", "A plugin whose plugin.json lists a hooks file and an inline object runs the hooks of both" (the array of a path and an inline object), "Info on a plugin lists the hooks of hooks/hooks.json, then those of a named file, then the inline ones" and "Info on a plugin with hooks in hooks/hooks.json and in plugin.json lists the groups of hooks/hooks.json first" (order). The array of inline objects is pinned by composer unit tests. Unit run by me: `test/domain/hooks-composition.test.ts` 72/72 pass. |
| 2 | A manifest path that names `hooks/hooks.json` loads it once. A named file without the `hooks` wrapper fails with Claude Code's text. A path that leaves the plugin root is refused (HSRC-02). | VERIFIED | `namesStandardFile` skips a manifest path whose `path.resolve` equals the standard path, with one debug line (D-CF5-27); `namesLoadedFile` loads any other file named twice once. `components/hooks.ts` line 289 holds the wrapper sentence word for word; `containedNamedPath` gives `Path escapes plugin directory: <path> (hooks)` through `resolveContainedComponentPath`, before any stat or read; `bridges/hooks/stage.ts` `assertNamedFilesContained` rechecks at stage time (NFR-10). Scenarios: "A manifest that names the convention hooks file keeps the plugin available" (`configuration.feature`), "A plugin whose plugin.json names its hooks/hooks.json, a symbolic link inside the plugin, installs and runs its hooks once", "Info on a plugin whose named hooks file has no hooks wrapper shows Claude Code's reason", "Info on a plugin whose manifest hooks path leaves the plugin shows Claude Code's reason", "Info on a plugin whose manifest hooks path is a symbolic link shows the escape reason", plus the missing-file and schema-failure scenarios. |
| 3 | With a `plugin.json`, the entry's inline `hooks` replace the matchers of each event it names, `hooks/hooks.json` included, and other events keep theirs. With no `plugin.json`, the entry's inline `hooks` are the plugin's hooks and `hooks/hooks.json` does not load (HSRC-03, HSRC-04). | VERIFIED | `applyEntryEvents(composed, entryEvents, hasManifest)`: with a manifest the `Map` starts from the composed events and each entry event replaces its own (`[]` clears); without one it starts empty. `hooks/hooks.json` is still read first, so a broken one still counts. Scenarios: "The marketplace entry's hooks replace the hooks of an event that hooks/hooks.json and plugin.json declare", "Info on a plugin whose marketplace entry replaces one event keeps its other events", "A plugin with no plugin.json runs the hooks its marketplace entry declares" (strengthened by review fix WR-03 so a second `hooks/hooks.json` hook on an event the entry does not name must not run). |
| 4 | An entry's path or array form and a `strict: false` entry that declares components beside a `plugin.json` are reported with Claude Code's reason and run no hook from the refused source. Install, update, reinstall, enable, and `info` report the same hooks for one plugin, and `info` shows the hooks of each source (HSRC-04, HSRC-05). | VERIFIED | Entry forms: `entrySource` never reads a string or array, sets `formRefused`; `resolveHooks` pushes `hooks` to `unsupported` and sets `hooksEntryFormRefused`; `info.ts` line 1054 holds Claude Code's sentence word for word. Conflict: `strictConflictNote` (`domain/plugin-resolver.ts` 758-769) fires only with a manifest present, own `strict === false`, and an own key in `hooks/commands/agents/skills/outputStyles/themes`; the arm is `unavailable` before any component resolves; `STRICT_CONFLICT_NOTE_TAIL` (`shared/probe-classifiers.ts` 177) holds the sentence, classified first in both classifiers (`install.messaging.ts` 611, `probe-classifiers.ts` 239). One reader: `grep` finds no `hooksConfigPath`, `declaresUnloadedHooks`, or `elementDeclaresOtherHooks` anywhere under `extensions`, `test`, or `features`. Install (`install-outcome.ts` `hooksPhase`), update/reinstall (`update-swap.ts`) stage `resolved.hooksValue` and `hooksNamedFiles`; install, enable, update fill the router from the staged copy through `stagedHooksPath` (`orchestrators/plugin/shared.ts` 238); `info.ts` `hookSummaryEntriesOf` takes the line from the arm's `hooksValue`, and the one remaining read of `hooks/hooks.json` is the lenient display-only read for an unavailable stand-in that carries no declared events. Scenarios: the four entry-form scenarios (info with and without other components, install without `--partial` fails, install with `--partial` runs `hooks/hooks.json`), the two `strict: false` scenarios (info, install refused), and the five same-session scenarios "Installing / Reinstalling / Enabling / Updating a plugin runs the hooks of every source in the same session" and "Info on a plugin with every hook source lists the composed hooks". |
| 5 | Each of these behaviors has a cucumber scenario that fails without the change. | VERIFIED | Every behavior above has a named committed scenario (see the table at criteria 1 to 4). Red-before-change evidence is in the SUMMARY files and `02-REVIEW-FIX.md`: 02-01 red1-3 (install failed at the install step with `partially-available`, update and reinstall had no recorded run); 02-02 red1-4; 02-03 red1-3 (no recorded run for install, enable, update); 02-04 red1-3; 02-05 red1-5; 02-06 red1-5 plus mutations for the two guard scenarios; 02-07 red1-2 (status `available`; install succeeded) and mutations A and B for the five cross-command scenarios; review fixes: WR-01 (round 1), WR-02, WR-03, IN-05, and round 2 WR-01, WR-02, WR-03 and the event-key finding each with a red file. See Judgement calls 1 and 2 for the two scenarios whose proof is not a before-the-change failure. |

**Score:** 5/5 truths verified, 0 present but behavior-unverified.

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `domain/hooks-composition.ts` | the one composer (`composeHooks`) | VERIFIED | 425 lines, substantive, called by `resolveHooks`, which `resolveStrict` calls once (`plugin-resolver.ts` 962). |
| `domain/components/hooks.ts` | `parseHooksValue` with a form (`standard-file`, `named-file`, `inline`) | VERIFIED | Used by the composer at 3 sites; `parseHooksConfig` still serves the event router's load of the staged copy. |
| `domain/hooks-resolution.ts` | resolution fields `hooksValue`, `hooksDeclaredEvents`, `hooksNamedFiles`, `hooksRefusal`, `hooksEntryFormRefused` | VERIFIED | Wired into `plugin-resolver.ts` `decideResolution` and the arms in `resolver-types.ts`. |
| `orchestrators/plugin/shared.ts` `stagedHooksPath` | checked path of the staged copy | VERIFIED | `assertSafeName` plus `assertPathInside`; used in `install-flow-ledger.ts`, `enable-disable.ts` (2 sites), `update-swap.ts`. |
| `bridges/hooks/stage.ts` | `namedFiles` recheck | VERIFIED | `assertNamedFilesContained` runs between the subtree walk and the target check. |
| `shared/probe-classifiers.ts` `STRICT_CONFLICT_NOTE_TAIL` | conflict sentence | VERIFIED | Word for word as `02-CONTEXT.md` quotes it. |
| `docs/research/claude-hook-sources.md`, `docs/hooks-compatibility.md`, `docs/output-catalog.md` | evidence and docs | VERIFIED | Evidence file exists, version 2.1.346, no machine paths or user names found by grep. |
| `.planning/PROJECT.md` D-RG2-01 to D-RG2-03, `.planning/BACKLOG.md` entries | decision rows and backlog | VERIFIED | Rows at PROJECT.md 2834-2836; D-CF5-20 row names its amendment; HOOKMERGE-01 closed; HOOKSRCLENIENT-01, HOOKBAREFILE-01, HOOKSRCSYMLINK-01, ENTRYSTRICTTYPE-01, HOOKSRCCASE-01, HOOKSKIPIFMAP-01 present. |
| `features/hook/sources.feature` | scenarios | VERIFIED | 37 scenarios at HEAD (the working tree holds 5 more, uncommitted, not counted). |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| `plugin-resolver.ts` (`resolveStrict`) | `hooks-resolution.ts` `resolveHooks` | one call site, line 962 | WIRED |
| `hooks-resolution.ts` | `hooks-composition.ts` `composeHooks` | `resolveHooks` calls it with `hookDebugLog` | WIRED |
| `hooks-composition.ts` | `component-paths.ts` `resolveContainedComponentPath` | `containedNamedPath` before any read | WIRED |
| `install-outcome.ts` `hooksPhase` | `bridges/hooks/stage.ts` `writeHookConfig` | `hooksValue` and `namedFiles: hooksNamedFiles` | WIRED |
| `update-swap.ts` `commitUpdateHooks` | `writeHookConfig` | `installable.hooksValue`, `hooksNamedFiles` | WIRED |
| install/enable/update router fills | staged copy | `stagedHooksPath` | WIRED |
| `info.ts` | resolver arm | `hookSummaryEntriesOf` reads `hooksValue`, `hooksDeclaredEvents`, `refusal`, `hooksEntryFormRefused` | WIRED |
| `plugin-resolver.ts` `strictConflictNote` | classifiers | `STRICT_CONFLICT_NOTE_TAIL`, first arm in both | WIRED |
| the load (`event-router.ts`) | staged copy only | `path.join(loc.hooksDir, slug, "hooks.json")` | WIRED (unchanged, as D-RG2-01 requires) |

### Data-Flow Trace (Level 4)

| Artifact | Data variable | Source | Produces real data | Status |
| --- | --- | --- | --- | --- |
| staged `hooks.json` | `hooksValue` | `composeHooks` over files read from the plugin root and the manifest/entry objects | yes: the scenarios read back the hook runs | FLOWING |
| `info` hooks line | `resolved.hooksValue` / `hooksDeclaredEvents` | the same resolver arm | yes | FLOWING |

### Behavioral Spot-Checks (focused unit runs, one file at a time)

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| composer | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/hooks-composition.test.ts` | 72/72 pass | PASS |
| resolver (strict conflict, arms) | same, `test/domain/plugin-resolver.test.ts` | 255/255 pass | PASS |
| resolution | same, `test/domain/hooks-resolution.test.ts` | 53/53 pass | PASS |
| info | same, `test/orchestrators/plugin/info.test.ts` | 331/331 pass | PASS |

No cucumber run and no `npm run check` by me (another agent was using the worktree). I cite the orchestrator's full `npm run check` at `18d2d151`, exit 0 (2,644 adapter and 249 builtin scenarios); `b64df70f` changed planning Markdown only. A `git status` showed only `features/hook/sources.feature` modified (the other agent's additions), no source or test file.

### Probe Execution

SKIPPED: the phase declares no probe script. Its upstream probe is a recorded evidence file (`02-UPSTREAM-PROBE.md`, `docs/research/claude-hook-sources.md`), not a runnable check.

### Requirements Coverage

| Requirement | Source plan(s) | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| HSRC-01 | 02-01, 02-02, 02-04, 02-08 | manifest `hooks` as path, object, or array, merged after `hooks/hooks.json` | SATISFIED | Truth 1 |
| HSRC-02 | 02-04, 02-05, 02-08 | named file once, wrapper error, containment | SATISFIED | Truth 2 |
| HSRC-03 | 02-06, 02-08 | entry replaces per event | SATISFIED | Truth 3 |
| HSRC-04 | 02-06, 02-07, 02-08 | no-manifest rule, refused forms, `strict: false` conflict | SATISFIED | Truths 3 and 4 |
| HSRC-05 | 02-01, 02-02, 02-03, 02-07, 02-08 | one composed value for install, update, reinstall, enable, `info` | SATISFIED | Truth 4 |

All five IDs appear in the PLAN `requirements` frontmatter and in `.planning/REQUIREMENTS.md` (marked `[x]`, "Complete" in the traceability table). No orphaned requirement: REQUIREMENTS.md maps only HSRC-01..05 to Phase 2. HSRC-06 is mapped to Phase 17, "Pending", and is out of scope.

### Honored Decisions

- D-RG2-01: the composed value, the entry override, and D-CF5-27 are in the code above; D-CF5-20 now covers only the entry's path and array forms (the PROJECT.md row says so).
- D-RG2-02: a malformed source gives `unavailable` with the `malformed hooks.json:` prefix; a symbolic link in a hooks path is refused (scenario "manifest hooks path is a symbolic link"), a relative path without `./` goes through `resolveContainedComponentPath`.
- D-RG2-03: `strictConflictNote` reads only the entry's own `strict === false`, only with a manifest present; `PLUGIN_ENTRY_SCHEMA` is untouched, so another `strict` type is ignored. No new reason member was added.

### Anti-Patterns Found

None. `grep` for TBD, FIXME, and XXX over the 26 extension and harness files changed since `07ff677c` finds no match. No new persisted field (`STATE_SCHEMA_VERSION` file `persistence/state-io.ts` is unchanged per 02-01 and the full check). No version bump, CHANGELOG, or README change in the phase (checked with `git diff --stat 07ff677c..HEAD`).

### Human Verification Required

None. Every truth is observable through a committed scenario or a unit test, and the orchestrator's full check ran green. The maintainer's review of D-RG2-01 to D-RG2-03 is a recorded pending decision, not a verification gap.

### Judgement Calls

1. **"Loads that file once" is not observable in a run.** The run-time dedupe (D-CF5-10) removes a duplicate handler, so a plugin that loaded its standard file twice would run the same hooks once. The scenario "A manifest that names the convention hooks file keeps the plugin available" (pre-existing, D-CF5-27) pins that the plugin stays available and lists `Bash` once in `info`; 02-04 mutated the standard-file check to `false` and the scenario failed with two `Bash` entries. The unit test pins the debug line. I judged this enough for criterion 2, and it follows from the fact that D-CF5-27 already held before the phase, so a before-the-change red cannot exist for it.
2. **The five same-session scenarios (install, reinstall, enable, update, info over every source) were proven red by mutation, not by running the old tree.** Each earlier plan had already made them pass, so 02-07 mutated `composeHooks` to the standard file alone (5 of 5 failed) and `refreshHooksCacheAfterUpdate` to read the source file (update failed). Same standard for the two guard scenarios of 02-06 (entry form without and with `--partial`). Accepted: a scenario that fails when its behavior is removed meets "fails without the change".
3. **Run-time order of merged groups is not pinned.** The upstream probe found handlers run in parallel, so no scenario asserts execution order. Order is pinned through the staged value and `info` output, which `02-CONTEXT.md` allows.
4. **The 5 uncommitted scenarios in the working tree** (escaping-path install refusal, named file that is not an object, entry `[]` and `{}`, broken standard file with no `plugin.json`) are not counted. Criterion 2's escaping path is covered at HEAD by the info scenario "manifest hooks path leaves the plugin shows Claude Code's reason", and the unit tests cover the others.
5. **Known divergences from Claude Code are not gaps**: HOOKSRCCASE-01, HOOKSRCSYMLINK-01, HOOKSRCLENIENT-01, HOOKBAREFILE-01, ENTRYSTRICTTYPE-01, HOOKSKIPIFMAP-01, HOOKSTDLINKNOTE-01, DISABLECAUSEPATH-01, FORMESSAGESEP-01 are recorded in BACKLOG, and D-RG2-01 to D-RG2-03 wait for the maintainer.
6. **The `info` lenient read of `hooks/hooks.json` remains** for the stand-in of an unavailable plugin with no declared events. It is display-only, never feeds the install path, and 02-02 records it as a deliberate choice. It does not contradict HSRC-05, which is about the install-path readers and the composed set of a resolvable plugin.

### Gaps Summary

No gaps. The phase goal holds in the code: one composer, one resolver call site, one composed value read by install, update, reinstall, enable, and `info`, and the load reads only the staged copy.

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_
