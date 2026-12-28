---
phase: 03-install-values-and-unset-options
plan: 01
subsystem: plugin-options
tags: [userConfig, install, unset-options, state-json, json-output, status-cache]
requires:
  - "persistence/saved-options.ts: readSavedOptions"
  - "domain/user-config.ts: resolveOptions, parseUserConfig"
provides:
  - "domain/option-state.ts: unsetOptionsOf, the one count of the options that are not set"
  - "orchestrators/plugin/install.messaging.ts: unsetOptionsLine"
  - "orchestrators/plugin/install-flow-results.ts: unsetOptionsReport"
  - "shared/notification-types.ts: UnsetOptionCount, and the member unsetOptions of a cascade"
  - "The JSON fields unsetOptions.count and unsetOptions.required of a cascade payload"
  - "loadState leaves the kind userConfig and its note out of a record of an earlier release"
affects: [install of an installed plugin, install --config, info, hooks with unset options, documentation]
actuals:
  tokens: 53200
  tasks: 3
  commits: 3
plan_head_before: bd14c6fb3fb609123ed3fc982413510f65b7a50b
plan_head_after: 85ea920ff38c60dc7204647910ece3705ab5cf95
tech-stack:
  added: []
  patterns:
    - "A count of unset options is two numbers; no message names an option or a value"
    - "A read of state.json cleans in memory what an earlier release wrote, and nothing writes for that"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/option-state.ts
    - test/domain/option-state.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/shared/probe-classifiers.ts
    - extensions/pi-claude-marketplace/shared/completion-cache.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-present.ts
    - extensions/pi-claude-marketplace/shared/notify-context.ts
    - extensions/pi-claude-marketplace/shared/notify-reasons.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - schema/claude-plugin.schema.json
    - docs/output-catalog.md
    - docs/json-output.md
key-decisions:
  - "promotedRowOutcome is async and reads the report itself, because one more branch in installPluginWithTransaction passes the complexity limits"
  - "A saved value that fits its option counts as set, also when a server cannot use it"
requirements-completed: []
coverage:
  - id: D1
    description: "A plugin with an unset required option installs without --partial, and another unsupported part is the only reason for a partial install"
    requirement: OPTREQ-01
    verification:
      - kind: automated_ui
        ref: "features/plugin/options.feature#A plugin with a required option that has no value installs without --partial (D-PO3-01)"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/options.feature#A plugin with an unset required option and a theme is partial for the theme alone (D-PO3-01)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A record that an earlier release wrote as partial for an unset option reads as fully installed, and no command writes it for that"
    requirement: OPTREQ-01
    verification:
      - kind: automated_ui
        ref: "features/plugin/options.feature#A plugin that an earlier release recorded as partial for an unset option shows as fully installed (D-PO3-01)"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/options.feature#Updating a disabled plugin that an earlier release recorded as partial for an unset option writes nothing (D-PO3-01)"
        status: pass
      - kind: unit
        ref: "test/persistence/state-io.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "An install says how many options are not set, how many of them are required, and which command sets them, as text and as two JSON numbers"
    requirement: OPTREQ-02
    verification:
      - kind: automated_ui
        ref: "features/plugin/options.feature#An install says how many options are not set and how many of them are required (D-PO3-02)"
        status: pass
      - kind: unit
        ref: "test/domain/option-state.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts"
        status: pass
    human_judgment: false
duration: 80min
completed: 2026-12-27
status: complete
---

# Phase 3 Plan 01: An install with options that are not set Summary

**A plugin with an unset required option installs without `--partial`, the reason `options not set` is gone from every list, records of 0.24.0 read clean, and the install says in one line and in two JSON numbers how many options are not set.**

## Performance

- **Duration:** about 80 minutes
- **Completed:** 2026-12-27
- **Tasks:** 3
- **Files modified:** all of the plan's `files_modified`, and no other file

## Accomplishments

- An unset required option gives no verdict on the plugin (D-PO3-01). The resolver no longer asks for the options, and the reason is gone from the type, the schema, the catalog, the scenarios, and the tests. The status cache has format 10.
- `loadState` leaves the kind `userConfig` and its note out of each record in memory. The generation stays 4, and nothing writes the record for that.
- The result of an install carries `N userConfig options not yet set (M required) -- run /claude:plugin configure <id> KEY=VALUE.` and `"unsetOptions":{"count":N,"required":M}` (D-PO3-02). The severity stays as it was.

## Task Commits

1. **Task 1: Install without `--partial`** - `f5faf0b` (feat)
2. **Task 2: Records of an earlier release** - `dfafc1b` (feat)
3. **Task 3: The line and the two numbers** - `85ea920` (feat)

## Names for the next plans

```ts
// domain/option-state.ts
function unsetOptionsOf(schema: UserConfigSchema | undefined, saved: SavedPluginOptions): UnsetOptionCount | undefined;

// orchestrators/plugin/install.messaging.ts
function unsetOptionsLine(pluginId: string, unset: UnsetOptionCount): string;

// orchestrators/plugin/install-flow-results.ts
function unsetOptionsReport(cwd: string, pluginId: string, schema: UserConfigSchema | undefined):
  Promise<Pick<CascadeNotificationMessage, "advisories" | "unsetOptions">>; // the last argument of notifyWithContext
```

- For a plugin that is already installed, the schema comes from its record. The private `recordedUserConfigOf(record)` in `install-flow-results.ts` gives it. Export it when another file needs it. A `userConfig` that does not parse gives `undefined`, and so no line.
- `declaredRowOutcome` (the `(skipped)` row) and the failed rows do not call the report. A plan that wants the line there passes the report as the last argument of `notifyWithContext`.
- `installPluginWithTransaction` in `install-flow-ledger.ts` stands at the complexity limits (20 and 15). One more branch in it fails `npm run fallow`. Put new conditions into the functions of `install-flow-results.ts`.
- The table step `the command reports these results:` needs the columns `unset options count`, `unset options required`, and `advisories` for an install that leaves options unset.
- The step `the installation record of the plugin {string} in the {word} scope is partial for the unset required option {string}, as an earlier release wrote it` rewrites a record to the form of 0.24.0.
- `docs/env-vars.md` (the two list items on a `required` option without a default, near line 416) still describes the old rule and the old reason. Plan 03-05 owns that text.
- The comment of `unsetOptionNotes` in `orchestrators/plugin/info.ts` still names a `--partial` install. Plan 03-04 replaces that note.

## How the scenarios failed before the code

Task 1, a run with 45 scenarios and 7 failures:

- "A plugin with a required option that has no value installs without --partial (D-PO3-01)": the severity was `error`, `needs reload` was `false`, and the row was `partially-available` with the reason `options not set` and the hint `partial-install`.
- "A plugin with an unset required option and a theme is partial for the theme alone (D-PO3-01)": the reasons were `options not set, unsupported component` in place of `unsupported component`.
- "Info names the required options of a plugin that are not set (D-PG10-06)": the status was `partially-available` with the reason `options not set`.
- "Info no longer names a required option that has a saved value": its install without `--partial` failed as `partially-available`.
- Three scenarios of `features/mcp-server/options.feature` with a required option failed at the same install.

Task 2:

- "A plugin that an earlier release recorded as partial for an unset option shows as fully installed (D-PO3-01)": the `list` row was `partially-installed` with `unsupported component` in place of `installed` with no reason.
- "Updating a disabled plugin that an earlier release recorded as partial for an unset option writes nothing (D-PO3-01)": the update wrote the record again, and its size went from 2102 to 1981 bytes. So this scenario is no guard.
- With the old source, the three unit rows on cleaning failed, and the nine rows on a wrong shape passed. So a wrong shape fails with the same text as before.

Task 3: the three new scenarios that are no guards failed in the same way. `unset options count`, `unset options required`, and `advisories` were missing from the result (`- 'unset options count', - '2'`, `- 'unset options required', - '1'`, `- 'advisories', - '2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.'`). The scenario with one optional option missed `1`, `0`, and the line without the part on required options. The 16 older scenarios that change in Task 3 failed on the same three fields.

The two guards of Task 3 were seen to fail with their rule switched off once:

- "An install says nothing about options that all have a saved value": with a count that ignores saved values, the result carried `2` and `1` and the line.
- "An install does not count the options of a dependency": with a count of the dependency's options, the result carried `1` and `1` and the line.

## Checks

- Closing scenario runs: 204 of the adapter profile over `options`, `install`, `install-dependencies`, `import`, `partial-install`, and `configure`; 107 over `list-filters`, `update`, and `apply`; 52 over the two mcp-server files; 33 of the builtin profile. All passed.
- `npm run test:coverage:direct --` with every changed source file: full coverage. `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`: exit 0. `npm run schema:generate` changes nothing.
- The commit hook ran `check:commit` green for each of the three commits. `npm run check` was not run, as the plan says.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The promoted row reads its report itself**

- **Found during:** Task 3
- **Issue:** The plan lets the arm `promoted` read the report and pass it on. The branch on `orchestrated` that this needs took `installPluginWithTransaction` to 21 and 16, over the limits of 20 and 15.
- **Fix:** `promotedRowOutcome` is async, takes `cwd`, and reads the report where it already knows that the call is not orchestrated. The read still runs after the lock is released, and the result is the same.
- **Files modified:** `install-flow-results.ts`, `install-flow-ledger.ts`, and the test of the first
- **Commit:** `85ea920`

**2. [Rule 3 - Blocking] The loop over the records of a marketplace is a function of its own**

- **Found during:** Task 2, in the first run of the commit hook
- **Issue:** The loop took `loadState` over the cognitive limit.
- **Fix:** `forgetUnsetOptionKinds(plugins)` holds the loop.
- **Commit:** `dfafc1b`

### Differences between the plan and the code

- **One of the 17 older scenarios that Task 3 names does not change.** "An install whose filled option value is too long for a variable holds the server back and says so" (`features/mcp-server/saved-options.feature`) saves a value that fits its option. Only the text that the server would get is too long. By the plan's own rule the option is set, so the install says nothing. The scenario compares every field, and it now guards this.
- **"A remote server keeps its OAuth setting when options stand side by side in its headers"** compared no fields of the result. It got a table with every field.
- **The reasons row stays in the two `info` scenarios of Task 1.** The plan says that it goes. The JSON holds an empty list, and the table shows it as an empty cell.
- **`userConfigNoteReasons` is gone.** The plan keeps it with its one arm. It was one line with one caller, so the line stands in the caller.
- **The two scenarios of Task 3 with saved values use the user scope.** The step that saves options by hand needs an existing `claude-plugins.json` of the user scope.

## Questionable decisions

1. **The JSON `schemaVersion` stays 1, although the reason `options not set` left the closed list.**
   - What the user sees: a script that knows the old reason never meets it again.
   - Why: `docs/json-output.md` asks for a new version when a field goes or changes its meaning, and no field did.
   - Alternative: version 2. Cost to change: every consumer must accept a new number.
2. **While the saved values cannot be read, every option counts as not set.**
   - What the user sees: the line counts all options and names `configure`, which refuses such a file with a reason.
   - Why: the plugin gets none of the values then, and the load names the fault (D-PO1-08).
   - Alternative: no line, or a line that names the file. Cost to change: one condition in `unsetOptionsReport` and one text.
3. **A sensitive option with a value in `claude-plugins.json` counts as not set.**
   - What the user sees: the line counts it, although `configure` cannot save it yet.
   - Why: no part of the plugin gets that value (D-PO1-02).
   - Alternative: leave sensitive options out of the count until they can be saved. Cost to change: one filter in `unsetOptionsOf`. The numbers would then differ from Claude Code's.
4. **The line also stands under a plugin that landed disabled and under a dependency that the user now installs by name.**
   - What the user sees: the same line as after any install. The `(skipped)` row of a declaration has none.
   - Why: both are successful installs of the named plugin. A declaration installs nothing.
   - Alternative: only the `installed` row. Cost to change: one argument in each place.
5. **A saved value that fits its option counts as set, also when one server cannot use it.**
   - What the user sees: the notice on the held-back server and no count.
   - Why: `configure` would accept the same value, so "not yet set" would be wrong.
   - Alternative: count it. Cost to change: the count must read the plugin's servers.
6. **An install record whose `userConfig` does not parse gives no line when its plugin is installed by name.**
   - What the user sees: the installed row alone. The load reports the record as unreadable (D-PG10-25).
   - Why: nobody can count options that do not parse.
   - Alternative: a line that says so. Cost to change: a new text and a new JSON form.
7. **A record is cleaned only when its lists hold texts alone.**
   - What the user sees: a damaged file fails with the same error as before.
   - Why: the cleaning must not hide a fault from the validator, or move the position that the error names.
   - Alternative: clean what can be cleaned. Cost to change: the error texts of damaged files change.

Until plan 03-03, a hook that names only the variable of an unset required option runs without that variable, as it did after an install with `--partial`. The plan accepts this.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The mitigations of the plan are in place. T-03-01: two scenarios compare the whole result while dummy values are saved, and it holds none of them. T-03-02 and T-03-03: unit rows on wrong shapes, on a theme beside the option, and on an interrupted update. T-03-05: a unit row on a cache file of format 9.

## Self-Check: PASSED

Both created files exist, and the three commits are in the branch.
