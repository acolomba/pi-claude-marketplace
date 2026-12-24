---
phase: "17"
slug: "close"
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-23"
---

# Close validation

## Test Framework

| Property | Value |
| --- | --- |
| Framework | `node:test`; cucumber-js |
| Config file | `cucumber.json`; no file for `node:test` |
| Quick run, unit | `npm run test:coverage:direct -- <source or test path>` |
| Quick run, behavior | `npm run test:cucumber:profile -- --profile adapter features/<file>.feature` |
| Documents under test | `npm run test:unpaired` |
| Full suite | `npm run check` |

Never run `node --test` with an empty list of files. Use a hermetic home: the npm scripts do.

## Phase Requirements to Test Map

| Req | Behavior | Type | Command | Exists |
| --- | --- | --- | --- | --- |
| HSRC-06 | one bare reinstall gives two plugins in two scopes their hooks | behavioral (adapter profile; the builtin profile runs only tagged scenarios) | `npm run test:cucumber:profile -- --profile adapter features/plugin/reinstall-earlier-installation.feature` | no, 17-02 |
| FMRUN-08 | the lines for all 20 fields, both kinds | unit | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts` | table no, 17-03 |
| FMRUN-06 | a skill's `once` prompt hook stops after a success | behavioral and unit | `… features/skill/hooks.feature`; `… bridges/hooks/dispatch-prompt.ts` | no, 17-01 |
| FMRUN-02 | `*` refuses every tool | behavioral and unit | `… features/skill/run-tool-limits.feature` | no, 17-01b |
| GAPS-01 | 45 rows, each with a state, each named file exists | script, not committed | count the rows; `test -e` for each path | no, 17-10 |
| GAPS-02 | only companions in `.planning/upstream/`; every SAGAP entry links a file | script, not committed | the `ls … \| grep -v` line above; `grep -c` of the links | no, 17-04 |
| GAPS-03 | the catalog stays in line with the tests; links resolve; no stale line | unpaired tests, throwaway link script, reading | `npm run test:unpaired` | in part |
| GAPS-04 | the entries exist | `grep` in `BACKLOG.md` | - | no, 17-04 |
| GAPS-05 | floors agree | unit | `npm run test:unpaired` (`test/architecture/peer-floor.test.ts`) | yes |
| real Pi | the footer returns; the HTTP hook blocks | manual driver, not committed | `node $TMPDIR/p17-terminal/check.mjs` | no, 17-09 |

## Sampling Rate

- **Per task commit:** the quick command of the row; for a document, the pre-commit hooks.
- **Per wave merge:** `npm run check` when the wave changed a build input (wave 1 and 17-06), as `.agents/skills/local-verification/SKILL.md` says.
- **Phase gate:** `npm run check` green on the combined tree.

## Wave 0 Gaps

None for the framework. Each new test belongs to the plan that needs it. For each scenario, record the failing run without the change.

D-RG17-08 adds one row: `*` beside names, and `mcp__*`, in an agent's `disallowedTools` (behavioral in `features/agent/`, unit in `test/bridges/agents/convert.test.ts`).

## Sign-off

- [ ] Each task has an automated or justified manual check.
- [ ] Each new scenario was seen to fail without its change.
- [ ] Each wave passes the combined npm run check.
- [ ] Every requirement has a closing state with evidence that exists.
