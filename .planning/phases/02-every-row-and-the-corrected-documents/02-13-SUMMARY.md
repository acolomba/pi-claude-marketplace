---
phase: 02-every-row-and-the-corrected-documents
plan: "13"
subsystem: docs
tags: [parity-ledger, skills, commands, frontmatter, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, and the helper 02-area.mjs"
provides:
  - "The 66 rows of the fields, the variables, and the special cases of skills and commands, with their page and their map"
  - "Four scenarios: the shell field with PowerShell for a skill and for a command, a skill whose frontmatter does not parse, and the effort variable at the level of the session"
affects: [the correction of the documents, the skill requirements PSKL-01 to PSKL-09, the milestone audit]

actuals:
  tokens: 25127
  tasks: 2
  commits: 4
  plan_head_before: d194b634185bf8ce967ff5debecd6c8efdd7ec0d
  plan_head_after: cb3961f05edcde3ec465c3a59abe8fe130d88525

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/skill-and-command-fields.json
    - docs/parity/skill-and-command-fields.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/skill-and-command-fields.json
  modified:
    - docs/parity/README.md
    - features/skill/frontmatter.feature
    - features/skill/invocation.feature
    - features/slash-command/invocation.feature

key-decisions:
  - "A skill whose frontmatter does not parse, CLAUDE_SKILL_DIR, and CLAUDE_EFFORT work with a limit under PLDG-07, because no requirement names their limits"
  - "The rows of disallowed-tools have a note and no limit: the calls that the field does not reach are two open rows of their own"
  - "A model that Pi cannot run is a note of the model rows, because D-RG7-03 waits for the review of the maintainer"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 20 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 66 fields, variables, and special cases stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check skill-and-command-fields, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run skill-and-command-fields: 4 new scenarios, 6 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 13: Skill and Command Fields Summary

The ledger now has the 66 rows about the fields and variables of skills and commands: 38 work, 4 work with a limit, and 24 are open. The seed said 41, 1, and 24.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `9a1f2f3` | docs: add the parity rows of the skill and command fields |
| 2 | `2dfec39` | docs: add the parity rows of skill and command fields that wait |
| 1, correction | `ed43d64` | docs: name the limit of the effort variable of a skill |
| 2, correction | `cb3961f` | docs: put the map of the skill and command fields in its order |

## The rows

The output of `node $A check skill-and-command-fields`:

```text
skill-and-command-fields: 66 rows: open 24, shipped 38, shipped-with-limit 4
the seed: 66 rows: open 24, shipped 41, shipped-with-limit 1
Departures from the seed: 3
- skill.behavior.frontmatter-that-does-not-parse: shipped -> shipped-with-limit PLDG-07. The new scenario shows it, and synthesizeUnparseableSkill in bridges/skills/frontmatter-degrade.ts does it: such a skill gets `disable-model-invocation: true`. The page says that the skill loads with no fields and names no such rule. No requirement names it.
- skill.variable.CLAUDE_EFFORT: shipped -> shipped-with-limit PLDG-07. The scenario with the session id runs at the level `off`, and its text holds `low`: claudeEffort in domain/argument-substitution.ts maps `off` and `minimal` to `low`. At `off` the model runs at its own default. Line 18 of 02-DOC-CLAIMS.md names this. PHIO-11 covers the effort of a hook only, so no requirement names the variable of a skill.
- skill.variable.CLAUDE_SKILL_DIR: shipped -> shipped-with-limit PLDG-07. The scenario shows that the value is the copy under resources/skills. Only a path to another skill is written again (rewriteSiblingSkillPaths in domain/skill-sibling-paths.ts), so a path up to another folder of the plugin has no target. D-PG4-07 leaves such a link as written, but it speaks about links and gives no reason why the variable must name the copy. So the limit can be closed, and no requirement names it.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 18
- frontmatter.command.agent: Shown for an agent of the plugin. A built-in agent such as `Explore` is shown for a skill only.
- frontmatter.command.arguments: Shown as a YAML list. The spelling as one text with spaces is not shown.
- frontmatter.command.disallowed-tools: Shown for the name of one tool and for `*`. A rule and an MCP tool are shown for a skill.
- frontmatter.command.effort: Shown for `high` in a run. No scenario of this area runs at `medium`, `xhigh`, or `max`. The level of the session after a typed command is shown for a skill, and for a command that the model starts.
- frontmatter.command.model: Shown for the alias `haiku` only.
- frontmatter.command.shell: No scenario runs on Windows, where the default differs and `shell: bash` with no Git Bash refuses the start.
- frontmatter.skill.agent: `Plan` is not shown. `general-purpose` is shown as the agent that takes the place of an unknown name.
- frontmatter.skill.arguments: Shown as a YAML list. The spelling as one text with spaces is not shown.
- frontmatter.skill.description: The cut at 1,536 characters, which the page names, is not in the sentence, and no scenario shows it.
- frontmatter.skill.disallowed-tools: The calls that the notes except are not shown in the cited scenarios.
- frontmatter.skill.effort: Shown for `high` in a run. No scenario of this area runs at `medium`, `xhigh`, or `max`. `low` is shown on a model that lacks it.
- frontmatter.skill.model: Shown for the alias `haiku`. `inherit` and the full name of a model are not shown in the cited scenarios.
- frontmatter.skill.shell: No scenario runs on Windows, where the default differs and `shell: bash` with no Git Bash refuses the start.
- frontmatter.skill.when_to_use: Shown in the list of the session. That the model gets the same text is shown for the field `description`.
- skill.behavior.frontmatter-that-does-not-parse: That Claude Code lets the model start such a skill follows from the page, which says that no field is set. Nobody ran it.
- skill.variable.CLAUDE_EFFORT: Shown for `low`, `medium`, and `high`, and for the wrong value at `off`. The scripted model has no higher level.
- skill.variable.CLAUDE_SESSION_ID: The step compares the form of an id and not the id of this session.
- skill.variable.CLAUDE_SKILL_DIR: The scenario shows the value. The path that leads to nothing follows from it and from the code, and no scenario shows it.
```

## New scenarios

Four of the budget of five. The outline has three examples, so `node $A run skill-and-command-fields` reports 6 runs. They pass under both profiles.

| Scenario | File | Row | How it failed |
| --- | --- | --- | --- |
| A skill that declares shell powershell runs its context command through PowerShell when the user turns that tool on | `features/skill/invocation.feature` | `frontmatter.skill.shell` | With `shell: bash` in the skill, the text that the model gets differed |
| A command that declares shell powershell runs its context command through PowerShell when the user turns that tool on | `features/slash-command/invocation.feature` | `frontmatter.command.shell` | With `shell: bash` in the command, the text that the model gets differed |
| The effort variable of a skill holds the session's level `<session level>` | `features/skill/invocation.feature` | `skill.variable.CLAUDE_EFFORT` | With `high` as the expected value at `medium` |
| A skill whose frontmatter does not parse sends its body when typed and is left out of the model's skill list | `features/skill/frontmatter.feature` | `skill.behavior.frontmatter-that-does-not-parse` | With the skill as a second row of the expected list |

The two PowerShell scenarios put a small stand-in for `pwsh` into the `bin` folder of the plugin. They show that the field chooses the program. They do not show a real PowerShell.

## Acceptance criteria

Task 1:

- 42 rows with `check skill-and-command-fields --only works`: met.
- `CI=1 npm run --silent check:parity` prints `Parity gate passed.`: met.
- Each `frontmatter.command.*` row that works cites a scenario under `features/slash-command/`, and each `frontmatter.skill.*` row one under `features/skill/`: met.
- The commit holds the ledger file, both pages, the map, and the changed feature files, and nothing else: met.

Task 2:

- `check` prints `skill-and-command-fields: 66 rows`: met.
- The counts hold no `gap` and no `not-applicable`: met.
- The output of `check` stands above. No row has PLDG-10, and 18 rows have thin evidence: met.
- `git status --porcelain -- parity docs/parity features` prints nothing after the last commit: met.

The plan as a whole:

- `CI=1 npm run --silent check:static` exits 0: met.
- A second `parity:render` changes nothing: met.
- No field of a command rests on a scenario of a skill, or the reverse: met.
- No row calls `disallowed-tools` a limit that holds everywhere: met. Both rows name the two exceptions.

I did not run the whole behavioral suite, as `02-METHOD.md` asks. I started neither Claude Code nor Pi by hand, so what the rows say about Claude Code comes from its documentation and from the research of the project.

## Decisions Made

A maintainer could see these differently:

- `skill.variable.CLAUDE_SKILL_DIR` has a limit that the seed does not have. The documents say that the variable names a copy, and no row said what an author loses by that.
- `frontmatter.command.name` is a row that works, although the page excludes the field for a command file in `.claude/commands/`. The note says that the program of Claude Code takes it for a plugin.
- Both `model` rows say in a note, and not as a limit, that a model that Pi cannot run keeps the session's model, where the run of Claude Code fails.
- The rows of `context` say in a note that a fork needs pi-subagents.

## Deviations from Plan

**1. [Rule 1 - Bug] The effort variable was first committed as a row without a limit**

- **Found during:** the writing of this file, in line 18 of `02-DOC-CLAIMS.md`
- **Issue:** at Pi's level `off`, `${CLAUDE_EFFORT}` reads `low`. The first commit called the row shipped.
- **Fix:** the row has a limit under PLDG-07 and cites the scenario that shows the value.
- **Commit:** `ed43d64`

**2. [Rule 1 - Bug] Commit `ed43d64` went in while `check` still had two findings**

- **Issue:** two entries of the map had their keys in another order than `tidy` writes. The gate and the hook passed.
- **Fix:** `tidy`, and a commit of its own.
- **Commit:** `cb3961f`

The first try of the commit of Task 1 failed, because the kernel stopped ESLint for lack of memory. The second try passed with the same files. No check was skipped but `trufflehog`, which the session skips.

## For the maintainer

- Three limits have no requirement that names them, so they carry PLDG-07: the skill that the model cannot see when its frontmatter does not parse, the paths that go up from `${CLAUDE_SKILL_DIR}`, and `${CLAUDE_EFFORT}` at `off`.
- D-RG7-03 waits for a review: a model that Pi cannot run gives a warning and not a failed run.
- Eleven rows wait for the general yes to "not applicable": `allowed-tools`, `compatibility`, `license`, `metadata`, and `paths` for skills and for commands, and `hooks` for commands.
- No row turned out not to work at all although the seed says that it works.

## Wrong sentences

- `docs/skills-commands-compatibility.md:507`: the row "Frontmatter that does not parse" lists what happens and leaves out that a skill that cannot be repaired is hidden from the model.
- `docs/skills-commands-compatibility.md:108`: "Reason: Pi gap. Pi lists every skill command and every template that it loads". Line 45 of `02-DOC-CLAIMS.md` has the same claim at line 400: our own menu code can remove such a row. The table row at line 474 says it too.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None.

## Self-Check: PASSED

The three created files exist, the four commits are in the branch, and `package.json` and `package-lock.json` are unchanged.
