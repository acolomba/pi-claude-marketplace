# Fixes of the review and the audit, part B: skills, fields, agents, and workflows

The commits are `a0973da` (workflows), `e82376d` (skills and commands), and `ee0c4d8` (agents). No code of the program changed.

## Findings of the review

| Finding | What was done | Commit |
| --- | --- | --- |
| WR-05 | New scenario: a skill with 1,025 hooks registers none of them. The row cites it beside the scenario of the matchers. | `e82376d` |
| WR-06 | In the `parallel` example, the first function waits for the third, so functions that run in turn never end. A new scenario starts a workflow with `tokenBudget` 500000 and one agent, and it checks the total, what is spent, and what remains. | `a0973da` |
| WR-07 | A new step reads the phase and the label of each agent from the progress entries that the engine writes into the session. The three rows about the label and the phase say so in a note, and also that no scenario shows the view on the screen. `workflow.meta.phases` has a note only: see "Left undone". | `a0973da` |
| WR-08 | The scenario checks the body of the plugin's agent in the model's call, and that the call ran on the session's model. The plugin is now installed with `--map-model`, because without it a value such as `haiku` is not written, and the scenario could not tell it from `inherit`. | `a0973da` |
| IN-04, second half | `workflow.behavior.failed-agent-gives-null` has a limit: the user cannot stop one agent of a run. | `a0973da` |
| IN-07, first half | The scenario about the model of a phase stands in `features/workflow/agent-steps.feature`. Two citations changed. | `a0973da` |

## Rows of the audit that were not `ok`

| Row | Verdict | What was done | Commit |
| --- | --- | --- | --- |
| `skill.behavior.fork-model-and-effort` | write | The effort scenario also checks that the session keeps the level `medium` and gets no run settings entry. | `e82376d` |
| `skill.behavior.fork-without-a-terminal` | note | Note about print mode. | `e82376d` |
| `skill.behavior.hooks-size-limit` | note | A scenario in place of the note: see WR-05. | `e82376d` |
| `skill.behavior.shell-block-in-the-text` | write | The block sets a variable in one line and prints it in the next, for a skill and for a command. | `e82376d` |
| `skill.behavior.skill-rules-in-disallowed-tools` | cite | Cited, after the scenario was read. | `e82376d` |
| `frontmatter.command.agent` | note | Note: shown for a skill only, and the same code reads the field. | `e82376d` |
| `frontmatter.skill.agent` | write | Three new scenarios: `Plan`, `general-purpose`, and `agent` without `context: fork`. | `e82376d` |
| `frontmatter.skill.model` | write | The scenario is an outline with `haiku`, `claude-haiku-5-5`, and `inherit`. | `e82376d` |
| `skill.variable.CLAUDE_PLUGIN_DATA` | cite | Cited, after the scenario was read. | `e82376d` |
| `agent.behavior.agents-start-agents` | note | Note about the third level. | `ee0c4d8` |
| `agent.behavior.background-call` | write | The hook scenario checks that the notice about the ended agent reaches the model. The row also cites the fork scenario, which shows the text of the child, and a note tells the two apart. | `ee0c4d8` |
| `agent.behavior.built-in-names-in-a-fork` | write | Cites the scenarios of `Plan` and `general-purpose`. | `ee0c4d8` |
| `agent.behavior.file-that-does-not-parse` | reword | New text: a simple mistake is repaired. One more citation. The pages under `docs/` already said it right. | `ee0c4d8` |
| `agent.behavior.mcp-tools-in-the-tool-list` | write | Both scenarios, one for each MCP implementation, grant `mcp__plugin_demo_stub__*`. | `ee0c4d8` |
| `agent.tool.Task` | cite | Cited, after the scenario was read. | `ee0c4d8` |
| `frontmatter.agent.disallowedTools` | write | One cell of the scenario is a YAML list. | `ee0c4d8` |
| `frontmatter.agent.tools` | write | One cell of the scenario is a YAML list. | `ee0c4d8` |
| `workflow.agent.label` | note | Step and note: see WR-07. | `a0973da` |
| `workflow.agent.phase` | note | Step and note: see WR-07. | `a0973da` |
| `workflow.behavior.failed-agent-gives-null` | false | Limit with PLDG-07: see IN-04. The note now speaks of the unknown model only. | `a0973da` |
| `workflow.global.budget` | write | New scenario: see WR-06. | `a0973da` |
| `workflow.global.parallel` | write | Changed example: see WR-06. | `a0973da` |
| `workflow.global.phase` | note | Step and note: see WR-07. | `a0973da` |
| `workflow.meta.phases` | note | Note about the two views. | `a0973da` |

## Checks

- Each new or changed check failed once with a wrong value or with the behavior taken away. Then the 18 scenarios passed together under the `adapter` profile, and the one changed scenario of the `builtin` profile passed there.
- Line numbers in `docs/skills-commands-compatibility.md` and `docs/hooks-compatibility.md` follow the moved scenarios. The pages under `docs/research/` keep the numbers of their day.
- ESLint was killed for lack of memory in the first commit. Its cache was filled folder by folder with the same rules, and the hook then passed for each commit.

## Behavior that did not work

- The user cannot stop one agent of a workflow run. The engine stops only the whole run, and its script does not go on. This was read in the source of release 3.15.0 and not run. The row has a limit with PLDG-07, because no requirement names it.

## Left undone

- No scenario shows the progress view on the screen, or the plan of `workflow.meta.phases` before the first agent starts. During the first agent, the engine's event log on the disk already counts all three phases. A check of it would hold the private format of that log, so no scenario was written.
- In the scenario of a background `Agent` call, the child of the test setup ends with an error, because it does not know the scripted model. So that scenario shows that the notice comes, and not a good result.
- IN-05 waits for the maintainer.
