# Fix of audit finding U-2 and residual risk 7

`/claude:plugin reinstall` deletes the plugin's data folder after a success. The three program messages and the guide passages that the audit lists sent users to it without saying so. Two messages now recommend `disable` and then `enable`, which keep the data, and the third says what the reinstall deletes. The behavior of `reinstall` did not change, and it has no new option.

## Program messages

| Message | Before | Now | Why |
| --- | --- | --- | --- |
| The load, `pending` or `apply` row of a plugin whose recorded options do not parse (`orchestrators/reconcile/delisted-plugins.ts`) | `Run /claude:plugin reinstall <id> to restore them.` | `Run /claude:plugin disable <id> --scope <scope> and then /claude:plugin enable <id> --scope <scope> to restore them.` | Only enabled records get the row. An enable runs the install ledger, whose last phase writes `userConfig` from the plugin again (`orchestrators/plugin/install-outcome.ts`). The scope is named because `disable` and `enable` with no scope take the project scope first, so they could act on the wrong copy. |
| The failure of an exec-form hook that names an option of such a plugin (`shared/errors-bridges.ts`) | `Run /claude:plugin reinstall <id> to restore them.` | `Disable and enable the plugin to restore them.` | The same repair. The notice cuts this text at 200 characters, so two full commands do not fit. The row above, which each load shows, gives them. |
| The notice of a hook whose script is missing (`bridges/hooks/hook-labels.ts`) | `Run /claude:plugin reinstall <id> --scope <scope> to reinstall it.` | The same, then `This deletes the plugin's data.` | No other command repairs the same cases. An enable keeps the recorded commit (GIT-01), so it cannot bring back a script that only a newer commit holds. An `update` to the same version changes nothing, and `apply` moves a plugin only for a new version or for a component kind that is now supported. |

`features/plugin/options.feature` and `features/mcp-server/options.feature` each have one new scenario that proves the new advice: after a disable and an enable, the options read again and the data file is still there, and a server that the load held back in `mcp-adapter.json` is enabled again.

## Documents

- `docs/output-catalog.md`: the wrong sentence now says that a reinstall changes the installation and its record, and deletes the plugin's data folder after a success (`runPostSuccessMaintenance` in `orchestrators/plugin/reinstall-flow.ts`). The two message texts, the row's remedy and the note on a reinstall that failed partway follow.
- `docs/hooks-compatibility.md`: the two message texts, a link to "Keep a plugin's data" in the `mcp_server` row, and residual risk 7. The advice to read the hooks first now stands above the command and no longer below it.
- `docs/mcp-compatibility.md`: a link in the three passages that name a reinstall for an installed plugin. "Options the install record cannot read" now recommends disable and enable.
- `docs/workflows-compatibility.md` (two passages) and `docs/dependency-resolution.md` (one): a short sentence with the link.
- `CHANGELOG.md`, Unreleased only: the MCP App entry points to the reinstall of the first entry, which has the warning, and two lines name the changed messages.
- `README.md` and `README.es.md` already say it, so they did not change.

Passages that only describe what a reinstall does, or that already link to "Plugins that an earlier release installed", did not change.

## Not changed

- A fourth program message has the same gap, and the audit does not name it. After an update or a reinstall that failed partway, the row says `Plugin "<name>" failed during physical replace. Run /claude:plugin reinstall <id> to repair it.` (`orchestrators/plugin/update-swap.ts`). PUP-6 of the PRD fixes that text, so the coordinator decides. `This deletes the plugin's data.` can follow it.
- A debug line has it too: `run /claude:plugin reinstall <plugin>, or update the plugin to a new version, to stage them` (`orchestrators/skill-hooks.ts`). Disable and enable repair the same thing. The skills guide describes that line, and another executor edits that page.
- `.planning/PROJECT.md`, row D-PG10-25, still names the reinstall command as the cause's remedy. It needs an amendment that names disable and enable. Another executor edits that file.
- `docs/skills-commands-compatibility.md` says that the `{unreadable}` warning shows "until a reinstall (D-PG10-25)". An enable ends it too.

## Red output

The changed texts ran before the code:

- Unit tests: 5 of 153 failed, one for the row, one for the hook error and three for the missing-script notice.
- Scenarios of `features/hook/failures.feature` and `features/plugin/options.feature`: `28 scenarios (24 passed, 4 failed)`. The four hold the row (two) and the missing-script notice (`UserPromptSubmit` and `Stop`). The new text of the hook error stands behind the failing row of its scenario, so that step was skipped, and the unit test shows its failure.
- The new scenarios about disable and enable passed at once, because they prove a behavior that existed. They guard the advice.

## Checks

| Check | Result |
| --- | --- |
| Unit tests of `test/bridges/hooks`, `test/orchestrators/reconcile` and `test/shared` | exit 0, 8879 passed |
| Direct coverage of the three changed modules | exit 0 for each |
| `npm run test:unpaired` | exit 0, with the byte count of the output catalog moved from 72,390 to 72,465 |
| `features/hook/failures.feature`, `features/plugin/options.feature` and `features/plugin/reinstall-earlier-installation.feature`, adapter profile | exit 0, 30 scenarios |
| `features/mcp-server/options.feature` and `features/mcp-server/builtin-options.feature`, both profiles | exit 0, 14 and 13 scenarios |
| Throwaway check of each relative link and anchor in the five changed guides | exit 0, 428 links, none broken |

The full `npm run check` and the whole cucumber suite did not run here. The coordinator runs them after the merge.

## Threat Flags

None. The change touches message texts, tests and documents. The messages show only a plugin id and a scope, which the row or the notice already showed.

## Self-Check: PASSED

Each file named above exists, no test, scenario or guide holds the replaced texts, and the changed links resolve.
