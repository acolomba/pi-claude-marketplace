# Fixes of part A: the gate and the hooks

The findings come from `02-REVIEW.md` and from the row audit of the hook areas: 276 rows, 247 of them `ok`, and 29 below.

Commits: `4366dc5` (the gate), `93ab8ab` (the comments), `1e71dbf` (the scenarios and the rows).

## Findings of the review

| Finding | What was done | Commit |
| --- | --- | --- |
| WR-01 | `EVENT_ID` also reads `hook.exit.<Event>` and `hook.matcher.<Event>`. Only the row `hook.event.<Event>` itself must be shipped when the code admits the event, so an exit or matcher row may stay `open`. No event is reported twice | `4366dc5` |
| IN-01 | The header says that one naming citation is enough, and that component kinds are compared in one direction. `AREAS` holds the number of rows of each area, and an area with fewer rows fails. The finding says how to lower the number on purpose. `STRUCTURE.md`, `STACK.md`, and the skill `local-verification` say it too | `4366dc5` |
| WR-03 | A new scenario runs two `SessionEnd` hooks with `timeout` 60. The one of half a second finishes, and the one of 3 seconds is stopped. The row cites it, and its note says that a unit test checks the 1.5 seconds | `1e71dbf` |
| WR-04 | The row also cites the scenario with 12 prompt and 4 agent hooks | `1e71dbf` |
| IN-03 | The row also cites the scenario of an MCP tool hook on `SessionStart` | `1e71dbf` |
| IN-04, first half | The note says that an unknown word has the same effect | `1e71dbf` |
| IN-06 | The three comment lines are wrapped. The debug text of `wire-protocol.ts` stays, as the brief says | `93ab8ab` |
| IN-07, second half | The three givens that nothing used are gone | `1e71dbf` |

The gate was tried on a scratch copy with `--root`, and no fault was committed:

| Trial | Result |
| --- | --- |
| The ledger as it is | accepted |
| `hook.exit.PermissionRequest` or `hook.matcher.PermissionRequest` set to `shipped` | refused |
| `hook.exit.PermisionRequest` or `hook.matcher.PermisionRequest`, misspelled | refused |
| `hook.event.PermissionRequest` set to `shipped` | refused |
| `hook.exit.PreToolUse` set to `open` | accepted, as intended |
| `hook.event.PreToolUse` set to `open` | refused |
| Half of `hook-output.json` deleted, or all rows of `skills.json` but one | refused |
| One row added to an area | accepted |
| An area file or an event row deleted | refused |

## Rows of the audit

All rows were changed in `1e71dbf`.

| Row | Verdict | What was done |
| --- | --- | --- |
| `hook.input.PostToolUse.duration_ms` | note | The note says that only a unit test shows that the time of the hooks before the call is left out |
| `hook.input.PostToolUseFailure.duration_ms` | note | The same note |
| `hook.input.Notification.notification_type` | cite | Cites the scenario with a matcher for another type |
| `hook.input.SubagentStop.agent_type` | cite | Cites the scenario with three agents and a matcher for each |
| `hook.input.UserPromptSubmit.prompt` | cite | Cites the outline with a command, a skill, and a skill alias |
| `hook.behavior.long-output-goes-to-a-file` | reword | The sentence now names the text that a hook adds for Claude and the `systemMessage`, as the documentation of Claude Code does. A line of `docs/hooks-compatibility.md` that said "Output" says "Context" |
| `hook.output.*.continue` | write | Two new scenarios: a `Stop` hook and a `SubagentStop` hook that answer `false` beside a hook that blocks. The first replaces a citation that could not fail. The scenario of a stopped prompt now also checks that no call reaches the model |
| `hook.output.*.stopReason` | write | The scenario has a second prompt, and the call of the model holds the reason. Its title says so |
| `hook.behavior.types-for-each-event` | cite | Cites the three scenarios of `SessionStart` with HTTP, MCP tool, and command hooks |
| `hook.env.CLAUDE_EFFORT` | cite | Cites the outline with `low`, `medium`, and `high`. The note names `xhigh` and `max` |
| `hook.env.CLAUDE_PLUGIN_DATA` | cite | Cites the scenario of an update that keeps the files |
| `hook.handler.agent.prompt` | note | The note says that a unit test shows the backslash |
| `hook.handler.command.onFailure` | write | New scenario with `continue` |
| `hook.handler.http.onFailure` | note | The note says that unit tests check a written `continue` |
| `hook.handler.mcp_tool.onFailure` | note | The same note |
| `hook.handler.prompt.prompt` | write | New example with an escaped `$ARGUMENTS` |
| `hook.type.agent` | cite | Cites the scenario in which the subagent reads a file |
| `hook.type.command` | cite | Cites the scenario in which the model gets the output |
| `hook.behavior.matcher-exact-name` | cite | Cites the scenario in which the start of a name selects nothing |
| `hook.matcher.PreCompact` | cite | The scenario of an automatic compaction now has `PreCompact` hooks for `manual` and `auto`, and only `auto` runs. Its title changed, and the row of `PostCompact` cites the new title |
| `hook.matcher.SessionEnd` | cite | Cites the scenarios of `resume` and `other` |
| `hook.matcher.SessionStart` | cite | Cites the scenarios of `startup`, `resume`, `compact`, and `fork` |
| `hook.matcher.UserPromptExpansion` | cite | New scenario: the hook whose matcher names the typed skill runs, and the one for another name does not |
| `hook.behavior.other-exit-code-shows-an-error` | cite | Cites the scenario with a `PreToolUse` hook |
| `hook.behavior.prompt-and-agent-hooks-in-parallel` | cite | See WR-04 |
| `hook.exit.PostModelSwitch` | write | The scenario checks that the next prompt runs on the new model |
| `hook.exit.SessionStart` | cite | Cites the scenario in which the next prompt reaches the model |
| `hook.exit.UserPromptSubmit` | cite | The scenario that the row cites now checks that the prompt reaches the model in no call. So no second citation is needed |
| `hook.notification.idle_prompt` | cite | Cites the scenario of the first key. The note says that a unit test checks the 60 seconds |

The texts under `thin` in `02-map/` follow these changes, and `02-MAP.json` is joined again.

## How each new check failed first

Each fault stood in the working tree for one run only.

| Check | The fault |
| --- | --- |
| The time limit of `SessionEnd` | A limit of 10 seconds gave `quickslow`, and a limit of 0.2 seconds gave no `quick` |
| `Stop` and `SubagentStop` with `continue: false` | A block that wins over `continue: false` |
| The stop reason in the next turn | A fixed reason in place of the `stopReason` |
| `onFailure: continue` | `continue` read as `block` |
| The escaped `$ARGUMENTS` | A backslash that stays |
| `PreCompact` with the matcher `auto` | The trigger `manual` for each compaction |
| A matcher that names a skill | A matcher that selects every name |
| The model after a `PostModelSwitch` hook | The old model as the expected value |
| The blocked prompt reaches no call | A hook that exits with code 1, and for `continue: false` a hook that answers `true` |

The changed scenarios pass under the profile `adapter`, and the one with the tag `@mcp` also under `builtin`.

## Behaviors that did not work

None. No row changed its state, and no limit was added.

## Threat Flags

None -- no security-relevant surface was introduced.
