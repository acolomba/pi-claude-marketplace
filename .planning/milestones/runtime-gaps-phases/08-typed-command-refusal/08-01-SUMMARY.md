---
phase: 08-typed-command-refusal
plan: 01
subsystem: skills
tags: [skills, commands, user-invocable, alias-menu, frontmatter]
status: complete
requires:
  - phase: 07-skill-and-command-model
    provides: "the shared plugin name table (`createPluginNamesCache`) that the alias handler and the typed-line resolver read"
provides:
  - "`isUserInvocable` in `domain/user-invocable.ts`: Claude Code's `user-invocable` value rule for skills and commands (D-RG8-03)"
  - "`PluginNames.notUserInvocable`: the Pi names of the loaded bridged skills (`skill:<generated name>`) and commands (the template name) that the user may not type; their aliases stay in `aliases`"
  - "`aliasPiName(target)`: the Pi name of the item that an alias names"
  - "Pi's terminal menu leaves out the alias of a skill or command that the user may not type; Pi's own rows stay (D-RG8-04)"
  - "two menu scenarios and two retitled listing scenarios"
affects: [08-02 typed refusal resolver, 08-03, 08-04 records]
tech-stack:
  added: []
  patterns:
    - "One read pass, two readers: the plugin name table carries the not-user-invocable set, so the menu and the later refusal agree"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/user-invocable.ts
    - test/domain/user-invocable.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - test/orchestrators/skill-alias-state.test.ts
    - test/edge/skill-aliases.test.ts
    - test/edge/skill-read.test.ts
    - test/orchestrators/typed-expansion.test.ts
    - test/orchestrators/run-settings/tool-call-doubles.ts
    - features/skill/aliases.feature
    - features/slash-command/aliases.feature
    - features/skill/frontmatter.feature
    - features/slash-command/frontmatter.feature
key-decisions:
  - "D-RG8-03 as built: no own key, or the boolean true, the number 1, or a string whose toLowerCase() is true, yes, on, or 1, runs; every other value refuses; a staged file that cannot be read is not listed"
  - "D-RG8-04 as built: the alias menu filters on aliasPiName(target) in notUserInvocable; the alias stays in the table for the typed refusal"
requirements-completed: []
duration: 20min
completed: 2026-12-19
actuals:
  tokens: 3700
  tasks: 2
  commits: 2
plan_head_before: a9c58790dd8ba5614584139657806e519aa3817c
plan_head_after: fb15480a9f5111b7d6459917526dcaa49f951b8d
---

# Phase 8 Plan 01: Not-user-invocable Table and Alias Menu Summary

One reader now applies Claude Code's `user-invocable` rule to staged skills and commands. The plugin name table lists the items that the user may not type, and Pi's terminal menu stops offering their aliases. Pi's own rows stay, and the two listing scenarios now say so in their titles.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 9e764737 | feat(skills): hide the alias of a skill the user may not type |
| 2 | fb15480a | test(skills): pin the command menu and name pi's own listing rows |

`actuals.tokens` is chars/4 over the added and removed lines of the two commits (14,711 characters). The plan estimated 130,000; this plan was far smaller than the estimate.

The commit hook's `npm run check:commit` passed on its first pass for both commits. The first commit staged the shared test support file `test/orchestrators/run-settings/tool-call-doubles.ts`, so the hook ran every source-test pair.

## Red step for each scenario

Each run was anchored by title under the adapter profile.

- `Pi's terminal menu leaves out the alias of a skill the user may not type` (features/skill/aliases.feature:291): run on the HEAD production code (a9c58790) before the table and the filter. Red at `Then pi's terminal menu offers these slash commands:`: the menu had an extra row `demo:quiet | | Works in the background.` beside `demo:quick`. Green after the filter.
- `Pi's terminal menu keeps the template row and leaves out the alias of a command the user may not type` (features/slash-command/aliases.feature:176): run once with the filter of `aliasProvider` taken out (the predicate replaced by one that keeps every entry), then restored byte for byte. Red at `Then pi's terminal menu offers these slash commands:`: the menu had an extra row `demo:hush | | Runs the hidden check.` beside Pi's own `demo:hidden` row. Green with the filter.
- The two retitled scenarios (features/skill/frontmatter.feature:309 and features/slash-command/frontmatter.feature:116) are guards of the D-RG8-04 residual. Only their title lines changed (one changed line in each file at fb15480a). They passed before and after: Pi still lists `/skill:demo-quiet` and the template `/demo:hidden`.

Unit red runs: `test/domain/user-invocable.test.ts` failed before the module existed (import error). The `loadPluginNames` and `aliasPiName` cases failed before the table change (no export `aliasPiName`). Both provider cases in `test/edge/skill-aliases.test.ts` failed with the filter taken out.

## Guard mutations

Each mutation was applied, the named check was run, and the file was restored and checked with `cmp`.

| Mutation | Check that failed |
|----------|-------------------|
| `Object.hasOwn(frontmatter, "user-invocable")` replaced by `"user-invocable" in frontmatter` | the inherited-key case, and the bare-string case (`in` throws on a string) |
| `value.toLowerCase()` replaced by `value.trim().toLowerCase()` | the row `" true "` |
| the catch path of `entryClaim` sets `userInvocable: false` | `a staged skill or command that cannot be read is not listed as not user-invocable` |
| the menu filter keeps every entry | both provider cases and both menu scenarios (above) |
| a scenario inserted above the cited lines of `features/skill/aliases.feature`, in a scratch copy of `features/` and `docs/` | the citation loop printed nine stale citations and exited 1 |

## Verification

- Task 1 `<verify>`: the nine unit files passed; direct coverage of `user-invocable.test.ts`, `skill-alias-state.test.ts`, and `skill-aliases.test.ts` exited 0; the five grep checks held; `npm run typecheck`, `npm run lint`, `npm run fallow`, and `npm run check:features` exited 0; the anchored run printed `1 scenario (1 passed)`; the citation loop found no stale citation; `features/skill/aliases.feature` passed under the adapter profile (16 scenarios).
- Task 2 `<verify>`: the two unit files passed; both direct coverage runs exited 0; `npm run check:features` exited 0; the anchored run printed `1 scenario (1 passed)`; both retitled lines matched; the citation loop found no stale citation; the three feature files passed under the adapter profile (47 scenarios, 534 steps).
- The builtin profile was not run here. The orchestrator's `npm run check` runs both profiles.

## Deviations from Plan

None in what was built. Two small additions:

- `loadPluginNames` filters the claims through a private `refused(claim)` predicate, so the skill and command lines share one test of `userInvocable`.
- `aliasCache` and `aliasSuggestions` in `test/edge/skill-aliases.test.ts` take an optional `notUserInvocable` set (default empty), so the provider cases can list a refused item. The other cases are unchanged.

## Questionable decisions

- The new `aliasPiName` cases in `test/orchestrators/skill-alias-state.test.ts` sit at the top level, as every case of that file does. The unit test rules ask for one `describe()` per entrypoint; the file never had one, so adding a single `describe` would have mixed two forms.
- The skill provider case lists a native `skill:demo-quiet` item for the prefix `/demo:qu`, which Pi's real menu would not draw for that prefix. It is there only to show that Pi's items pass through the filter unchanged.
- A staged file that cannot be read is not listed, as the plan says (T-08-02). The menu then still offers its alias, and a typed line is not refused; the start still aborts with `unreadableSkillMessage` or `unreadableCommandMessage` before any body is filled. A maintainer may prefer to fail closed here.
- The value rows `0x1` (runs), `1.0` (runs), `"1"` (runs), `On` (runs), `Y` (refused), `[true]` (refused), and `" true "` (refused) were not probed in Claude Code; they follow the plan's table (RESEARCH Q3, marked as assumed). Pi's YAML reads `0x1` and `1.0` as the number 1.
- The retitled command scenario says "pi lists every template it loads". The extension could keep a not-user-invocable command's file out of Pi's prompt paths, but `run_plugin_command` and the plugin name table read Pi's loaded list, so the file stays loaded. That choice is the plan's; D-RG8-04 records it as a Pi limit.

## Paths on which a refused line still starts something

This plan refuses nothing yet; 08-02 adds the refusal. After this plan, a typed `/demo:quiet`, `/skill:demo-quiet`, `/demo:hidden`, or `/hush` still runs. Pi's own menu rows for such items stay, by design (D-RG8-04). The table cannot know of a staged file that Pi loaded but no state record lists, or one that `update` rewrote after the table was loaded (RESEARCH Pitfall 6); the refusal resolver of 08-02 inherits these fail-open edges.

## Notes for the next plan

- `PluginNames.notUserInvocable` holds `skill:<generated name>` for skills and the template name for commands. `aliasPiName(target)` maps an alias target to the same form, so the refusal resolver can test `notUserInvocable.has(aliasPiName(target))` for an alias and `notUserInvocable.has(token)` for a template or `/skill:` token.
- The alias of a refused item stays in `aliases`, so the resolver can name the typed form.
- Every `PluginNames` literal in the tests now has `notUserInvocable: new Set()`.
- No `docs/` row changed. `docs/skills-commands-compatibility.md:397` still says the field is "still listed, and runs when you type it"; 08-04 rewrites it. Its citations of the two retitled scenarios still point at Scenario lines.
- FMRUN-07 stays open.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/domain/user-invocable.ts
- FOUND: test/domain/user-invocable.test.ts
- FOUND: 9e764737
- FOUND: fb15480a
