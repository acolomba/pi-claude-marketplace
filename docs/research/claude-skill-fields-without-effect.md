# Claude Code skill fields without an effect

This report is from 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

Claude Code's skills page lists 20 frontmatter fields for a `SKILL.md`. This page is about four of them. In a plugin, `paths` has no effect, neither on a skill nor on a command. `metadata`, `license` and `compatibility` changed nothing in the runs below, but one point about `compatibility` is open. The guide for users is [Skills and slash commands](../skills-commands-compatibility.md).

## Evidence and method

| Label           | What it marks                                                                            |
| --------------- | ---------------------------------------------------------------------------------------- |
| `[probe]`       | A run of Claude Code 2.1.357 on 2026-12-23.                                              |
| `[docs]`        | Claude Code's [skills page](https://code.claude.com/docs/en/skills), read on 2026-12-23. |
| `[binary-read]` | A string in the Claude Code 2.1.357 executable. A string alone does not prove behavior.  |

Each run had its own network namespace with loopback only, a temporary home and a dummy key. A stub model on the loopback address took the place of the real one and wrote down each request, so no request left the machine. All runs used `claude -p` with streamed JSON input, and the plugin came from `--plugin-dir`.

The 20 fields of the page are `name`, `description`, `when_to_use`, `argument-hint`, `arguments`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context`, `agent`, `background`, `hooks`, `paths`, `shell`, `metadata`, `license` and `compatibility`. `[docs]`

## `paths`

In a project skill, `paths` limits when Claude Code offers the skill to the model. The runs had six items with the field:

- a plugin skill and a project skill with `paths: "*.foo"`
- a plugin skill and a project skill with a list that holds `"**/*.foo"`
- a plugin command and a project command with `paths: "*.foo"`

The plugin and the project each had one more skill without `paths`.

| Item with `paths`                  | In the skill list of the first request | After a Read of `b.txt` | After a Read of `a.foo`, or a Write of `new.foo` |
| ---------------------------------- | -------------------------------------- | ----------------------- | ------------------------------------------------ |
| project skill, both forms          | no                                     | no                      | listed, in a reminder on that tool result        |
| plugin skill, both forms           | yes                                    | yes                     | no new listing                                   |
| plugin command and project command | yes                                    | yes                     | no new listing                                   |

`[probe]` A project skill with `paths` stays hidden until a file matches. Before that, nobody can start it. The Skill tool answers `Unknown skill: projpaths`, and a typed `/projpaths` reaches the model as text, with a note that no command with that name is available in the session.

`[probe]` A plugin's skill or command with `paths` is always listed and always runs. It started from the first turn, typed and through the Skill tool. The debug log counted only the two project skills: `2 conditional skills stored (activated when matching files are touched)`.

`[docs]` The page says that a plugin skill can use every field of the table, and it names no exception for `paths`. The runs show that this field has no effect there. For a command file, the page says that it accepts the same fields "except `name` and `paths`".

A command file also ignores `hooks`. That result comes from runs of 2.1.348 on 2026-12-16 and is on another page, [Claude Code skill hooks](claude-skill-hooks.md#1-the-shape-claude-code-accepts).

## `metadata`, `license` and `compatibility`

`[docs]` For `metadata`, the page says: "Claude Code doesn't act on its contents, and drops a value that isn't a map." For `license` and `compatibility`, it says: "Claude Code accepts the field but doesn't act on it."

`[probe]` None of the three values reached a model request, neither in the system prompt nor in the tools or the messages. The runs tried a plugin skill, a project skill, a plugin command, a forked skill and a skill that an agent preloads, typed and through the Skill tool. The result was the same with `CLAUDE_CODE_REMOTE=1`, and with `CLAUDE_CODE_REMOTE=true` together with `CLAUDE_CODE_ENTRYPOINT=remote`.

`[binary-read]` For `metadata` and `license`, the only strings are those of a validator and the `license` of `plugin.json`, which is another field.

`[binary-read]` For `compatibility`, the executable holds more than the page says. One text for the model starts with "The result of this Skill call holds the skill's `compatibility` line, which the skill's author wrote." It then tells Claude what to say when the skill needs the person's own computer or private network and nothing in the session can reach it. No run reached this code.

## What this extension does

Install prints one line that names the fields it drops, for example `[greet] dropped fields: paths` (D-RG17-02):

| Field               | Skill                                                       | Command                       |
| ------------------- | ----------------------------------------------------------- | ----------------------------- |
| `paths`             | dropped, with the line                                      | dropped, with the line        |
| `hooks`             | runs ([Skill hooks](../hooks-compatibility.md#skill-hooks)) | dropped, with the line        |
| the 18 other fields | no line about a dropped field                               | no line about a dropped field |

Claude Code gives these dropped fields no effect either, so they are not a difference between the two programs. The line stays because an author who writes `paths` or `hooks` expects something to happen.

`metadata`, `license` and `compatibility` get no line. They describe the skill and ask for nothing, so install has nothing to report.

An unknown `effort` or `context` value gets a line of its own, and so do hooks of a skill that cannot run. Such a line is about the value and not about a dropped field.

## Not verified

- `paths` on a plugin skill when a subagent reads a matching file.
- `paths` in the `/` menu of the interactive terminal.
- When Claude Code sends the `compatibility` text to the model. The condition is not known, and a feature flag of the server cannot be set offline.
