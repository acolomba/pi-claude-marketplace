---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 01
subsystem: plugin-options
tags: [userConfig, pluginConfigs, hooks, option-values]
requires: []
provides:
  - "domain/option-values.ts: savedOptionText, the one rule set for the text of an option value"
  - "persistence/saved-options.ts: readSavedOptions, the one reader of pluginConfigs in the user scope's base config"
  - "resolveOptions(schema, saved?) and recordedOptionsOf(record, saved?), with ResolvedOptions.refused"
  - "HooksHydrationDeps.readSavedOptions: command hooks get the saved values at a load"
affects: [hook refusals, in-session installs, mcp server options, configure command, list and info notes]
actuals:
  tokens: 26900
  tasks: 3
  commits: 3
plan_head_before: 054d670e19a82fa4e28bd1941ebcb31d21703718
plan_head_after: 7e8682469e1b46a729373968f80e285eeb0fc87f
tech-stack:
  added: []
  patterns:
    - "The composition root passes the store reader in; no module below it imports readSavedOptions"
    - "A refused option has a reason and no value, and never falls back to its default"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/option-values.ts
    - extensions/pi-claude-marketplace/persistence/saved-options.ts
    - features/hook/options.feature
    - test/domain/option-values.test.ts
    - test/persistence/saved-options.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/persistence/config-merge.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/index.ts
key-decisions:
  - "A null character in a value is refused, because no process variable can carry one and Node's error would repeat the value"
  - "The length limit also holds for the joined text of a list"
requirements-completed: [OPTST-01, OPTST-03, OPTST-05, OPTUSE-01]
coverage:
  - id: D1
    description: "A saved value reaches a command hook after a reload, in the variable and in the exec form, and wins over the default"
    requirement: OPTUSE-01
    verification:
      - kind: automated_ui
        ref: "features/hook/options.feature#A command hook reads the saved value of a plugin option over its default (D-PO1-04)"
        status: pass
      - kind: automated_ui
        ref: "features/hook/options.feature#An exec-form hook gets the saved value in its command line (D-PO1-04)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A plugin of the project uses the user's value, and the user's local file and the project's files set nothing"
    requirement: OPTST-03
    verification:
      - kind: automated_ui
        ref: "features/hook/options.feature#The local file of the user and the files of a project set no option (D-PO1-01)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-PO1-01: project hydration gives a project's plugin the values that one read of the user scope holds"
        status: pass
    human_judgment: false
  - id: D3
    description: "A value that does not fit and a store that cannot be read give no value and a reason without the value"
    requirement: OPTST-05
    verification:
      - kind: unit
        ref: "test/domain/option-values.test.ts"
        status: pass
      - kind: unit
        ref: "test/domain/user-config.test.ts#refuses every declared option of a plugin whose saved values cannot be read (D-PO1-03)"
        status: pass
      - kind: unit
        ref: "test/persistence/saved-options.test.ts"
        status: pass
    human_judgment: false
duration: 25min
completed: 2026-12-26
status: complete
---

# Phase 1 Plan 01: Saved option values in command hooks Summary

**A value that a user writes under `pluginConfigs` in the user scope's `claude-plugins.json` reaches the plugin's command hooks after `/reload` and wins over the declared default.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-26
- **Tasks:** 3
- **Files modified:** 19, all in the plan's `files_modified`

## Accomplishments

- `readSavedOptions` reads the store once for each hydration. It takes the locations of the user scope only, never throws, and writes nothing.
- `savedOptionText` holds the whole rule set of D-PO1-02. Each refusal names the key and the rule and never the value.
- `resolveOptions` gives the defaults first and then the saved keys in the order of the file, undeclared keys included. A refused option is in `refused` and in no value map.
- Six scenarios cover each path of a saved value into a hook at a load.

## Task Commits

1. **Task 1: One saved text reaches a hook in Pi, end to end** - `fa53007` (feat)
2. **Task 2: The complete rule set for a saved value** - `b00468a` (feat)
3. **Task 3: The other paths of a saved value into a hook** - `7e86824` (test)

## Verification

- `features/hook/options.feature` and `features/hook/process.feature`, adapter profile: 17 scenarios passed.
- Regression check (`lifecycle`, `foreground-children`, `shell-line`, and the options files of plugin, skill, and MCP server): 57 scenarios passed.
- Task 1's scenario failed before the change with `fast` in the variable. The five scenarios of Task 3 passed when they were written, because the code was there. With the store read taken out of the hydration for one run, all six failed, each with the default or without the variable. The change was put back.
- Task 2's tests ran before the rules were written: 65 failed. After it, all passed.
- `npx tsc --noEmit`, `npm run fallow`, and `npm run check:features` passed. The commit hook ran `check:commit` for each commit, with full direct coverage of the staged pairs.

## Decisions Made

See `## Questionable decisions`. The rest follows D-PO1-01 to D-PO1-04 and D-PO1-09.

## Deviations from Plan

- **Titles without values.** The first version of `test/domain/option-values.test.ts` had the saved value in its titles. The rules of the milestone keep option values out of test titles, so each row has a label instead. The titles of the first commit still hold dummy values; the second commit replaced them.
- **Fields of `hydrateScopeFromState`.** It takes one object with the state, the locations, the folder, and the saved values, because a seventh positional parameter would have been one too many.

**Impact on plan:** none.

## Issues Encountered

- The first commit attempt failed because the machine killed ESLint for lack of memory while other executors ran. One ESLint run with a single worker passed and filled the cache, and the next attempt passed. No check was skipped.
- `package-lock.json` was changed in the worktree before this plan started (42 `libc` lines are missing). It is not part of any commit.
- The cache of optional peers was empty. `node scripts/install-test-peers.mjs` filled it, as each cucumber npm script does.

## Questionable decisions

1. **A null character is refused** (named in the plan). No process variable can carry one, and Node's error for it repeats the value. Claude Code has no such rule. The alternative is to let the start of the hook fail. Cost to change: one condition and two test rows.
2. **The length limit also holds for the joined text of a list.** D-PO1-02 states the limit for a value and says only that each item must fit. Without this rule, many short items make a process variable of any length, and the start of the hook fails. Cost to change: one line and one test row.
3. **The line end is checked before the trim.** A saved text that ends with a line feed is refused, although a typed text would be trimmed first. Claude Code's `configure` also refuses a line end at the end. Cost to change: one line.
4. **Spaces around a fitting value stay in the text.** `" 3 "` fits a number and the component gets `" 3 "`, because D-PO1-02 says that the text is `String(value)`. The alternative is to trim it. Cost to change: small, but a component would then see another text than the file holds.
5. **An undeclared key is left out without a word** when its name matches no key pattern or its value has no usable text. Nobody declared the key, so there is no option to refuse. The alternative is a message at the load. Cost to change: `ResolvedOptions` would need one more member.
6. **Wording of this project.** Four sentences have no counterpart in Claude Code: `<key> must be a text, a number, or a boolean.`, `<key> takes one value, not a list.`, `<key> must not hold a null character.`, and `<key> is sensitive, and claude-plugins.json cannot hold its value.` Cost to change: the text and its tests.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- A hook of a plugin that was installed, updated, or enabled in the same session still gets the defaults until `/reload`: `install-flow-results.ts`, `install-cascade.ts`, `update-swap.ts`, and `enable-disable.ts` call `resolveOptions` with no saved values.
- Nothing shows `ResolvedOptions.refused` yet. An exec-form hook that names a refused option already does not start, but with the text of an unset option. A shell-form hook that reads the variable runs without it.
- `refused` is absent, not an empty map, when no option is refused.
- For a record with `userConfig: null` and an unreadable store, `refused` is absent too, because the plugin declares no option.
- The rule function for a typed text is `optionTextRefusal` in `domain/option-values.ts`. It is not exported, because nothing in production imports it yet. The `configure` command needs the export. It checks neither the trim nor an empty text of a string option.
- OPTST-01 is met for the read side only. The command that saves values belongs to a later plan, so the requirement must not be ticked off yet.

## Self-Check: PASSED
