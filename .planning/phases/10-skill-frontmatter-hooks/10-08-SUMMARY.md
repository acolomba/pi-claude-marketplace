---
phase: 10-skill-frontmatter-hooks
plan: 08
subsystem: hooks
tags: [hooks, skills, environment, dedupe, cucumber]
status: complete
requires: [10-07]
provides:
  - "`SkillHookDataReferenceError` (`shared/errors-bridges.ts`): `readonly plugin` (`<plugin>@<marketplace>`) and Claude Code's refusal text"
  - "the skill branch of `prepareHookEnv` (`bridges/hooks/hook-env.ts`, private `pluginDataOf`): a skill entry gets `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` and no `CLAUDE_PLUGIN_DATA`, and the data directory is not asked for"
  - "the skill refusal of `planSpawn` (`bridges/hooks/spawn-helpers.ts`, private `refuseSkillDataReference`): a skill entry whose command or string argument holds `${CLAUDE_PLUGIN_DATA}` throws before any fill or spawn"
  - "`dedupeHooks` (`bridges/hooks/dispatch.ts`): the merged entry takes the later copy's `handlerDecl` and `origin`"
  - "three scenarios at the end of `features/skill/hooks.feature`"
affects: [10-09, 10-10, 10-11, 10-12, 10-15]
tech-stack:
  added: []
  patterns:
    - "a hook's environment and spawn plan branch on the routed entry's `origin`, in the helpers that both dispatch lanes share"
    - "a merged D-CF5-10 entry keeps the first copy's position and routing fields and the last copy's handler and origin"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/errors-bridges.ts
    - test/shared/errors-bridges.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
    - test/bridges/hooks/hook-env.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts
    - test/bridges/hooks/spawn-helpers.test.ts
    - test/bridges/hooks/dispatch-exec.test.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - test/bridges/hooks/dispatch.test.ts
    - features/skill/hooks.feature
key-decisions:
  - "D-RG10-03: a skill hook gets the plugin root and the project directory, not the plugin data directory; an inherited or lane `CLAUDE_PLUGIN_DATA` is deleted after every spread"
  - "D-RG10-03: a skill hook whose command or string argument names `${CLAUDE_PLUGIN_DATA}` fails as an ordinary run failure with Claude Code's text (A6)"
  - "D-RG10-03 (D-CF5-10): a command that the plugin's hooks and its skill both declare runs once, as the skill's hook, because the merged entry takes the later copy's origin and the skill's copy is flattened later"
requirements-completed: []  # FMRUN-06 and FMRUN-08 stay open until the phase ends
duration: 63min
completed: 2026-12-20
actuals:
  tokens: 12000
  tasks: 2
  commits: 2
plan_head_before: 066bb7d886f78d30d0eb6c8316324ade92b39c88
plan_head_after: f4770d7c2857ef6dbadab31161f781d47c8ab7e8
---

# Phase 10 Plan 08: Skill Hook Environment Summary

**A skill hook now runs with Claude Code's environment: the plugin root and the project directory, never the plugin data directory, and a skill hook that names `${CLAUDE_PLUGIN_DATA}` fails with Claude Code's text before it spawns. A command that the plugin's hooks and its skill both declare runs once, as the skill's hook. Three scenarios prove it, and each fails when its one production line is mutated.**

## Performance

- **Duration:** about 63 min (base commit 066bb7d8 at 10:17 UTC; Task 1 committed 11:01 UTC; Task 2 committed 11:17 UTC; then this record)
- **Tasks:** 2 of 2
- **Files:** 11 modified, none created
- **Wall time of `features/skill/hooks.feature`** (D-CF1-16): `npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature` took 37 s of wall time for 11 scenarios (cucumber reports 0m 32.3s, 3m 25.7s of step time over its parallel workers), `156 steps (156 passed)`. After Task 1 it took 37.1 s for 10 scenarios. One scenario alone takes 22 to 23 s on this machine today.

## Commits

| Step | Commit | Title |
|------|--------|-------|
| Task 1 | fae9a2e7 | feat(hooks): keep the plugin data directory from skill hooks |
| Task 2 | f4770d7c | fix(hooks): run a shared skill hook with the skill's environment |

Each task commit's hook ran `npm run check:commit` and passed on its first pass. Before each, `SKIP=npm-check pre-commit run --files <the staged files>` passed.

## Task 1: the environment and the refusal (fae9a2e7)

`shared/errors-bridges.ts`: `export class SkillHookDataReferenceError extends Error { readonly plugin: string; constructor(plugin: string) }`, right after `ShellFormOptionReferenceError`. `name` is `SkillHookDataReferenceError`; `plugin` is `<plugin>@<marketplace>`; the message is exactly

`Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).`

The doc comment cites D-RG10-03 and Claude Code 2.1.348.

`bridges/hooks/hook-env.ts`:

- private `async function pluginDataOf(entry, vars, loc): Promise<string | undefined>`: `undefined` for `entry.origin.kind === "skill"`, with no `loc.pluginDataDir` call; otherwise it awaits `loc.pluginDataDir(entry.marketplace, entry.pluginId)` (the old containment call, moved with its comment) and returns `vars.pluginData`.
- `prepareHookEnv` (signature unchanged) sets `CLAUDE_PLUGIN_DATA: pluginData` where it did before and, after the whole literal (after `process.env`, the options, the lane's `extra`, the session env), deletes `env.CLAUDE_PLUGIN_DATA` when `pluginData` is `undefined`, in the form of the `CLAUDE_EFFORT` delete. A plugin entry's object is built exactly as before. `hookPathVars` is unchanged.

`bridges/hooks/spawn-helpers.ts`: `planSpawn` (signature unchanged) now starts with `refuseSkillDataReference(entry, [command, ...argsList])`, before the exec fill and the shell-form option check. The private helper throws `SkillHookDataReferenceError` when the entry's origin is a skill and a string field holds `${CLAUDE_PLUGIN_DATA}`.

Neither dispatch lane changed. The sync lane (`dispatch-exec.ts`) turns the throw into `{ kind: "noop", failure: { kind: "run", error } }`; the async lane (`async-rewake/registry.ts`) writes its `async-rewake: spawnAndRegister threw (...)` debug line.

Unit cases (all titled `D-RG10-03: ...`): the error's text and plugin (`errors-bridges.test.ts`); the refusal of a shell-form command, an exec-form command, and an exec-form argument, the exec fill of a skill hook, and a shell-form skill hook with no reference (`spawn-helpers.test.ts`); no `CLAUDE_PLUGIN_DATA` over an inherited `undefined`, `""`, and a path, each with a lane value, and the data directory asked for a plugin hook only (`hook-env.test.ts`); the environment and the refusal in each lane (`dispatch-exec.test.ts`, `async-rewake/registry.test.ts`).

`features/skill/hooks.feature`: every skill-hook run row of the eight earlier scenarios lost `CLAUDE_PLUGIN_DATA`. In the seven tables that hold only skill hooks the column is gone; in "A skill's hooks run after its plugin's hooks" the column stays, `plugin-guard` keeps the data folder, and `skill-guard` has an empty cell. The recorder writes only the `CLAUDE_*` variables that are set, and the table drops a column that no record has, so an empty cell reads the same as a value of "" (the unit cases cover an inherited "").

New scenarios:

- **"A skill hook gets the plugin root and the project directory but not the plugin data directory"** (line 201): a plugin hook `plugin-log` and a skill hook `skill-log`, both PreToolUse `Bash`; after `/skill:demo-guard` and one bash call, both rows show the same root and project directory, the plugin row the data folder, and the skill row an empty cell.
- **"A skill hook that names the plugin data directory does not run"** (line 226): skill hooks `observer` and `data-hook` (shell form, `arguments` `["${CLAUDE_PLUGIN_DATA}"]`); the run table shows only `observer`, and the user sees `info | PreToolUse:Bash hook error: Failed to run: Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).`

Plugin hooks keep their environment. The cases that pin it: hook-env `applies every SessionStart environment precedence layer`, `gives the three path values that the hook environment exports`, `restores exact process properties after an unsafe plugin name is refused`, and `asks for the plugin data directory of a plugin hook and not of a skill hook`; spawn-helpers `fills Claude's three path variables into exec-form arguments ...`, `leaves a shell-form command's placeholder text to the shell`, `replaces each placeholder of one argument once ...`, and `D-PG10-10: fills plugin options into an exec-form command ...`; the plugin rows of both lanes; and the `plugin-guard` and `plugin-log` scenario rows.

### Red runs (Task 1)

Unit red, tests written on the source of 066bb7d8: `errors-bridges.test.ts` and `spawn-helpers.test.ts` failed to load (`SyntaxError: ... does not provide an export named 'SkillHookDataReferenceError'`); `hook-env.test.ts` failed 4 cases (the three inherited rows and the asks-for case); `registry.test.ts` failed both new cases; in `dispatch-exec.test.ts` the environment case failed, and the refusal case first hung, because the wrongly spawned child never closed. The executor stopped that run, changed the case to close a spawned child, and re-ran it: it failed with `actual: { kind: 'noop' }` (no failure). Green: 366 of 366 over the five files.

Scenario red (each file copied to `tmp/red-run/10-08a-<name>` first, restored from the copy, checked with `cmp -s`):

| # | Mutation (one line) | Scenario | Failing step |
|---|---------------------|----------|--------------|
| R1 | `hook-env.ts` `pluginDataOf`: `if (entry.origin.kind === "skill" && false) {` | environment (line 201) | `Then the hooks record these runs in any order:` (`14 steps (13 passed, 1 failed)`): the `skill-log` row had `{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo` where the table says empty |
| R2 | `spawn-helpers.ts` `planSpawn`: `// refuseSkillDataReference(entry, [command, ...argsList]);` | refusal (line 226) | `Then the hooks record these runs:`: an extra `data-hook` row ran (its `${CLAUDE_PLUGIN_DATA}` argument expanded to nothing) |

Green: five runs in a row of each new scenario by name, one command at a time, each `1 scenario (1 passed)`, 22.1 to 22.8 s each; then the feature file, `10 scenarios (10 passed)`.

### Guard mutations (Task 1)

The script `/tmp/claude-1000/s/097340913929/scratchpad/10-08-mutate.py` copied each file to `tmp/red-run/10-08a-mut-<file>`, mutated it, ran the hook-env and spawn-helpers tests, restored it, and checked the restore.

| # | Mutation | Cases that failed |
|---|----------|-------------------|
| G1 | no `delete env.CLAUDE_PLUGIN_DATA` | the three inherited rows and the asks-for case |
| G2 | the refusal reads the command only | the exec-form argument row |
| G3 | the refusal ignores the origin | four plugin pins: the three-path-variable fill, the shell-form literal, the one-pass fill, the option fill after the path variables |
| G4 | a skill entry still calls `loc.pluginDataDir` | the asks-for case |

## Task 2: a shared command runs as the skill's hook (f4770d7c)

`bridges/hooks/dispatch.ts` `dedupeHooks`: the merged entry is now `{ ...first, handlerDecl: entry.handlerDecl, origin: entry.origin }`. Which fields come from which copy:

- From the **first** copy: the position in the bucket, `scope`, `marketplace`, `pluginId`, `resolvedSource`, `claudeEvent`, `matcher`, `rawMatcher`, `declarationIndex`, `ifPredicate`, and `options`. The D-CF5-10 key holds `resolvedSource`, the handler type, the shell, the command, the arguments, and `if`, so two copies always share the first four routing fields and their `if`; the matchers may differ, but `matchingHooks` filters each copy by its own matcher before the dedupe.
- From the **last** copy: `handlerDecl` (as before) and `origin` (new).

The doc comment says why: the rebuild flattens a skill's hooks after its plugin's (`rebuildRoutingTablesWith`, `event-router.ts`), so a command that both declare runs once, as the skill's hook, with the skill's environment (D-RG10-03). The key holds `resolvedSource`, so a copy in another plugin never merges. Two starts of skills of one plugin that declare the same command merge as well; the share flattened last gives the origin.

**Consequence.** A shared command that names `${CLAUDE_PLUGIN_DATA}` runs as the plugin's hook, with its data folder, until the skill starts; once the skill has started, it runs as the skill's hook and is refused with Claude Code's text. That follows from the decision as locked (the skill's copy wins); it is recorded as questionable decision 10.78, with the other option.

Unit case (`test/bridges/hooks/dispatch.test.ts`, the `hook dedupe (D-CF5-10)` describe block): `D-RG10-03: runs a command that the plugin and its skill both declare once, with the skill copy's origin and fields`. The plugin copy's command is `guard ${CLAUDE_PLUGIN_DATA}`, matcher `Bash`, timeout 5; the skill copy has the same command, matcher `*`, timeout 9, and a skill origin; a hook of another plugin sits between them. One run of the bucket without the skill copy gives the plugin copy with the plugin origin; one run with it gives one entry at the first position with matcher `Bash`, timeout 9, and the skill origin, then the other plugin's hook. The case asserts on the entries that the executor receives (a recording executor), not through `recordExecutorCall`, whose copy of an entry has no `origin`. The refusal of a skill-origin entry that names `${CLAUDE_PLUGIN_DATA}` is Task 1's `spawn-helpers` pin; together they pin the consequence.

Scenario **"A command that the plugin's hooks and the skill both declare runs once, as the skill's hook"** (line 251): the plugin's hooks and the skill both declare the recording hook `guard` (PreToolUse, `Bash`, default shell form), so the two commands are the same text and share the D-CF5-10 key. After `/skill:demo-guard` and one bash call, the hooks record one PreToolUse row of `guard` with the plugin root and the project directory and no `CLAUDE_PLUGIN_DATA` column.

### Red runs (Task 2)

Unit red, the case written on the source of fae9a2e7: it failed on the third executor call, `origin: { kind: 'plugin' }` where the case expects the skill origin (timeout 9 already came from the skill copy).

Scenario red:

| # | Mutation | Failing step |
|---|----------|--------------|
| R0 | none: the scenario on the source of fae9a2e7 (before the change) | `Then the hooks record these runs:` (`14 steps (13 passed, 1 failed)`): one row, with the extra column `CLAUDE_PLUGIN_DATA` = `{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo` |
| R1 | `dispatch.ts` `dedupeHooks`: `: { ...first, handlerDecl: entry.handlerDecl },` (the old expression, one line; the plan's red run) | the same step, `14 steps (13 passed, 1 failed)`, the same extra column and value |

`dispatch.ts` was copied to `tmp/red-run/10-08b-dispatch.ts` before R1, restored from the copy, and checked with `cmp -s` (identical) before the green runs. Both red runs show ONE row, so the dedupe already merged the two copies; only the origin was wrong. Green: five runs in a row by name, one command at a time, each `1 scenario (1 passed)`, 22.1 to 23.2 s each; then the feature file, `11 scenarios (11 passed)`.

## Verification

- Task 1's whole `<verify>` block passed after its commit (exit 0), the earlier executor's record: `git diff --quiet -- extensions`, the five unit files (366 of 366), direct coverage of the three pairs, `npm run typecheck`, `npm run fallow`, `npm run check:features`, and the two scenarios (`2 scenarios (2 passed)`). `npm run lint` exit 0 before that commit.
- Task 2's whole `<verify>` block passed after its commit (exit 0): `git diff --quiet -- extensions`, `test/bridges/hooks/dispatch.test.ts` (342 of 342), direct coverage of the pair, `npm run typecheck`, `npm run fallow`, `npm run check:features`, and the feature file (`11 scenarios (11 passed)`, `156 steps (156 passed)`). `npm run lint` and `npm run fallow` exit 0 before the commit (lint first found one missing blank line after the executor's block in the new case).
- `npm run check` was not run here; the orchestrator runs it after this plan.

## Deviations from Plan

1. **[Plan detail] The two dispatch test files got cases** (Task 1, two each), though the plan's `<files>` lists only the three pairs; the orchestrator asked for one case per lane, and `<verify>` runs both files (questionable 10.77).
2. **[Plan detail] The refusal scenario adds a running `observer` skill hook** beside the refused one, so the table proves the skill started; the plan said the hook "records no run" (10.76).
3. **[Plan detail] The environment scenario pairs a plugin hook with the skill hook** so the empty cell shows the contrast (10.75).
4. **[Orchestrator note] Every earlier skill-hook row of `features/skill/hooks.feature` dropped `CLAUDE_PLUGIN_DATA`** in Task 1's commit; the plugin-guard row keeps it.
5. **[Plan detail] Task 1's sync refusal unit case first hung in its red run** and was changed to close a wrongly spawned child, so a red run fails instead of hanging.
6. **[Comment policy] The error's doc comment names Claude Code 2.1.348** instead of "the probe", so no planning artifact appears in a source comment.
7. **[Plan detail] Task 2's scenario also ran red on the unchanged source (R0)**, besides the plan's one-line mutation (R1).
8. **[Plan detail] Task 2's unit case runs the bucket twice**, without and with the skill copy, so it shows the origin change that the skill's start causes; it asserts on the executor's entries, not through `recordExecutorCall`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-10-17: the inherited and lane `CLAUDE_PLUGIN_DATA` is deleted after every spread (hook-env rows over inherited `undefined`, `""`, and a path, each with a lane value; guard G1; the two lane cases). T-10-18: the refusal runs before any fill or spawn in both forms (spawn-helpers rows, both lane cases, scenario R2; guards G2, G3). T-10-19: the merged entry takes the later copy's origin, so a command shared with `hooks.json` runs with the skill's narrower environment once the skill has started (the D-CF5-10 unit case, scenario R0 and R1).

No path was found on which a skill's hook runs when it must not. The dedupe change adds no entry: it only chooses which copy's origin a merged entry carries. When a skill's share is dropped (disable, uninstall, update, `endSkillHooks`), the rebuild leaves only the plugin's copy, which runs as the plugin's hook again. Not covered by this plan: `once` (10-09), limits (10-10), `/reload` and the session entry (10-11).

## Questionable decisions

Appended to `tmp/runtime-gaps-questionable-decisions.md`:

- **10.70** The refusal text stops at "(${CLAUDE_PLUGIN_DATA} is plugin-only)."; whether Claude Code's message also holds the `Command: ...` line that the probe's debug log showed after it is not verified.
- **10.71** The refusal is an ordinary run failure that the user sees (A6); `onFailure: "block"` blocks; the async lane writes only its debug line.
- **10.72** Only the literal `${CLAUDE_PLUGIN_DATA}` in a string command or a string argument is refused.
- **10.73** A lane's own `CLAUDE_PLUGIN_DATA` is removed from a skill hook too.
- **10.74** A skill hook's environment skips the data folder's name and containment check.
- **10.75** The environment scenario puts a plugin hook and the skill hook in one table.
- **10.76** The refusal scenario has a second skill hook that runs.
- **10.77** Both dispatch lanes have their own unit cases.
- **10.78** The skill's copy of a shared command wins, so a shared command that names `${CLAUDE_PLUGIN_DATA}` runs as the plugin's hook before the skill starts and is refused after; the other option keeps the plugin's copy, so the command keeps its data folder.
- **10.79** A merged entry takes only `handlerDecl` and `origin` from the later copy; its matcher, position, and other routing fields stay the first copy's.

## What the next plans must know

- A merged D-CF5-10 entry carries the LAST copy's `origin` (for a command shared with `hooks.json`, the skill's; for a command that two skill starts of one plugin share, the start flattened last). Plan 10-09's `once` spend reaches only the origin that the merged entry carries. Its `onceCopies` must decide, from Claude Code's behavior, whether a spent skill copy also stops the plugin's own copy of the same command; today the next run after the spend would carry the plugin's origin again.
- After a skill starts, a command it shares with `hooks.json` runs with the skill's environment: no `CLAUDE_PLUGIN_DATA`, and a reference to it is refused.
- `features/skill/hooks.feature` holds 11 scenarios (the last at line 251); the whole feature takes about 37 s of wall time.
- The run table of a skill hook has no `CLAUDE_PLUGIN_DATA` column: `... | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |`.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/shared/errors-bridges.ts, extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts, extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts, extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts, features/skill/hooks.feature
- FOUND: fae9a2e7, f4770d7c (ancestors of HEAD)
