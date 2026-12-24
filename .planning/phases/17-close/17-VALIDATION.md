---
phase: "17"
slug: "close"
status: validated
nyquist_compliant: true
wave_0_complete: true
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
| HSRC-06 | one bare reinstall gives two plugins in two scopes their hooks | behavioral (adapter profile; the builtin profile runs only tagged scenarios) | `npm run test:cucumber:profile -- --profile adapter features/plugin/reinstall-earlier-installation.feature` | no, 17-04 |
| FMRUN-08 | the lines for all 20 fields, both kinds | unit | `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts` | table no, 17-04 |
| FMRUN-06 | a skill's `once` prompt hook stops after a success | behavioral and unit | `… features/skill/hooks.feature`; `… bridges/hooks/dispatch-prompt.ts` | no, 17-01 |
| FMRUN-02 | `*` refuses every tool | behavioral and unit | `… features/skill/run-tool-limits.feature` | no, 17-02 |
| GAPS-01 | 45 rows, each with a state, each named file exists | script, not committed | count the rows; `test -e` for each path | no, 17-10 |
| GAPS-02 | only companions in `.planning/upstream/`; every SAGAP entry links a file | script, not committed | the `ls … \| grep -v` line above; `grep -c` of the links | no, 17-05 |
| GAPS-03 | the catalog stays in line with the tests; links resolve; no stale line | unpaired tests, throwaway link script, reading | `npm run test:unpaired` | in part |
| GAPS-04 | the entries exist | `grep` in `BACKLOG.md` | - | no, 17-05 |
| GAPS-05 | floors agree | unit | `npm run test:unpaired` (`test/architecture/peer-floor.test.ts`) | yes |
| real Pi | the footer returns; the HTTP hook blocks | manual driver, not committed | `node $TMPDIR/p17-terminal/check.mjs` | no, 17-09 |

## Sampling Rate

- **Per task commit:** the quick command of the row; for a document, the pre-commit hooks.
- **Per wave merge:** `npm run check` when the wave changed a build input (wave 1 and 17-08), as `.agents/skills/local-verification/SKILL.md` says.
- **Phase gate:** `npm run check` green on the combined tree.

## Wave 0 Gaps

None for the framework. Each new test belongs to the plan that needs it. For each scenario, record the failing run without the change.

D-RG17-08 adds one row: `*` beside names, and `mcp__*`, in an agent's `disallowedTools` (behavioral in `features/agent/`, unit in `test/bridges/agents/convert.test.ts`).

## Sign-off

- [x] Each task has an automated or justified manual check.
- [x] Each new scenario was seen to fail without its change.
- [ ] Each wave passes the combined npm run check. Not met as written: see "Final evidence".
- [x] Every requirement has a closing state with evidence that exists.

## Final evidence

- The ticks follow the judgment of `17-VERIFICATION.md`, which ran the 24 new scenarios with and without their change.
- After the first wave (`ccd0b3b3`), one integration test timed out and the cucumber part was stopped, so that wave has no passing combined check. The later checks at `ec0a5705` and `29200669` passed. For `ec0a5705`, the integration tests ran as a separate command.
- At `222c0896`, integration, static checks, unpaired tests and direct coverage exited 0. The first cucumber run failed 1 of 3,459 adapter scenarios: `pi` did not exit within 25 seconds. That scenario passed three repeats. A second run of the whole suite passed 3,459 adapter and 271 builtin scenarios. The load of the machine is the likely cause of both timeouts, but it is not proven.
- Two later fixes changed source, `f4480939` and `6303b5e1`. At `ed2064a1`, which holds both, every part of the full check exited 0 on its first run, with 3,460 adapter and 271 builtin scenarios.
- After that, one scenario was added for `6303b5e1` in `features/slash-command/run-tool-limits.feature`. It passes, and it fails on the source of `57b64762`, where the limited command ran.
