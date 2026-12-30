# Phase 2: Saved Values in Skills, Commands, and Agents - Discussion Log

**Date:** 2026-12-26. **Mode:** autonomous. The maintainer was not asked. This file records what was weighed. It is no input for a plan.

## When the value goes into a skill or a command

| Option | What it means | Chosen |
|--------|---------------|--------|
| At each start, with the values of the last load | A change arrives at `/reload`, as in Claude Code, and no file is written | yes |
| At the load, into the staged files | The load would write each skill and command again and amend APL-D1 more widely | |
| At the install only | Today's behavior; OPTUSE-05 fails | |

**User's choice:** not asked. The run chose the first option.

## A value in the author's own shell command

| Option | What it means | Chosen |
|--------|---------------|--------|
| As it is, and refuse `$(`, a backtick, and a line end | Claude Code's behavior | yes |
| Quoted as one word | Safer, but `~` and several flags stop working, unlike Claude Code | |

**User's choice:** not asked. The run chose the first option.

## Frontmatter fields

| Option | What it means | Chosen |
|--------|---------------|--------|
| No option value in any field | Claude Code's behavior; reverses a part of D-PG10-13 and D-RG17-09 | yes |
| Keep the defaults, add the saved values | Each load must write the staged files again | |

**User's choice:** not asked. The run chose the first option.

## A refused value

| Option | What it means | Chosen |
|--------|---------------|--------|
| The skill or command does not start and says why | The rule that Phase 1 has for hooks | yes |
| It starts with the reference in the text | Claude Code's behavior for an option without a value; the model could act on a broken text | |

**User's choice:** not asked. The run chose the first option.

## Decided autonomously

- D-PO2-04: a file mention in a value attaches the file, as in Claude Code.
- D-PO2-05: the step at `session_start` writes an agent file again, as D-MB-03 does for grants.
- D-PO2-08: content of release 0.24 needs one reinstall.
