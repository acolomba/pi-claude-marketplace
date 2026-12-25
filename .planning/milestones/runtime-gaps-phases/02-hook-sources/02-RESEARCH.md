# Phase 2: Hook Sources - Research

**Researched:** 2026-12-14
**Domain:** the plugin resolver (`domain/`), the hooks bridge staging path, the plugin orchestrators' hook readers, and the cucumber harness
**Confidence:** HIGH for the code map, MEDIUM for the recommended design, LOW only where marked `[ASSUMED]`

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision below that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md` for the maintainer's review.

#### Upstream evidence

- `02-UPSTREAM-PROBE.md` in this directory holds the probe of Claude Code 2.1.346 for this phase: the merge rules, each error text, and the state of the plugin in each case. The planner and the researcher read it first. It answers the open point of the roadmap: an entry's event replaces the composed matchers of that event at run time.
- One plan task copies it to `docs/research/claude-hook-sources.md` as the evidence file that the code and the documents cite, with the Claude Code version and the date.
- Not found upstream: the run-time order of the merged groups (handlers run in parallel), and the value shape of `syntaxHighlighting` that starts the `strict: false` conflict. No scenario pins either.

#### The composed value

- For each event, the matcher groups of `hooks/hooks.json` come first. Then come the groups of each element of the `plugin.json` `hooks` field, in the order the manifest declares them. A path element gives the groups of its file, and an inline element gives its own groups. This order is the routing order (D-CF5-09).
- Nothing removes a duplicate handler at compose time. The run-time dedupe (D-CF5-10) stays as it is.
- A manifest path that resolves to `hooks/hooks.json`, symlinks included, is skipped with one debug line, and the plugin stays installable (D-CF5-27 holds).
- Any other file that the manifest names twice (the same text, another spelling, or a symlink) loads once. The plugin stays installable, and the fact is recorded with Claude Code's text: at least a debug line. See Claude's Discretion for the `info` note.
- With a `plugin.json` present, the entry's inline `hooks` object overrides the composed value per event. For each event key of the entry, the entry's groups replace the groups of every other source, `hooks/hooks.json` included. An empty array clears the event. An event the entry does not name keeps the groups of every other source. An entry `{}` changes nothing.
- With no `plugin.json`, the entry is the manifest. When its inline `hooks` object has at least one event key, the entry's hooks are the plugin's hooks, and the hooks of `hooks/hooks.json` are left out. `hooks/hooks.json` is still read and checked, so a broken one still counts. When the entry has no `hooks`, or `hooks: {}`, the hooks of `hooks/hooks.json` are the plugin's hooks.
- An inline object, in `plugin.json` or in the entry, is a bare event map. It is never unwrapped: a `hooks` key in it is an event name that no event has, and the existing rules for an unknown event apply. A file that a manifest path names must hold the `hooks` wrapper.
- A named file may hold `description` and `modules` beside `hooks`, as the standard file may today. A hooks module in any source keeps the meaning it has today (`declaresHookModule`).

#### A source that is refused

- **The entry's path or array form** (with or without a `plugin.json`): the plugin is `partially-available` with `{unsupported hooks}`, as today, and `--partial` installs it with the hooks of its other sources. Claude Code's text is the note that `info` shows: `hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.` This is the one case that D-CF5-20 still covers. Claude Code calls these forms "not yet supported" and loads the rest of the plugin.
- **A malformed source** makes the plugin `unavailable`, as a malformed `hooks/hooks.json` does today, and the note holds Claude Code's text for the case. The cases: a named file that is missing; a named file that is not valid JSON; a named file that lacks the `hooks` wrapper (``hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both``); a named file that is not an object; an inline object or a file that fails the hook schema; a path that is absolute or leaves the plugin root, symlinks included (`Path escapes plugin directory: <path> (hooks)`). This follows the project's rule that corrupt data refuses the command. Claude Code keeps such a plugin `partly loaded` and runs the hooks of its other sources: a recorded divergence (D-RG2-02).
- **A path form.** A manifest path goes through `resolveContainedComponentPath`, the rule of every other component path: relative and inside the plugin root. A relative path with no `./` prefix is accepted, as for the other components, though Claude Code refuses it at install. The decision row records this.
- **The `strict: false` conflict.** With a `plugin.json` present and `strict: false` in the entry, an entry that declares any of `hooks`, `commands`, `agents`, `skills`, `outputStyles`, or `themes` makes the plugin `unavailable`. No component of it installs, and no hook of any source runs. The note is Claude Code's text: `Plugin <name> has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.` The row reason is an existing member of the closed set (see Claude's Discretion). `mcpServers`, `lspServers`, `userConfig`, and `workflows` in the entry start no conflict. `syntaxHighlighting` starts none here, because the probe found no value that starts one upstream. With no `plugin.json`, `strict` changes nothing. This amends the rule that `strict` is validated and never read (the comment in `domain/manifest.ts`, MM-5).
- No hook of a refused source ever reaches the staged copy.

#### One reader

- A new pure module in `domain/` composes the sources: it takes the plugin root, the entry, and the manifest, with injected reads, as `domain/hooks-resolution.ts` does. It returns the composed value, the dropped and mismatched hooks, the notes, and whether any source failed.
- `parseHooksConfig` splits into a value parser (`parseHooksValue`, for an object that is already parsed) and the text wrapper that exists today. The value parser knows whether its input is a file body or an inline event map. Phase 10 reuses it.
- The strict resolver, the loose resolver that `list` reads, and the readers of install, update, reinstall, enable, and `info` all take the composed value. No reader joins `pluginRoot` and `hooksConfigPath` to read `hooks/hooks.json` itself any more. `declaresUnloadedHooks` and `elementDeclaresOtherHooks` go away. `hooksConfigPath` becomes a signal that the plugin has hooks, or goes away.
- The readers that fill the router after the state commit (install and enable) read the staged copy, not the source files.
- The staged file keeps its shape, and the installation record gets no new field, so `STATE_SCHEMA_VERSION` does not change (GEN-01). The planner confirms this against `PERSISTED_HOOK_ENTRY_SCHEMA` before any plan adds a field. A plan that needs a new persisted field stops and reports it.
- Every file that a path names goes through the containment check at resolve time, and through the symlink walk of `bridges/hooks/stage.ts` at stage time (NFR-10). The walk covers each named file, not only `<pluginRoot>/hooks/`.
- Reasons agree across the strict resolver, the loose resolver, `list`, `info`, install, update, and autoupdate. The plan names each classifier that maps a resolver note to a row reason (`shared/probe-classifiers.ts`, `orchestrators/plugin/install.messaging.ts`) and covers it with a test.

#### What the user sees

- A plugin whose `plugin.json` declares `hooks` installs without `--partial` and without `{unsupported hooks}` for that field. Its hooks run.
- `info` shows one `hooks:` line with the events of the composed value, as today. It names no source, as `claude plugin details` names none. HSRC-05's "the hooks of every source" means that the composed set holds them all.
- An installed row still takes its component lines from the installation record (RMV-04).
- `list` shows the same state and reasons as `info` and install.
- Cucumber scenarios, each proven to fail without the change, cover at least: a manifest path, an inline object, and an array of both; the order of the groups of one event (`hooks/hooks.json` first, then the manifest in order); the standard file named by the manifest and loaded once; a named file without the wrapper; a path that leaves the plugin root; an entry that replaces one event, `hooks/hooks.json` included, and keeps another; an entry with no `plugin.json`; the entry's path form with and without `--partial`; the `strict: false` conflict; and one plugin for which install, update, reinstall, enable, and `info` report the same hooks. Each scenario pins what `02-UPSTREAM-PROBE.md` verified, and nothing that it lists as not found.

#### Documents and records

- `docs/hooks-compatibility.md`: the three sources, the order, the override by the entry, and each refused case with its state.
- `docs/output-catalog.md`: every new or changed `info` note and row.
- `.planning/PROJECT.md`: the decision rows below, with the amended decisions named on their rows (D-CF5-20, MM-5).
- `.planning/BACKLOG.md`: HOOKMERGE-01 closed, with what stays open. Two new entries. `HOOKSRCLENIENT-01`: Claude Code keeps a plugin `partly loaded` when one hook source is malformed, and ignores one bad entry of an inline object, where this project refuses the plugin. `HOOKBAREFILE-01`: Claude Code refuses a `hooks/hooks.json` that is a bare event map, and this project still accepts it.
- The codebase maps (`.planning/codebase/ARCHITECTURE.md` and its siblings) follow the new module.

#### Decisions with an ID

The sections above hold the detail. All three are settled autonomously and wait for the maintainer's review.

- **D-RG2-01:** A plugin's hooks are the composed value of `hooks/hooks.json`, the `plugin.json` `hooks` field, and the entry's inline `hooks`, in Claude Code's order. It amends D-CF5-20, which now covers only the entry's path and array forms. D-CF5-27 holds.
- **D-RG2-02:** A malformed hook source makes the plugin `unavailable`, where Claude Code loads the other sources. A manifest path follows the component path rule, so a relative path with no `./` prefix is accepted. A bare event map is still accepted in `hooks/hooks.json` and refused in a file that a path names.
- **D-RG2-03:** `strict: false` in an entry beside a `plugin.json` makes the plugin `unavailable` when the entry declares `hooks`, `commands`, `agents`, `skills`, `outputStyles`, or `themes`. It amends MM-5.

#### Decided autonomously

- [Compose] Q: "Where does the composer live?" → Selected: "A new pure module in domain/, with injected reads" — one module, and the resolver is its only caller in the domain layer.
- [Compose] Q: "How does the parser take an inline object?" → Selected: "parseHooksConfig splits into a value parser and the text wrapper of today" — the wrapper keeps every caller of today working.
- [Compose] Q: "Are duplicate handlers removed when the sources merge?" → Selected: "No. The run-time dedupe stays the only one" — Claude Code removes none at load, and the run-time rule is unchanged.
- [Compose] Q: "How is 'the same file' decided?" → Selected: "By the resolved real path that resolveContainedComponentPath returns" — it is what namesConventionFile does today.
- [Readers] Q: "From which file do install and enable fill the router after the state commit?" → Selected: "From the staged copy" — the staged copy is the composed subset, and the load already reads it.
- [Readers] Q: "Does the installation record get a field for the sources?" → Selected: "No" — a new field raises the generation, and nothing needs it.
- [Display] Q: "Does info name the source of a hook?" → Selected: "No. One hooks line with the events of the composed value" — Claude Code names no source, and a later phase can add a line in one place.
- [Records] Q: "Where is the evidence file?" → Selected: "docs/research/claude-hook-sources.md" — a file move.

### Claude's Discretion

- The names of the new module, its types, and its functions, and how the code splits into files, within the fallow zones and the complexity gates.
- Which existing member of the closed reason set the `strict: false` conflict row and each malformed source row carry. Add no new member unless no existing one fits. The planner states the choice and why.
- Whether a file that the manifest names twice also gets an `info` note with Claude Code's text. Add it when the notes of an installable plugin already reach `info` without a new channel. Otherwise the debug line is enough.
- The exact text of each note, within the grammar of `docs/output-catalog.md`, with Claude Code's sentence kept word for word where this file quotes one.
- Whether `hooksConfigPath` stays as a signal or is replaced, as long as no reader reads the standard file through it.

### Deferred Ideas (OUT OF SCOPE)

- The heal for plugins that an earlier release installed with `--partial` and without these hooks (HSRC-06, Phase 17). This phase writes no advice about it.
- A plugin that stays usable when one hook source is malformed, and an inline object whose bad entry alone is ignored, as in Claude Code (BACKLOG `HOOKSRCLENIENT-01`).
- The refusal of a bare event map in `hooks/hooks.json` (BACKLOG `HOOKBAREFILE-01`).
- The refusal of a manifest path with no `./` prefix, for hooks and for the other component paths.
- A line in `info` that names the source of each hook.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (REQUIREMENTS.md:30-34) | Research Support |
|----|-------------|------------------|
| HSRC-01 | A plugin whose `plugin.json` declares `hooks` as a path, an inline object, or an array of either installs with those hooks, run with the hooks of `hooks/hooks.json`, standard file first, then the manifest in order. No more `{unsupported hooks}` for this field (amends D-CF5-20). | The composer (Pattern 1), the parser split (Pattern 2), the resolver integration that removes `declaresUnloadedHooks` (Reader map, row R1), and the D-CF5-20 test list that must flip (§ Tests that pin D-CF5-20). |
| HSRC-02 | A manifest path to `hooks/hooks.json` loads it once (D-CF5-27). A named file without the `hooks` wrapper fails as in Claude Code. A path that leaves the plugin root is refused (NFR-10). | Pattern 3 (path containment, same-file rule) and Pitfall 1 (symlinks cannot be deduped under D-14). |
| HSRC-03 | With a `plugin.json`, the entry's inline `hooks` replace, per event, the matchers of every other source, `hooks/hooks.json` included. | Pattern 1, step 4 (compose the raw validated maps, then override per event, then partition once). |
| HSRC-04 | With no `plugin.json`, the entry is the manifest: its inline `hooks` are the plugin's hooks and `hooks/hooks.json` does not load. The entry's path or array form, and `strict: false` with components beside a `plugin.json`, are reported with Claude Code's reason. | Pattern 1 step 5; Pattern 4 (the `strict` read and where it goes); Pattern 5 (reasons and notes); Open Question 1 (where Claude Code's text becomes visible). |
| HSRC-05 | Install, update, reinstall, enable, and `info` read one composed hooks value. | Reader map (every site that joins `pluginRoot` and `hooksConfigPath` today, and what each reads after the change). |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

These come from `AGENTS.md` (the project's CLAUDE.md) and the codebase maps it includes. The planner treats them as locked.

- **Upstream parity:** Claude Code's behavior is the default. Only a recorded decision with an ID or a Pi capability gap licenses a divergence. D-RG2-01..03 are those IDs for this phase.
- **D-RG-02:** propose no change to Pi itself.
- **Tech stack:** TypeScript strict. The resolver keeps the discriminated `installable: true | false` union (NFR-7). No `!` and no `as` in `extensions/`.
- **Atomic writes:** every disk mutation goes through `shared/atomic-json.ts` (NFR-1). The staged copy already does (`atomicWriteJson`).
- **Containment (NFR-10):** every path a plugin names resolves inside its owning clone root through `assertPathInside`, which refuses every symlink segment (D-14).
- **Recovery:** no fix may need a Pi restart. `/claude:plugin apply`, then `/reload`, must suffice (NFR-2).
- **Network (NFR-5):** `list`, `info` without `--fetch`, and a load stay network-free. The composer reads only local files.
- **Output:** one notify chokepoint (`shared/notification-dispatch.ts`). Debug output only through `hookDebugLog` (OBS-01), which redacts paths.
- **Quality bar:** `npm run check` green: typecheck, ESLint (`sonarjs/cognitive-complexity` 15), fallow (dead code, boundary zones, `maxCognitive` 15, `maxCyclomatic` 20, every clone group fails), Prettier, source/test pairing, unit and integration tests, and 100% direct coverage for every source-test pair (NFR-6).
- **Behavioral tests:** a user-visible change to `/claude:plugin` ships with a cucumber scenario under `features/` that fails without the change. `check:features` fails on an unused step.
- **Comments and test titles** cite durable IDs (D-RG2-01, HSRC-02), never phase, plan, or wave numbers.
- **Function shape:** dependency injection over test-only seams; explicit return types on exports; an `opts` object for optional fields.
- **Before deleting an export** (for example `declaresUnloadedHooks`) or consolidating duplicates, load the `fallow` skill and run its command.
- **GSD records:** every plan `SUMMARY.md` has `## Threat Flags`. A decision that amends a `PROJECT.md` constraint adds its ID to that constraint.
- **Tests that touch Pi state** run under `node --import "$PWD/scripts/isolated-pi-home.mjs"` or a temp `PI_CODING_AGENT_DIR`.

## Summary

Today one function, `resolveHooks` in `domain/hooks-resolution.ts`, reads only `hooks/hooks.json`. It marks any other hooks declaration (a `plugin.json` `hooks` field other than the standard file, or any entry `hooks`) as `unsupported: ["hooks"]`. That is D-CF5-20. The resolver keeps no parsed value: it records only `hooksConfigPath = "hooks/hooks.json"`. Every later reader (the install `hooksPhase`, update's `commitUpdateHooks`, the router fills of install, enable, and update, and `info`) joins `pluginRoot` and `hooksConfigPath` and reads the source file again. So the work is in two parts. First, build a pure composer that returns a value. Second, make every reader take that value, or the staged copy, instead of the source file. The staged copy (`<hooksDir>/<plugin>/hooks.json`) and the installation record keep their shape, so GEN-01 holds and `STATE_SCHEMA_VERSION` stays `4`.

The code check refutes six claims in CONTEXT.md. One of them blocks a locked decision as written. (a) `resolveHooks` has one call site, not three, and there is no "loose resolver": `resolveStrict` is the only resolver, and `list` calls it. (b) `resolveContainedComponentPath` returns a lexical `path.resolve` path, not a real path. Its containment check refuses every symlink segment (D-14). So "a manifest path that resolves to `hooks/hooks.json`, symlinks included, is skipped" and "a symlink named twice loads once" cannot be built with the current containment rule. A symlinked path is refused as an escape, and the plugin becomes `unavailable`. (c) Update also fills the router from the source (`refreshHooksCacheAfterUpdate`), so three post-commit router fills change, not two. (d) `strict` is validated on the marketplace's top level, not on the entry. (e) An inline `{ "hooks": { ... } }` fails the hook schema, because every event value must be an array. It does not drop as an unknown event. (f) Resolver notes never reach `info` `note:` lines or install rows. Only typed fields do, as Phase 1's `hookTypeMismatches` showed. So Claude Code's text for the entry path form needs a new typed field. The unavailable cases (a malformed source, the `strict: false` conflict) show only reason tokens unless a new channel is added.

**Primary recommendation:** Add `domain/hooks-composition.ts`. It validates each source's raw event map with a new `parseHooksValue` (forms `standard-file`, `named-file`, `inline`), concatenates the raw maps in Claude Code's order, applies the entry override per event, and partitions once. Carry the composed supported value on the materializable resolver arm as a type-only field. Stage that value directly. Fill the router from the staged copy. Map every new malformed note through the existing `malformed hooks.json:` prefix, so both classifiers already read `unsupported hooks`. Map the `strict: false` conflict note to `invalid manifest` through a new arm placed before the `lspServers` arm in both classifiers.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Read and compose the hook sources | `domain/` (new pure module, injected reads) | — | Domain is network-free and write-free. The resolver is its only caller. |
| Parse one value (file body or inline map) | `domain/components/hooks.ts` (`parseHooksValue`) | — | The parser already lives here. Phase 10 reuses it. |
| Decide `strict: false` conflict | `domain/plugin-resolver.ts` (`preflightStages`) | `domain/components/plugin.ts` (no schema change) | A conflict is a resolution verdict, like a malformed manifest. |
| Map notes to row reasons | `shared/probe-classifiers.ts`, `orchestrators/plugin/install.messaging.ts` | `test/architecture/cross-surface-reason-parity.test.ts` | Both classifiers must change together. One architecture test pins them. |
| Write the staged copy | `bridges/hooks/stage.ts` (`writeHookConfig`) | `orchestrators/plugin/install-outcome.ts`, `update-swap.ts` | The bridge owns the write. The orchestrators hand it the composed value. |
| Fill the router after the state commit | `bridges/hooks/event-router.ts` (`readAndCachePluginHooks`, unchanged) | `install-flow-ledger.ts`, `enable-disable.ts`, `update-swap.ts` | The callers change their path from the source file to the staged copy. |
| Show hooks in `info` | `orchestrators/plugin/info.ts` | `shared/concerns/hooks.ts` (renderer) | `info` projects the resolver's value. It stops reading the source file. |
| Behavioral proof | `features/hook/*.feature`, `features/lib/hook-files.ts` | `features/step_definitions/hook/*.steps.ts` | The cucumber layout gives hooks the `features/hook/` function directory. |

## Standard Stack

No new library. The phase uses what the repository already has.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `typebox` | the repo's pinned dev version; Pi aliases its own 1.3.27 at run time | `HOOKS_VALIDATOR.Check` on each source value; the type-only `Type.TUnsafe<HooksConfig>` field on the resolver arm | Already validates every hooks value [VERIFIED: `.planning/codebase/STACK.md`, "Pi's extension loader aliases `typebox` to its own pinned copy (1.3.27)"] |
| `node:test` | Node built-in | Unit and architecture tests | The project's runner [VERIFIED: STACK.md] |
| `@cucumber/cucumber` | the repo's pinned version | Behavioral scenarios | Required by AGENTS.md "Behavioral tests" |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Compose raw maps, then partition once | Partition each source, then merge `supported`, `dropped`, `mismatched` per event | The second form must drop the `dropped` and `mismatched` entries of every event that the entry overrides. That is a second, error-prone filter. Partitioning once gives the right drops for free, because `partitionHooks` treats each group independently [VERIFIED: `domain/components/hooks/partition.ts`]. |
| A type-only `hooksConfig` field on the arm | Keep `hooksConfigPath` and re-read in each orchestrator | Re-reading is exactly what HSRC-05 removes. |

**Installation:** none.

## Package Legitimacy Audit

This phase installs no external package. No audit applies.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```text
 marketplace entry ─┐                      (resolve time, no writes, no network)
 plugin.json ───────┼──> resolveStrict ──> preflightStages ──[strict:false + plugin.json + component field]──> unavailable
 hooks/hooks.json ──┘         │                                                   (note: "Plugin <n> has conflicting manifests: ...")
                              v
                     runStructuralStages
                              │
                              v
                composeHooks(pluginRoot, entry, manifest, reads)
                   │  1. standard file  -> parseHooksValue(form "standard-file")   (wrapper or bare map)
                   │  2. manifest elems -> path: resolveContainedComponentPath -> skip if == standard file
                   │                       -> dedupe by resolved path -> read -> parseHooksValue("named-file")
                   │                       inline: parseHooksValue("inline")
                   │  3. entry hooks    -> object: parseHooksValue("inline"); string/array: refused form
                   │  4. concat raw maps per event (standard, then manifest order)
                   │  5. plugin.json?  entry replaces each event it names
                   │     no plugin.json + entry has >=1 key? entry only (standard still validated)
                   │  6. partitionHooks(composed) once -> supported / dropped / mismatched
                   v
        { failed + note } ──> unavailable {unsupported hooks}
        { refusedEntryForm } ──> unsupported "hooks" + typed note field ──> partially-available
        { value, dropped, mismatched, declaresModule } ──> materializable arm (type-only field)
                              │
         ┌────────────────────┼─────────────────────────┬──────────────────────────┐
         v                    v                         v                          v
  install hooksPhase   update commitUpdateHooks    info (value + dropped)    list (state + reasons only)
  writeHookConfig(value)   writeHookConfig(value)
         │                    │
         v                    v
  <hooksDir>/<plugin>/hooks.json  (bare supported map, unchanged shape)
         │
         v  (after the state commit)
  readAndCachePluginHooks(hooksJsonPath = staged copy)   <- install, enable (x2), update refresh
  hydrate on resources_discover (already reads the staged copy, unchanged)
```

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/domain/
├── hooks-composition.ts      # NEW: composeHooks and its small steps (pure, injected reads)
├── hooks-resolution.ts       # resolveHooks becomes a thin adapter over composeHooks, or is folded in
├── components/hooks.ts       # parseHooksValue (new export) + parseHooksConfig (text wrapper, unchanged contract)
└── plugin-resolver.ts        # strict:false check in preflightStages; the new arm fields
test/domain/
├── hooks-composition.test.ts # NEW pair (100% direct coverage)
└── components/hooks.test.ts  # parseHooksValue cases added
```

The new file needs its own test pair. The `domain` fallow zone allows imports from `shared/` only [VERIFIED: ARCHITECTURE.md "Depends on: shared/ only"], so the composer may import `domain/components/hooks.ts` and `domain/component-paths.ts` (same zone) and nothing outside `domain/` and `shared/`.

### Reader map (planner need 1)

Every production site that names `hooksConfigPath` [VERIFIED: `grep -rn hooksConfigPath extensions/` this session; the lines below are the grep output].

| # | Site (file:line) | What it does today | After the change | Lock held? |
|---|------|------|------|------|
| R1 | `domain/hooks-resolution.ts:17, 233` (`recordHooksConfig`) | Sets `hooksConfigPath = DEFAULT_HOOKS_RELATIVE_PATH` when the supported value is non-empty | Sets the composed value (and the signal, if kept) | n/a (pure) |
| R2 | `domain/plugin-resolver.ts:125-127` (`emptyResolution`), `:188` (`materializableFields`) | Spreads `hooksConfigPath` onto the arm | Spreads the composed value field (and `hooksEntryFormNote`, see Pattern 5) | n/a |
| R3 | `domain/resolver-types.ts:195` | `hooksConfigPath: Type.TOptional<Type.TString>` | Add a `Type.TUnsafe<HooksConfig>` field, as `declaredUserConfig` does with `Type.TUnsafe<UserConfigSchema>` | n/a (type-only, never persisted) |
| R4 | `orchestrators/plugin/install-outcome.ts:1448-1466` (`hooksPhase`) | Reads `path.join(pluginRoot, hooksConfigPath)`, re-parses, throws `hooks.json re-parse failed`, writes `parsed.value`, projects `hookEntries` | Writes the composed value; projects `hookEntries` from it; no read | Inside `withLockedStateTransaction` |
| R5 | `install-outcome.ts:1723` | `hooks: hooksConfigPath === undefined ? [] : [plugin]` (`resources.hooks`) | Same test on the new signal | Inside the lock |
| R6 | `orchestrators/plugin/update-swap.ts:858, 905` | `resources.hooks` and `hookEntries` from `installable.hooksConfigPath` | Same, on the new signal | Inside the lock |
| R7 | `update-swap.ts:1009-1015` (`refreshHooksCacheAfterUpdate`) | Router fill from the SOURCE file | Router fill from the staged copy | After the commit |
| R8 | `update-swap.ts:1042, 1156-1163` (`commitUpdateHooks`) | Re-reads and re-parses the source, writes; `removeHookConfig` when no hooks | Writes the composed value; same remove branch | Inside the lock |
| R9 | `orchestrators/plugin/enable-disable.ts:508-510` (`addRoutesAfterSave.hooksJsonPath`) | Router fill from the source | From the staged copy | After the commit |
| R10 | `enable-disable.ts:953, 1104, 2049-2051` (`EnableCascadeHydratableMember`, `hydrateReEnabledMemberHooks`) | Carries `pluginRoot` + `hooksConfigPath`; hydrates from the source | Carries a boolean signal; hydrates from the staged copy | After the commit |
| R11 | `orchestrators/plugin/install-flow-ledger.ts:403-405` (`hydrateInstalledHooks`) | `path.join(member.pluginRoot, member.hooksConfigPath)` | `path.join(hooksDir, member.name, "hooks.json")`. The function has no `ScopedLocations` today: pass `locations` or derive them from `scope` and `cwd`. | After the commit |
| R12 | `install-cascade.ts:466, 1272`; `install-flow-results.ts:91, 409` (`HydratableMember`) | Carry `hooksConfigPath` to R11 | Carry the boolean signal | n/a |
| R13 | `orchestrators/plugin/info.ts:785-843` (`parseHooksForInfo`, `readHookSummaryEntries`) | Re-reads `pluginRoot/hooksConfigPath`; projects supported + dropped | Projects the arm's composed value + dropped; no read | No lock (read-only) |
| R14 | `info.ts:954, 992, 1051-1060` (`composeResolvedComponents`) | Chooses the strict reader when `hooksConfigPath` is set, else `readLenientHookSummary` | Strict projection when the arm carries any hooks (supported, dropped, or mismatched); lenient reader only for the unavailable arm | No lock |
| R15 | `info.ts:2212` (comment) and `info.ts:16` (import or doc) | Describe the shape | Update the text | — |
| R16 | `shared/concerns/hooks.ts:32, 103` | Comments only: "the resolver did NOT record `hooksConfigPath`" | Update the comments | — |

Sites that do not change:

- `bridges/hooks/event-router.ts:993` builds `path.join(loc.hooksDir, slug, "hooks.json")`, checks it with `assertPathInside` (`:1035`), and parses it (`:1078`) [VERIFIED: event-router.ts:986-1095, read this session]. That is the load's read of the staged copy, and CONTEXT says it stays.
- `readAndCachePluginHooksWith` (`event-router.ts:262`) reads whatever `hooksJsonPath` its caller passes, with no containment of its own. Its options are `scope`, `marketplace`, `plugin`, `resolvedSource`, `hooksJsonPath`, `cwd`, `logPrefix`, `options` [VERIFIED: event-router.ts:250-260]. So the new callers (R7, R9, R10, R11) must build the staged path from `locations.hooksDir` and a safe plugin name. `bridges/hooks/stage.ts:49` keeps `hookConfigPathFor` private on purpose ("the hydrate path in `event-router.ts` and the summary read in `orchestrators/plugin/info.ts` each compose the same one-line join inline (D-57-03)") [VERIFIED: stage.ts:40-51]. Follow that rule: join inline, and keep `assertPathInside(hooksDir, ...)` at each new read site, as the load does.
- Reinstall reaches hooks only through the update family's shared runner (`materialize-latest.ts` calls into `update-swap.ts`). No `reinstall-*.ts` file names `hooksConfigPath` [VERIFIED: grep of `materialize-latest.ts` and `reinstall-*.ts`, no match]. Import, reconcile `apply`, and autoupdate reach hooks only through install, enable, and update [VERIFIED: `orchestrators/import/execute.ts:447, 454` uses `createInstallOperation` and `createEnableOperation`].
- `list` reaches hooks only through `resolveStrict` (`list-candidate-version.ts:61, 81`) and the reason classifier. It reads no hooks file [VERIFIED: `grep hook list-flow.ts`, only `hookDebugLog` and the reason type].

### Pattern 1: The composer (planner needs 1, 3)

**What:** one pure function with injected reads, split into small steps so each passes both complexity gates (ESLint 15, fallow cognitive 15 and cyclomatic 20).

**Inputs:** `pluginRoot`, the entry's raw `hooks` value, `manifest` (`null` when there is no `plugin.json`), the reads `statKind` and `readFileText` (as `readHooksConfig` takes today [VERIFIED: hooks-resolution.ts:44-71]), and a `debug` sink for the two upstream debug lines.

**Steps:**

1. Standard file. Stat `path.join(pluginRoot, DEFAULT_HOOKS_RELATIVE_PATH)`, where `DEFAULT_HOOKS_RELATIVE_PATH = path.join("hooks", "hooks.json")` [VERIFIED: hooks-resolution.ts:42]. If it is a file, parse it in the `standard-file` form. A failure is malformed.
2. Manifest elements, in order (`manifest.hooks` as a string, an object, or an array of strings and objects).
   - A string: `resolveContainedComponentPath(pluginRoot, raw, "hooks")`. `cause: "absolute"` or `"escape"` is malformed, with the note `Path escapes plugin directory: <raw> (hooks)`. If `absolutePath` equals the standard file's absolute path, skip it and send the debug line. If the path was already loaded, skip it and send the duplicate text. Otherwise stat it. Not a file means malformed (`Path not found: <abs> (hooks)`). A file is parsed in the `named-file` form.
   - An object: parse in the `inline` form.
   - `""` and `null` keep declaring nothing, as `declaresHooksValue` does today [VERIFIED: hooks-resolution.ts, `declaresHooksValue`]. Pin `[]` and `[""]` too: tests at `test/domain/hooks-resolution.test.ts:737` cover `["", null, [], [""]]`.
3. Entry `hooks`. An object is parsed in the `inline` form. A string, or an array, is the refused entry form. Record it, and continue with the other sources.
4. Concatenate the raw validated maps per event: standard first, then the manifest elements in order.
5. Override.
   - With a `plugin.json`, for each key of the entry's map, set `composed[key] = entry[key]`. `[]` clears it.
   - With no `plugin.json`, if the entry's map has at least one key, the composed value is the entry's map alone. The standard file is still parsed in step 1, so a broken one still fails.
6. `partitionHooks(composed)` once. Its `supported`, `dropped`, and `mismatched` are the result.
7. `declaresModule` is the OR of every parsed source's `declaresModule`. This replaces `referencedFilesDeclareModule`, which reads the same files a second time today [VERIFIED: hooks-resolution.ts:117-139].

**Output:** `{ ok: false, note }`, or `{ ok: true, value, dropped, mismatched, declaresModule, refusedEntryForm }`.

**Why compose raw, then partition:** `partitionHooks` drops per event and per group, independently [VERIFIED: `domain/components/hooks/partition.ts`]. Partitioning the final map means an event that the entry replaces leaves no stale drop and no stale mismatch.

### Pattern 2: The parser split (planner need 3)

Today `parseHooksConfig<P>(raw, ctx, compileIf, options = {})` at `domain/components/hooks.ts:278-336` does `JSON.parse`, then `isModuleWrapper`, `hooksCandidate`, `HOOKS_VALIDATOR.Check`, `partitionHooks`, and the `if` map [VERIFIED: hooks.ts:278-336]. Its failure reasons are `hooks.json is not valid JSON: ...` and `hooks.json failed schema validation: <instancePath>: <msg>`.

Split:

- `parseHooksValue<P>(value: unknown, form: HooksValueForm, ctx, compileIf, options)` takes the parsed value.
  - `standard-file`: today's candidate rule. The module wrapper gives its `hooks` or `{}`; the plugin wrapper gives its `hooks`; anything else is the bare map. The staged copy is a bare map, and both the router and the load parse it through this path, so the bare form must stay accepted [VERIFIED: stage.ts:222-262, `atomicWriteJson(target, hooksValue)` writes the bare value].
  - `named-file`: the value must be an object holding `hooks` (an object) or `modules` (an array), or both. Otherwise fail with Claude Code's text, ``hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both``. A non-object value fails the same way.
  - `inline`: never unwrapped. The value is the event map.
- `parseHooksConfig` keeps its signature and behavior: `JSON.parse`, then `parseHooksValue(value, "standard-file", ...)`. All 41 references in `test/domain/components/hooks.test.ts`, plus `test/architecture/hooks-foundation.test.ts:96` and `test/architecture/hooks-if-field.test.ts:97, 162`, keep passing unchanged [VERIFIED: grep counts this session].
- To keep the partition-once rule, the composer needs the validated raw map before partitioning. Give `parseHooksValue` an option that returns the validated candidate without partitioning, or export a smaller `validateHooksValue(value, form)` and keep `parseHooksValue` as validate-then-partition. Either way, both exports need a production consumer the same commit they land, or fallow's dead-code gate fails.

The `if` map: the composer runs with `skipIfMap: true`, as the resolver does today. The router compiles `if` predicates when it parses the staged copy. No change.

### Pattern 3: Path containment and "the same file" (planner need 6)

```ts
// domain/component-paths.ts:15-41 [VERIFIED, read this session]
if (path.isAbsolute(raw)) {
  return { ok: false, cause: "absolute" };
}
const absolutePath = path.resolve(pluginRoot, raw);
try {
  await assertPathInside(pluginRoot, absolutePath, label);
} catch (error: unknown) {
  if (error instanceof PathContainmentError) {
    return { ok: false, cause: "escape" };
  }
  throw error;
}
return { ok: true, absolutePath };
```

- `absolutePath` is lexical. It is `path.resolve`, not `realpath`.
- `assertPathInside` lstat's each segment from the parent to the child and throws `SymlinkRefusedError` (a `PathContainmentError` subclass) on any symbolic link [VERIFIED: shared/path-containment.ts:55-60, 155-157, `if (stats.isSymbolicLink()) { throw new SymlinkRefusedError(`].
- So every symlinked named path, even one that points inside the plugin root, returns `cause: "escape"`. Under D-RG2-02 that makes the plugin `unavailable`.
- Spellings that `path.resolve` folds are deduped correctly: `./hooks/hooks.json`, `hooks/hooks.json`, `./hooks/../hooks/hooks.json`, and `./x/../extra.json` against `./extra.json`. Note that `assertPathInside` also refuses a lexical `..` in the raw child, but here the child is already resolved, so the `..` is gone.
- A missing named file passes containment (the walk tolerates a missing leaf) and fails the stat, so it gets the `Path not found` note.

**Stage time.** `writeHookConfig` walks only `<pluginRoot>/hooks/` (`assertNoSymlinkEscapeInHooksSubtree`), and refuses only symlinks that escape the plugin root [VERIFIED: stage.ts:99, 254]. CONTEXT asks the walk to cover each named file. Recommended: add an optional `namedFiles: readonly string[]` (absolute paths) to `WriteHookConfigInput`, and call `assertPathInside(pluginRoot, file, "hooks file")` for each one before the write. That re-checks between resolve and stage, so a file swapped for a link in between is caught. The resolver arm must then carry the named files' absolute paths (type-only, never persisted).

### Pattern 4: `strict: false` and MM-5 (planner need 4)

```ts
// domain/manifest.ts:21-33 [VERIFIED, read this session]
 * MM-1: `marketplace.json` shape. Required: string `name`, array `plugins`.
 * Optional: boolean `strict` (default true per MM-5), `owner.name`.
 *
 * The schema only validates the `strict` field's presence and type. No
 * consumer branches on it: `resolveStrict` is the one resolution path, so a
 * manifest declaring `strict: false` resolves exactly like one that omits it.
 */
const MARKETPLACE_SCHEMA = Type.Object({
  name: Type.String(),
  plugins: Type.Array(PLUGIN_ENTRY_SCHEMA),
  strict: Type.Optional(Type.Boolean()),
```

- `strict` here is the MARKETPLACE's top-level field. `PLUGIN_ENTRY_SCHEMA` (`domain/components/plugin.ts`) has no `strict`. `Type.Object` is open, so an entry's `strict` passes through as an unknown property [VERIFIED: plugin.ts, read before the summary]. `docs/research/parity-gaps/core.md:400` (W6) already records that upstream `strict` is an entry field.
- Recommended: in `preflightStages`, after `readManifest` returns a non-null manifest, read the entry's own `strict` with a narrow (`Object.hasOwn(entry, "strict") && entry.strict === false`). Do not add `strict` to `PLUGIN_ENTRY_SCHEMA`. If you add it as `Type.Optional(Type.Boolean())`, an entry with `"strict": "no"` makes the whole `marketplace.json` invalid, and every plugin of that marketplace fails. Today it is ignored. That would be a regression outside this phase's scope.
- The conflict fires when the entry declares any of `hooks`, `commands`, `agents`, `skills`, `outputStyles`, `themes`. Read "declares" as an own property whose value is not `undefined`. The probe does not say whether an empty value (`"hooks": {}`, `"skills": []`) starts the conflict [CITED: 02-UPSTREAM-PROBE.md]. This is Open Question 3.
- Place it as an `unavailable` short-circuit before `runStructuralStages`, so no component is discovered and no hook source is read.
- The top-level `strict` stays validated. Its comment in `manifest.ts:23-27` must change: the entry's `strict` is now read, the top-level one still is not.
- Every place MM-5 appears [VERIFIED: grep this session]: `docs/prd/pi-claude-marketplace-prd.md:566`, `.planning/milestones/v1.3-REQUIREMENTS.md:200` (archived: leave it), `domain/manifest.ts:23-27`, `domain/plugin-resolver.ts:771` (the "MM-5 strict: union..." comment above `resolveStrict`), and the test titles in `test/domain/plugin-resolver.test.ts` at lines 2633, 2635, 3499, 3648, 3671, 3837. `.planning/PROJECT.md` has no MM-5 row, so the D-RG2-03 row names MM-5 itself.

### Pattern 5: Reasons and notes (planner need 5)

The two classifiers, read this session:

```ts
// shared/probe-classifiers.ts:226-274 (classifyResolverNote) [VERIFIED]
const isHooksNote =
  note.startsWith("hooks.json is not valid JSON:") ||
  note.startsWith("hooks.json failed schema validation:") ||
  note.startsWith("unsupported hooks:") ||
  note.startsWith("malformed hooks.json:");
if (isHooksNote) { return "unsupported hooks"; }
... "malformed mcp reference" / "malformed mcp server " -> "malformed mcp"
... SOURCE_DIR_MISSING_NOTE -> "source missing"
... MANIFEST_ESCAPE_NOTE -> "unreadable manifest"
... USER_CONFIG_MALFORMED_NOTE -> "invalid manifest"
... USER_CONFIG_UNSET_NOTE -> "unsupported source"
if (note.includes("lspServers")) { return "lsp"; }
return "unsupported source";
```

```ts
// orchestrators/plugin/install.messaging.ts:541-548 (isHooksResolverNote) [VERIFIED]
reason.startsWith("hooks.json is not valid JSON:") ||
reason.startsWith("hooks.json failed schema validation:") ||
reason.startsWith("unsupported hooks:") ||
reason.startsWith("malformed hooks.json:")
// :581-582 userConfigNoteReasons
if (reason.startsWith(USER_CONFIG_MALFORMED_NOTE)) { return ["invalid manifest"]; }
```

The constants are in `shared/probe-classifiers.ts`: `SOURCE_DIR_MISSING_NOTE = "source dir does not exist"` (147), `MANIFEST_ESCAPE_NOTE = "plugin manifest resolves outside the"` (155), `USER_CONFIG_MALFORMED_NOTE = "malformed userConfig"` (162) [VERIFIED].

Recommendations:

| Case | State | Note (resolver `notes`) | Row reason | Classifier change |
|------|-------|------|------|------|
| Named file missing, not JSON, no wrapper, not an object; inline or file fails the schema; absolute or escaping path | `unavailable` | `malformed hooks.json: <Claude Code's text>` | `unsupported hooks`, the same as a malformed `hooks/hooks.json` today | None in the ladders. Add one parity row per new text to `test/architecture/cross-surface-reason-parity.test.ts`. |
| Entry path or array form | `partially-available` | `unsupported: ["hooks"]` as today, plus a new typed field holding Claude Code's sentence for `info` | `unsupported hooks` (via `kindToReason`) | None |
| `strict: false` conflict | `unavailable` | `Plugin <name> has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.` | `invalid manifest` (an existing member; its meaning, "the manifest declares something wrong", fits a conflict between two manifests) | A new arm in both classifiers, matched with `endsWith` on an exported constant for the fixed tail (from " has conflicting manifests:" to the end). Place it before the `includes("lspServers")` arm, and in `install.messaging.ts` before the `includes("source")` fallback, because the note embeds the author's plugin name. Add parity rows, including one whose plugin name contains `lspServers`. |
| Standard file named by the manifest; another file named twice | installable | none (debug line only) | — | — |

Why the existing `malformed hooks.json:` prefix: reusing it changes no ladder and adds no closed-set member, so `notify-closed-set-locks` and the catalog's reason pins do not move. The note text after the prefix is Claude Code's sentence, word for word.

Why notes cannot carry the user-facing text [VERIFIED: info.ts `previewFileAdvisories` 1107-1139 reads only typed fields: refused skill paths, workflow warnings, workflow agent notes, and `hookTypeMismatches`]:

- `info` turns the unavailable arm's notes into reason tokens through `narrowResolverNotes(resolved.notes)` and the partially-available arm's `unsupported` list through `narrowUnsupportedKinds`. No raw note is printed.
- Install rows print tokens only (`classifyEntityShapeError` → `narrowNotInstallableReasons`).
- So the entry path form's `info` note needs a new typed field on the materializable arm (for example `hooksEntryFormRefused?: true`) and a branch in `previewFileAdvisories` that prints the fixed sentence. Phase 1's `hookTypeMismatches` is the precedent: 01-08-SUMMARY records that adding that note also needed a `docs/output-catalog.md` state, a fixture in `test/architecture/catalog-uat/fixtures/plugin-info.ts`, and a new `EXPECTED_UTF8_BYTES` in `test/architecture/catalog-uat/catalog-contract.test.ts` [VERIFIED: 01-08-SUMMARY.md, "Deviations from Plan" item 1].
- The "file named twice" case: an installable plugin's resolver notes do not reach `info`. So, by the Discretion rule, the debug line is enough. A new typed field would be a new channel, which the rule says not to add.

Debug lines go through `hookDebugLog(detail, tag = "hooks")`, which prints `[hooks] <redacted detail>` to stderr when `PI_CLAUDE_MARKETPLACE_DEBUG=1` [VERIFIED: shared/debug-log.ts]. The redaction replaces absolute paths, so the upstream duplicate line's `<root>/extra.json` becomes a redacted token. Keep the relative paths from the manifest in the text so the line stays readable.

The domain layer may import `shared/debug-log.ts` (the `domain` zone allows `shared/`), but a pure composer should take an injected `debug` sink, which the resolver binds to `hookDebugLog`. That keeps the composer's unit tests free of stderr.

### Anti-Patterns to Avoid

- **Re-reading a source file in an orchestrator.** HSRC-05 exists to end it. Any `path.join(pluginRoot, ...hooks...)` left in `orchestrators/` is a bug.
- **Adding `strict` to `PLUGIN_ENTRY_SCHEMA`.** See Pattern 4.
- **A new `Reason` member.** Every case fits an existing member. A new member moves the closed-set pins and the catalog.
- **Persisting the composed value or the source list.** `hookEntries` keeps `PERSISTED_HOOK_ENTRY_SCHEMA = Type.Object({ event: Type.String(), matcher: Type.Optional(Type.String()) })` [VERIFIED: persistence/state-io.ts:69-72]. Any new record field raises the generation (GEN-01).
- **Using `realpath` for the same-file rule** without changing D-14. See Pitfall 1.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Path containment for a named hooks file | A new `startsWith(root)` or `realpath` check | `resolveContainedComponentPath` (resolve time) and `assertPathInside` (stage time) | NFR-10 and D-14 live there; a second rule drifts |
| Dropping unsupported events and handlers | A per-source filter | `partitionHooks` on the composed map | One partition gives the right drops after the override |
| Writing the staged copy | A direct `writeFile` | `writeHookConfig` (`atomicWriteJson`) | NFR-1; the rule-pack bans `write-file-atomic` outside `shared/atomic-json.ts` |
| Hook summary for `info` | A new projector | `projectHookSummaryEntries(value)` (`hooks.ts:416`) plus the dropped enumeration that `readHookSummaryEntries` already builds | Keeps the `hooks:` line identical |
| Note-to-reason mapping | A third classifier | The two ladders plus the parity test | The parity test is the guard |
| Debug output | `console.error` | `hookDebugLog` | Rule pack `no-console`; redaction (D-SG-35) |

## Common Pitfalls

### Pitfall 1: Symlinks cannot be deduped under D-14 (blocks part of a locked decision)

**What goes wrong:** CONTEXT asks that a manifest path resolving to `hooks/hooks.json` "symlinks included" be skipped, and that a file named twice through "a symlink" load once. `resolveContainedComponentPath` refuses every symlink segment, so both paths become `cause: "escape"`, and under D-RG2-02 the plugin is `unavailable`.
**Why it happens:** D-14 (`assertPathInside` refuses any symlink) predates this phase, and the CONTEXT bullet "the resolved real path that resolveContainedComponentPath returns" is wrong: it returns a lexical path [VERIFIED: component-paths.ts:27].
**How to avoid:** Plan the lexical behavior. Drop the two symlink scenarios from the cucumber list, and record the divergence in the D-RG2-01 or D-RG2-02 row (upstream skips or dedupes a symlinked path; this project refuses it as an escape, per D-14). The alternative, a `realpath` compare after an in-root symlink check, changes D-14 for one component kind. That needs the maintainer.
**Warning signs:** a scenario with `the marketplace "x" has a link at ...` pointing into a plugin, expected to stay available.

### Pitfall 2: An inline `{ "hooks": { ... } }` fails the schema, it does not drop

**What goes wrong:** CONTEXT says a `hooks` key in an inline object follows "the existing rules for an unknown event". But `HOOKS_CONFIG_SCHEMA = Type.Record(Type.String(), Type.Array(HOOK_ENTRY_SCHEMA))` [VERIFIED: domain/components/hooks/schema.ts]. An object value at `hooks` fails `HOOKS_VALIDATOR.Check`, so the source is malformed and the plugin is `unavailable`. Only `"hooks": []` (an array) reaches `partitionHooks` and drops as an unknown event.
**How to avoid:** Treat it as the "fails the hook schema" case of D-RG2-02, which CONTEXT also lists. Write one unit test for each shape. Do not promise "partially-available" for the wrapped inline object in docs.

### Pitfall 3: `info` loses the hooks line for a plugin whose hooks all drop

**What goes wrong:** Today `recordHooksConfig` sets `hooksConfigPath` only when the supported value is non-empty [VERIFIED: hooks-resolution.ts:221-238]. When every hook drops or mismatches, `info` falls back to `readLenientHookSummary`, which reads only `<pluginRoot>/hooks/hooks.json` and needs the wrapper. Phase 1 hit exactly this (01-08-SUMMARY, deviation 1). Once a named file can hold the only hooks, the lenient reader shows nothing for them.
**How to avoid:** Carry `dropped` and `mismatched` on the arm with the value, and let `info` project from the arm whenever any of the three is non-empty. Keep the lenient reader only for the unavailable arm.

### Pitfall 4: The router fill reads before the staged file exists, or reads the wrong scope

**What goes wrong:** R11 (`hydrateInstalledHooks`) has `scope` and `cwd` but no `ScopedLocations`. A hand-built `~/.pi/agent/...` path fills the wrong scope.
**How to avoid:** Use `locationsFor(scope, cwd).hooksDir` (or pass `locations` down). Keep `assertPathInside(hooksDir, path)` before the read. The fill runs after the commit, so the file exists; a missing file is a debug line, as today.

### Pitfall 5: The fallow dupes marker in `enable-disable.ts`

**What goes wrong:** `hydrateReEnabledMemberHooks` carries `fallow-ignore-next-line code-duplication -- reviewed: enable hydrates hooks exactly as install-flow does`. When R10 and R11 change, the clone span moves.
**How to avoid:** Per CONVENTIONS.md, delete the marker, run `npx fallow dupes`, and restore it only above a line the group still spans. Better: since both sites now build the same staged path, extract one helper both call, and drop the marker.

### Pitfall 6: A note that embeds author text reaches the `lspServers` arm

**What goes wrong:** The conflict note starts with `Plugin <name>`. A name containing `lspServers` would read `lsp` on `list` and `info`. On install, `includes("source")` may catch it first.
**How to avoid:** The new arm goes before both substring arms. Add parity rows that prove it.

### Pitfall 7: Coverage and dead code in the same commit

The commit hook runs direct coverage for staged pairs. A new export with no production consumer fails `fallow dead-code`. So `parseHooksValue` lands with the wrapper calling it, and the composer lands with the resolver calling it, or the plan uses a `.fallowrc.json` `ignoreExports` entry that the consuming task removes (CONVENTIONS.md, "Frozen exports a later phase consumes"). Prefer landing them with their consumer.

## Code Examples

Shapes only; names are at the planner's discretion.

### The resolver arm field (type-only)

```ts
// domain/resolver-types.ts: follow the declaredUserConfig pattern.
// Source: resolver-types.ts (declaredUserConfig uses Type.TUnsafe<UserConfigSchema>) [VERIFIED]
hooksConfig: Type.TOptional<Type.TUnsafe<HooksConfig>>,
hooksNamedFiles: Type.TOptional<Type.TArray<Type.TString>>,   // absolute paths for the stage walk
hooksEntryFormRefused: Type.TOptional<Type.TLiteral<true>>,  // drives the info note
```

### Staging the composed value (R4)

```ts
// install-outcome.ts hooksPhase, after the change [ASSUMED shape]
if (resolved.hooksConfig === undefined) {
  return;
}
await writeHookConfig({
  locations,
  pluginName: plugin,
  pluginRoot,
  hooksValue: resolved.hooksConfig,
  namedFiles: resolved.hooksNamedFiles ?? [],
});
ctx.hookEntries = projectHookSummaryEntries(resolved.hooksConfig);
```

### The router fill from the staged copy (R11)

```ts
// install-flow-ledger.ts [ASSUMED shape]
const hooksJsonPath = path.join(locations.hooksDir, member.name, "hooks.json");
await assertPathInside(locations.hooksDir, hooksJsonPath, "hooks.json hydrate path");
await args.hooksRouting.readAndCachePluginHooks({ ..., hooksJsonPath, logPrefix: "install" });
```

## Tests that pin D-CF5-20 (planner need 8)

These change in the same task as the resolver, or the commit hook fails.

`test/domain/hooks-resolution.test.ts` [VERIFIED: titles grepped before the summary]:

- 431 "records a module declared by a hooks file the manifest names" (expects `unsupported: ["hooks"]`)
- 459 "adopts no command hooks from a hooks file the entry names"
- 490 "never reads ${description} hooks reference" (escaping and absolute entry paths)
- 607 "ignores ${description} hooks reference"
- 630 "reads no referenced hooks file when the convention file declares a module"
- 691 "reports unsupported hooks beside the convention hooks for a manifest hooks field of ${form}"
- 714 "keeps the plugin fully supported for a manifest hooks field of ..."
- 737 "declares no hooks for a manifest hooks field of" `["", null, [], [""]]` (stays valid)
- 757 "reports unsupported hooks for a marketplace entry hooks field of ${form}" (the string and array rows stay; the object row flips)
- 779 "reports unsupported hooks once when the convention file drops an event and the manifest declares hooks"
- every `hooksConfigPath` expectation (10 references)

Other unit tests:

- `test/domain/plugin-resolver.test.ts:419` "D-CF5-20 / D-NSC-01: entry declares hooks field but no hooks/hooks.json on disk -> unavailable with contains hooks", the comment near 5015, and 12 `hooksConfigPath` references.
- `test/orchestrators/plugin/list-flow.test.ts:3228` "D-CF5-20: plugin declaring hooks field with no hooks/hooks.json on disk buckets as ⊖ (partially available)". Its entry is `hooks: ["hooks.json"]`, an entry array form, so the state stays `partially-available {unsupported hooks}` under D-RG2-01. Keep the case and rename it to cite D-RG2-01's surviving D-CF5-20 scope [VERIFIED: list-flow.test.ts:3215-3258].
- `hooksConfigPath` references in `install-flow-results.test.ts` (2), `info.test.ts` (6), `install-outcome.test.ts` (1), `reinstall-flow.test.ts` (2), `install-cascade.test.ts` (3), `install-flow-ledger.test.ts` (2), `update-flow.test.ts` (1), and `test/architecture/hooks-foundation.test.ts:175` [VERIFIED: grep counts].

Cucumber scenarios in `features/hook/configuration.feature` that flip [VERIFIED: read this session]:

- Lines 7-37, "Info on a plugin whose manifest declares hooks names it partially available with unsupported hooks". Its three examples are `"./extra/hooks.json"`, `["./extra/hooks.json"]`, and an inline object. Under D-RG2-01, the two path rows name a missing file, so they become `unavailable` (malformed source), and the inline row becomes `available`. The outline must be rewritten.
- Lines 39-74, "Info on a plugin whose marketplace entry declares hooks ...": the entry's inline object. With a `plugin.json` present it becomes an override, so the plugin is `available`.
- Lines 106-124, "Installing a plugin whose manifest declares hooks needs --partial": a missing named file, so it becomes `unavailable`.
- Lines 76-104, "A manifest that names the convention hooks file keeps the plugin available": stays (D-CF5-27).
- Other files list `unsupported hooks` for unsupported events (`stop-failure.feature:244`, `session.feature:339`, `matchers.feature:159`, `handler-types.feature:58`, `skill/root-source-entries.feature:338, 364`, `plugin/install-dependencies.feature:162-186`). Check each one's fixture: the root-source and install-dependencies scenarios may declare a manifest `hooks` field. Run them with `--name` before and after the resolver change.

## Cucumber harness (planner need 7)

What exists [VERIFIED: step texts grepped this session]:

| Need | Existing step or helper |
|------|------|
| `plugin.json` with any `hooks` field | `the published plugin {string} of the marketplace {string} has the file {string} with this text:` (`features/step_definitions/plugin/publishing.steps.ts:544`), already used for `.claude-plugin/plugin.json` in `configuration.feature:12` |
| A named hooks file at any path | The same step, for example `"extra/hooks.json"` |
| Recording hooks in `hooks/hooks.json` | `the published plugin {string} of the marketplace {string} has these hooks, each recording its runs:` (`features/step_definitions/hook/runs.steps.ts:131`), through `publishRecordingHooks` in `features/lib/hook-files.ts` |
| Entry inline `hooks` and entry `strict` | `the marketplace {string} publishes this manifest:` (raw `marketplace.json`) |
| No `plugin.json` | `the published plugin {string} of the marketplace {string} has no plugin.json, so its marketplace entry declares its mcp servers` (`features/step_definitions/mcp-server/sources.steps.ts:50`), backed by `removePublishedPluginManifest` in `features/lib/mcp-server-files.ts:261`. The step text names MCP servers, so a hooks scenario that reuses it reads oddly. |
| Run assertions | `the hooks record these runs:`, `... in any order:`, `the hooks record no runs` |

Gaps:

1. **Recording hooks in a named file or an inline object.** `publishRecordingHooks` writes only `hooks/hooks.json`, and the recorder's command holds absolute paths (`process.execPath` and the recorder script) that a feature file cannot spell [VERIFIED: hook-files.ts `handlerCommand`]. To prove that a manifest path's hooks run, and in which order, the harness needs a fixture writer that puts the same recording groups into (a) a named file with the `hooks` wrapper, (b) the `plugin.json` `hooks` field as an inline object or array, and (c) the entry's inline `hooks`. Suggested step: `the published plugin {string} of the marketplace {string} declares these hooks in {string}, each recording its runs:` with a target column or parameter (`hooks/hooks.json`, `plugin.json`, `plugin.json file ./extra.json`, `entry`). It belongs in `features/lib/hook-files.ts` and `features/step_definitions/hook/runs.steps.ts` (the layout gives hooks that function directory). Writing `plugin.json` must keep `name` and `version`, which `writePluginFiles` writes [VERIFIED: features/lib/path-marketplace.ts:94-113].
2. **A neutral "no plugin.json" step**, or a rename of the MCP one, so a hooks scenario reads plainly. `check:features` fails on an unused step, so a renamed step must update every use.
3. **A `[hooks]` debug-line assertion**, only if a scenario must show the D-CF5-27 skip or the duplicate line. `features/step_definitions/command.steps.ts` filters only `[git] ` lines. Given Discretion (a debug line is enough), assert the observable effect instead: the standard file's hooks run once. That needs no new step.
4. **Order of groups in one event.** Upstream handlers run in parallel and the probe found no order [CITED: 02-UPSTREAM-PROBE.md, "Not found upstream"]. CONTEXT says no scenario pins it, yet its scenario list includes "the order of the groups of one event". Pin it with the `in any order` run assertion plus a unit test of the composed value's array order. Do not pin run order.

Closest analogs: `configuration.feature:76-104` (manifest names the standard file), `configuration.feature:266-286` (partial install still runs supported hooks), and `handler-types.feature` (the Phase 1 `info` note scenarios).

## Plan and wave risks (planner need 9)

Suggested waves, each leaving `npm run check` green:

1. **Parser split.** `parseHooksValue` (with the `named-file` wrapper rule) and the unchanged `parseHooksConfig` wrapper. Unit tests in `test/domain/components/hooks.test.ts`. Small and safe.
2. **Composer and resolver.** `domain/hooks-composition.ts` and its pair; `resolveHooks` rewired; `declaresUnloadedHooks`, `elementDeclaresOtherHooks`, and `referencedFilesDeclareModule` removed (load the `fallow` skill first); the arm fields; the `strict: false` check; the two classifier arms and the parity rows; every D-CF5-20 unit test above. This wave is large. Split it by file pair only if each split commit still compiles and passes the hook.
3. **Readers.** R4-R16: stage the value, fill the router from the staged copy, `info` from the arm, and the stage-time walk of named files. Includes the fallow dupes marker (Pitfall 5).
4. **Behavioral.** Harness gap 1 (and 2 if chosen), the scenarios CONTEXT lists minus the symlink ones, and the rewrites of `configuration.feature`. Each scenario must be shown to fail on the tree before wave 2 (or with the change reverted).
5. **Records.** `docs/research/claude-hook-sources.md` (copy of the probe), `docs/hooks-compatibility.md`, `docs/output-catalog.md` plus the catalog-uat fixture and byte count, `PROJECT.md` rows (D-RG2-01..03, with D-CF5-20 and MM-5 named), `BACKLOG.md`, the codebase maps, and the docs that cite D-CF5-20/27 (`docs/competitive-analysis/pi-code-areas.md`, `docs/prd/parity-gaps-prd.md`, `docs/research/parity-gaps/hooks.md`).

Locked decisions that cannot be built as written:

- The symlink halves of "skipped, symlinks included" and "loads once (... or a symlink)" (Pitfall 1).
- "the loose resolver that `list` reads" and "three call sites" do not exist (Summary, a). No work item follows from them; the planner just skips them.
- "the existing rules for an unknown event apply" to an inline `hooks` key holds only when its value is an array (Pitfall 2).

Other risks:

- Wave 2 changes the state of real plugins that declare a manifest `hooks` field pointing at a missing file. Today they are `partially-available` and installable with `--partial`. After the change they are `unavailable`. An installed plugin of that kind is not re-resolved until update, reinstall, or `info`. That is HSRC-06's ground, which is deferred, but `info` and `list` will show the new state at once.
- The Phase 1 open item IN-01 (reinstall and import rows carry no `{hook type mismatch}`) touches the same rows. Keep it out of this phase unless a test here trips over it.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Only `hooks/hooks.json` loads; any other declaration is `{unsupported hooks}` (D-CF5-20) | Three sources compose in Claude Code's order (D-RG2-01) | This phase | Plugins with a manifest `hooks` field install without `--partial` |
| `strict` validated and never read (MM-5) | The entry's `strict: false` beside a `plugin.json` can make a plugin `unavailable` (D-RG2-03) | This phase | A few marketplaces that set `strict: false` and also declare components will see `unavailable` |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `invalid manifest` is the best existing reason for the `strict: false` conflict | Pattern 5 | Low: a reason token only. The planner states the choice. |
| A2 | An empty entry value (`"skills": []`, `"hooks": {}`) does not start the conflict | Pattern 4 | Medium: the probe does not say. A scenario on it would pin a guess. |
| A3 | The code shapes in Code Examples | Code Examples | Low: names and shapes are Discretion. |
| A4 | Upstream's duplicate-file and standard-file lines are debug-level only, so no `info` note is needed | Pattern 5 | Low: CONTEXT Discretion already allows the debug line alone. |

## Open Questions

1. **Where does a user see Claude Code's text for an unavailable plugin?**
   - What we know: SC2 says a named file without the wrapper "fails with Claude Code's text", and HSRC-04 says the conflict is "reported with Claude Code's reason". Resolver notes reach neither `info` nor install rows; only reason tokens do.
   - What's unclear: whether a reason token (`{unsupported hooks}`, `{invalid manifest}`) plus the text in the debug log satisfies SC2 and HSRC-04.
   - Recommendation: add a typed field for the unavailable arm's hook or conflict text, and print it as an `info` `note:` line, as the Phase 1 mismatch note does. It is one new catalog state per case. If the maintainer prefers fewer catalog states, fall back to the debug line and say so in the verification.
2. **Symlinks (Pitfall 1).** Keep D-14 and refuse, or relax it for hooks? Recommendation: keep D-14, and record the divergence.
3. **Does an empty component value start the conflict?** Not in the probe. Recommendation: treat only a non-empty value as declaring, matching `declaresHooksValue`'s current rule, and pin no scenario on the edge.
4. **The standard file is itself a symlink.** Today `readHooksConfig` stats it with no containment check, and the stage walk allows an in-root link. If a manifest names it, the named path hits D-14 and refuses. Recommendation: leave the standard file's read as it is (no regression), and document the edge.

## Environment Availability

Step 2.6: SKIPPED. The phase changes code, tests, and docs only. It needs Node and the npm dependencies already in the repository, and git for the cucumber git publications, all of which the existing suite uses.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, architecture), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| Config file | `package.json` scripts; `cucumber.js` profiles |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <path>` (add `--test-name-pattern '<title>'` for one case) |
| Pair coverage | `npm run test:coverage:direct -- <test path>` |
| One scenario | `npx cucumber-js --profile adapter --name '<scenario title>'` |
| Full suite command | `npm run check` (GSD gates only) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HSRC-01 | Manifest path, inline object, and array compose after the standard file, in order | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/hooks-composition.test.ts` | ❌ Wave 2 |
| HSRC-01 | A plugin with a manifest `hooks` field installs without `--partial` and its hooks run (path, inline, array) | cucumber | `npx cucumber-js --profile adapter --name 'manifest declares hooks'` in `features/hook/sources.feature` | ❌ Wave 4 |
| HSRC-01 | `parseHooksValue` forms: standard file keeps bare and wrapped; inline never unwraps | unit | `... --test test/domain/components/hooks.test.ts` | ✅ (add cases) |
| HSRC-02 | Manifest path to the standard file loads it once (spelling variants) | unit + cucumber | `hooks-composition.test.ts`; `configuration.feature` "A manifest that names the convention hooks file keeps the plugin available" (extend with a run assertion) | partial |
| HSRC-02 | Named file without the wrapper, missing, not JSON, escaping, absolute: `unavailable {unsupported hooks}` | unit + cucumber | `hooks-composition.test.ts`; `features/hook/sources.feature` | ❌ |
| HSRC-02 | Stage-time re-check of each named file | unit | `... --test test/bridges/hooks/stage.test.ts` | ✅ (add cases) |
| HSRC-03 | Entry replaces one event (standard file included), keeps another; `[]` clears; `{}` changes nothing | unit + cucumber | `hooks-composition.test.ts`; `sources.feature` | ❌ |
| HSRC-04 | No `plugin.json`: entry hooks only; broken standard file still fails | unit + cucumber | `hooks-composition.test.ts`; `sources.feature` | ❌ |
| HSRC-04 | Entry path or array form: `partially-available`, `--partial` installs the rest, `info` note | unit + cucumber | `test/orchestrators/plugin/info.test.ts`; `sources.feature` | ✅ / ❌ |
| HSRC-04 | `strict: false` conflict: `unavailable`, reason token, both classifiers agree | unit + architecture + cucumber | `test/domain/plugin-resolver.test.ts`; `test/architecture/cross-surface-reason-parity.test.ts`; `sources.feature` | ✅ (add rows) / ❌ |
| HSRC-05 | Install stages the composed value with no re-read; update, enable, and install fill the router from the staged copy | unit | `install-outcome.test.ts`, `update-flow.test.ts`, `enable-disable.test.ts`, `install-flow-ledger.test.ts` | ✅ (rewrite cases) |
| HSRC-05 | One plugin: install, update, reinstall, enable, and `info` report the same hooks | cucumber | `sources.feature` | ❌ |

### Sampling Rate
- **Per task commit:** the touched test files with the quick command, plus `npm run test:coverage:direct -- <path>` for each pair. The commit hook runs `check:commit`.
- **Per wave merge:** `npm run check` on the combined tree.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/domain/hooks-composition.test.ts`: the new pair (lands with the module).
- [ ] `features/hook/sources.feature`: a new feature file, or new scenarios in `configuration.feature`.
- [ ] Harness: the recording-hooks writer for named files, `plugin.json` inline, and entry inline (Cucumber harness, gap 1).

## Security Domain

`security_enforcement` is absent from `.planning/config.json`, so it is enabled.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | `HOOKS_VALIDATOR` (typebox) on every source; the `named-file` wrapper rule |
| V12 Files and Resources | yes | `resolveContainedComponentPath` at resolve time, `assertPathInside` at stage time, `atomicWriteJson` for the staged copy |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A manifest path that reads outside the plugin root (`../`, absolute, symlink) | Information disclosure | `resolveContainedComponentPath` (D-14 refuses every symlink); plugin becomes `unavailable` |
| A file swapped for a link between resolve and stage (TOCTOU) | Tampering | Stage-time `assertPathInside` for each named file |
| Hook commands from a new source run on the user's machine | Elevation of privilege | Same as today's `hooks/hooks.json`: installing a plugin is the consent; no new trust surface beyond the extra sources upstream already runs |
| Author text in notes misroutes a classifier | Spoofing (of a reason) | New arms placed before substring arms; parity test rows |
| Absolute paths in debug output | Information disclosure | `hookDebugLog` redaction (D-SG-35) |
| A huge or deeply nested named file | Denial of service | Same bound as today's `hooks/hooks.json` read (none). Not new; no action this phase |

## Sources

### Primary (HIGH confidence)
- Repository source read this session: `domain/hooks-resolution.ts`, `domain/components/hooks.ts`, `domain/components/hooks/partition.ts`, `domain/components/hooks/schema.ts`, `domain/plugin-resolver.ts`, `domain/resolver-types.ts`, `domain/component-paths.ts`, `shared/path-containment.ts`, `domain/components/plugin.ts`, `domain/manifest.ts`, `bridges/hooks/stage.ts`, `bridges/hooks/event-router.ts`, `orchestrators/plugin/{install-outcome,update-swap,enable-disable,install-flow-ledger,install-cascade,install-flow-results,info,shared,install.messaging}.ts`, `shared/probe-classifiers.ts`, `shared/debug-log.ts`, `shared/concerns/hooks.ts`, `persistence/state-io.ts`
- Tests and features: `test/domain/hooks-resolution.test.ts`, `test/domain/plugin-resolver.test.ts`, `test/orchestrators/plugin/list-flow.test.ts`, `test/domain/components/hooks.test.ts`, `test/architecture/hooks-foundation.test.ts`, `test/architecture/cross-surface-reason-parity.test.ts`, `features/hook/configuration.feature`, `features/lib/{hook-files,published-marketplace,path-marketplace,mcp-server-files}.ts`, step definitions under `features/step_definitions/`
- `.planning/phases/02-hook-sources/02-CONTEXT.md`, `02-UPSTREAM-PROBE.md` (Claude Code 2.1.346), `.planning/REQUIREMENTS.md:30-35`, `.planning/phases/01-hook-runtime-foundation/01-08-SUMMARY.md`
- Skills: `cucumber` (SKILL.md, layout.md), `local-verification` (SKILL.md, commands.md)

### Secondary (MEDIUM confidence)
- `.planning/codebase/{STACK,CONVENTIONS,ARCHITECTURE}.md` (dated 2026-12-07; the code reads above agree with them where checked)

### Tertiary (LOW confidence)
- None. No web source was used. The upstream contract comes only from the phase's probe file.

## Metadata

**Confidence breakdown:**
- Code map (readers, schemas, classifiers, containment): HIGH. Every site was read or grepped this session.
- Recommended design: MEDIUM. It fits the gates and the precedents, but no code was run.
- Pitfalls: HIGH for 1, 2, 3, 6 (read from code); MEDIUM for 4, 5, 7.

**Research date:** 2026-12-14
**Valid until:** 2027-01-13, or until a merge from `main` touches `domain/` or the hooks bridge

## Questionable decisions

1. **Symlinks under D-14.** CONTEXT asks to skip or dedupe symlinked paths. The containment rule refuses them, which under D-RG2-02 makes the plugin `unavailable`. Upstream loads it. Recommended: keep D-14, record the divergence, and drop the two symlink scenarios. The maintainer may prefer a hooks-only `realpath` rule, but that relaxes a security decision for one component kind.
2. **A missing named file makes the plugin `unavailable`.** Upstream keeps the plugin partly loaded with "Path not found". Today such a plugin is `partially-available` and installable with `--partial`. D-RG2-02 makes it worse for users of exactly the plugins this phase means to help, when an author ships a stale path. It follows "fail closed on corrupt data", but a missing optional file is not clearly corrupt data.
3. **Claude Code's text for the unavailable cases is invisible without a new channel.** SC2 and HSRC-04 promise the text. The cheapest path (debug line) may not meet them; the honest path (an `info` note per case) adds catalog states. See Open Question 1.
4. **`invalid manifest` for the `strict: false` conflict.** It fits, but `invalid manifest` today means a malformed `userConfig`. A user who sees it may look for a schema error that does not exist.
5. **Reading the entry's `strict` without adding it to the entry schema.** This avoids breaking whole marketplaces on a non-boolean `strict`. It means `strict: "false"` (a string) is ignored, not refused. Upstream's treatment of a non-boolean entry `strict` is not in the probe.

## Resolutions after the research

The orchestrator settled the open questions on 2026-12-14, after a second upstream probe (`02-UPSTREAM-PROBE.md`, section 9). `02-CONTEXT.md` holds the decisions. Where this section and an earlier section of this file differ, this section and `02-CONTEXT.md` are right.

1. **Open Question 1:** Claude Code's sentence reaches the user as an `info` `note:` line, from a typed field on the resolver arm that is never saved. It covers a malformed source, the `strict: false` conflict, and the entry's path or array form. Rows carry the reason token only.
2. **Open Question 2:** D-14 stays. A hooks path with a symbolic link in it is a malformed source. Claude Code follows such a link (probed), so D-RG2-02 records the divergence, and BACKLOG gets `HOOKSRCSYMLINK-01`. A cucumber scenario pins the refusal.
3. **Open Question 3 and assumption A2 are reversed.** The probe shows that an empty value (`"hooks": {}`, `"skills": []`, `"commands": []`, `"agents": []`) starts the conflict. An entry declares a component when it holds the key, whatever the value.
4. **Open Question 4:** the standard file's own read stays as it is.
5. **A non-boolean entry `strict`** is ignored, as today. Claude Code sets that entry aside and refuses its install (probed). BACKLOG gets `ENTRYSTRICTTYPE-01`.
6. **A file named twice** gets a debug line and no `info` note.
