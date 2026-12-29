---
phase: 03-install-values-and-unset-options
plan: 04
subsystem: plugin-options
tags: [userConfig, configure, option-values, json-output, output-catalog, scope-roots]
requires:
  - "domain/option-state.ts: unsetOptionsOf"
  - "orchestrators/plugin/option-save.ts: the search of the installed records"
  - "persistence/saved-options.ts: readSavedOptions"
  - "shared/option-remedies.ts: CORRECT_SAVED_OPTIONS"
provides:
  - "domain/option-state.ts: optionStatesOf, the one test of whether an option is set"
  - "orchestrators/plugin/option-list.ts: listPluginOptions"
  - "shared/notification-types.ts: PluginOptionStanding, PluginOptionState, PluginOptionList, PluginOptionsSurface"
  - "shared/notification-dispatch.ts: notifyPluginOptions, for the outcome kind plugin-options"
  - "shared/notification-resolve.ts: IS_RAW_OUTCOME"
  - "edge/scope-roots-gate.ts: configure with only a plugin is a read"
affects: [configure, info, tab completion, json output, documentation]
actuals:
  tokens: 41000
  tasks: 3
  commits: 3
plan_head_before: 06a7cc02c3cd6ac274e485dcfebc9a9824d38b9b
plan_head_after: 63b11a28f0a04be5b511a5e02491146da4d45084
tech-stack:
  added: []
  patterns:
    - "A list of options holds the state of each option and has no member for a value or a default, so no output can show one"
    - "A plugin author's title and a reason go on one line, without control characters, before the text shows them"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts
    - test/orchestrators/plugin/option-list.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/option-state.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/configure.ts
    - extensions/pi-claude-marketplace/edge/router.ts
    - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - schema/claude-plugin.schema.json
    - features/plugin/configure.feature
    - features/plugin/shared-scope-roots.feature
    - docs/output-catalog.md
    - docs/json-output.md
key-decisions:
  - "The reason below an option that is not usable is the sentence of the resolver as it is, with the key at its start"
  - "A default that is too long for a variable, with no saved value, counts as not set and not as not usable"
requirements-completed: []
duration: 40min
completed: 2026-12-27
status: complete
---

# Phase 3 Plan 04: The option list of configure Summary

**`/claude:plugin configure <plugin>@<marketplace>` without a pair lists the plugin's options, says of each whether it is required, sensitive, and set, and names the next step, as text and as the new JSON kind `plugin-options`. It takes no lock, writes nothing, and shows no value.**

## Performance

- **Duration:** about 40 minutes of this session, after the reading
- **Completed:** 2026-12-27
- **Tasks:** 3, in 3 commits
- **Files:** 38, all in the plan's `files_modified`

## Accomplishments

- A user sees every option of an installed plugin with its state, in the terminal and as JSON (D-PO3-05). The install count and the list use one test for "set" (D-PO3-02).
- The list is right for a plugin of both scopes, for a plugin without options, for a disabled plugin, for a held state lock, and for saved values that cannot be read.
- While both scope roots are one folder, the list warns once and reads the shared store as the user scope (ISO-01). With a second argument, `configure` stays refused.
- The usage error for a missing pair is gone, with its catalog state.

## Task Commits

1. **Task 1: List the options of a plugin** - `2ebb376` (feat)
2. **Task 2: Unreadable values, no options, and two scopes** - `efd7b75` (feat)
3. **Task 3: A read while both scope roots are one folder** - `63b11a2` (feat)

## Names for the next plans

```ts
// domain/option-state.ts: the one place for the state of an option
function optionStatesOf(schema: UserConfigSchema, saved: SavedPluginOptions | undefined): readonly PluginOptionState[];

// shared/notification-types.ts
type PluginOptionStanding =
  | { state: "set" | "not-set" }
  | { state: "not-usable" | "unreadable"; reason: string };
type PluginOptionState = PluginOptionStanding & { key; title; required; sensitive };

// shared/notification-grammar.ts, private: optionWords(option), onOneLine(text)
// orchestrators/plugin/option-save.ts: installedPlugins(request, scopes), now exported
```

- For 03-05: `info` can call `optionStatesOf` and show `optionWords(option)`. That function is private in `notification-grammar.ts`, where the text of `info` is made too. Put an author's text through `onOneLine`.
- For 03-06: `configure demo@fixtures` is a complete line now. The scenario "Enter after the plugin of configure does not run the command" in `features/plugin/command-completion.feature` and the argument count of `configure` in the completion code still say that it is not.
- For 03-07: `docs/env-vars.md` does not name the list yet. The other documents that name the reads of a shared store can name `configure` with only a plugin.
- For Phase 4: `standingOf` in `domain/option-state.ts` decides the state. The last line of the list is left out when every option is sensitive (`pluginOptionStep` in `notification-grammar.ts`), and that rule changes when `configure` can save a secret.

## How the scenarios failed before the code

Task 1, all four scenarios: `At least one KEY=VALUE pair is required.` with the old usage line, as a `usage-error` in place of the expected result.

Task 2:

- Values that cannot be read: the last line was `Set values with /claude:plugin configure demo@fixtures KEY=VALUE.`
- No options: the terminal showed no line `demo@fixtures has no options to set.`, because the output was a heading with no option below it.
- The same options in both scopes: the result had two equal lists, one with the scope `project` and one with `user`.
- Different options: the terminal showed `Options for demo@fixtures:` twice, and no heading named a scope.
- The disabled plugin with a held lock passed at once. The plan marks it as a guard.

Task 3: the result was `scope-roots-refused` with severity `error` in place of the warning and the list.

## Checks

| Check | Result |
| ----- | ------ |
| The six feature files of the plan, profile `adapter` | 327 scenarios passed |
| Direct coverage of the 11 changed source files with code | complete |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | exit 0 |
| `npm run lint -- --concurrency 1` | exit 0 |
| `npm run schema:generate` after the last commit | no change |
| Commit hook with `check:commit` | green for each of the 3 commits |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The decision whether a raw kind is an outcome is now a table**
- **Found during:** Task 1
- **Issue:** One more `case` put `isRawOutcome` in `notification-dispatch.ts` over fallow's limit of 20 for cyclomatic complexity.
- **Fix:** The table `IS_RAW_OUTCOME` in `shared/notification-resolve.ts`, beside `RAW_SURFACE_SEVERITY`, replaces the function. A kind without a row is a type error. The table cannot stand in the dispatch module, because `test/architecture/presentation-sink.test.ts` allows no new text there. No outcome changed.
- **Commit:** `2ebb376`

**2. [Rule 1 - Bug] Positions and one count that a new kind moves**
- **Found during:** Task 1
- **Issue:** `test/shared/notification-wire.test.ts` names nine schema members by position, and the catalog test pins the number of bytes. `docs/json-output.md` said "twenty-nine kind sections", which was wrong before this plan too.
- **Fix:** Each position is one higher, the pinned bytes are lower by the 122 bytes of the removed state, and the document says thirty-one.
- **Commit:** `2ebb376`

### Differences from the plan's text

- The reason below an option that is not usable starts with the key: `depth: It takes a number between 1 and 5.` The plan's sample leaves the key out. The sentence comes from `domain/option-values.ts`, and the save and the load show it in this form.
- `PluginOptionState` is a union and not one interface with an optional `reason`. The type requires a reason for the last two states and allows none for the first two. The JSON form is as planned.
- `RefusedOption.cause` has a third member, `length`, which the plan does not name. See the questionable decisions.
- `test/orchestrators/plugin/option-save.test.ts` needed no change: `installedPlugins` is covered through the save, and through the list in the new test file.
- The part of the removed catalog state that describes the other usage errors of `configure` moved to the introduction of its section.

## Questionable decisions

1. **The list counts as a read while both scope roots are one folder.** Why: it writes nothing, as `list` and `info` do. Alternative: refuse it with every other `configure`. Cost to change: one branch in `edge/scope-roots-gate.ts` and one scenario. The last line of the list still names the command that saves, which is refused there; the warning above it says so.
2. **No last line when every option is sensitive.** Why: `configure` refuses such a value until secrets can be set. Alternative: a sentence that says so. Cost: one function in the grammar.
3. **The last line says to correct the file while the saved values cannot be read.** Why: `configure` can refuse to write such a file. Cost: the same function.
4. **A sensitive option with a value in `claude-plugins.json` is "not usable", with the reason.** Why: the resolver refuses it, and the file is not the place for it (D-PO1-02). Alternative: "not set". Cost: one condition in `standingOf`.
5. **The JSON states are `set`, `not-set`, `not-usable`, and `unreadable`.** Why: the other closed sets use hyphens for such tokens. Cost: high after a release, because scripts read them.
6. **A default that is too long for a variable gives "not set" when nothing is saved.** Why: the states speak of what the user saved, and there is no saved value to correct. A saved list that is too long gives "not usable". Alternative: "not usable" for the default too. Cost: one condition.
7. **A `state.json` of the project that does not load gives the row that a save gives: the plugin's row in the user scope.** Why: the plan asks for the same rows. The row does not say which scope failed. When both files fail, the list names the project's failure and a save names the user's. Alternative: a `state.json [project]` row for both commands. Cost: small, but it changes the save too.
8. **Two records are equal only when each field of each option is equal**, the description and the default included. Two lists can therefore look the same. Why: D-PO3-05 compares whole values, and a user can then see that the versions differ. Cost: one comparison.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigations of the plan are in place. T-03-17: no type and no schema member can hold a value, a unit test shows that the schema refuses `value` and `default`, and a scenario checks that no result contains the saved value or the default. T-03-18: only a line with at most one argument is a read, and the refusal row with a pair is unchanged. T-03-19: a title and a reason stand on one line without control characters.

## Self-Check: PASSED

- `extensions/pi-claude-marketplace/orchestrators/plugin/option-list.ts` and `test/orchestrators/plugin/option-list.test.ts` exist.
- `2ebb376`, `efd7b75`, and `63b11a2` are ancestors of HEAD.
- `option-list.ts` imports nothing from `transaction/` and nothing from `platform/git.ts`.
