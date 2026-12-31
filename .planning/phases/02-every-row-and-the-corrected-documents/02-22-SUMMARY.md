---
phase: 02-every-row-and-the-corrected-documents
plan: "22"
subsystem: docs
tags: [parity-ledger, gate, requirements, cucumber]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The rows and the map of every area, the corrected documents, and the maintainer sections of all earlier summaries"
provides:
  - "02-MAP.json, which names the ledger rows of all 1,223 research ids"
  - "02-MAINTAINER-LIST.md, the one list of everything that waits for the maintainer"
  - "A gate that finds a lost area file and a missing row of a hook event, a handler type, or an unsupported component kind"
  - "Three new requirements and five wider ones, so that every row that can be built has one"
affects: [every later phase of the milestone, the milestone audit]

actuals:
  tokens: 102500
  tasks: 3
  commits: 3
  plan_head_before: 51a1eaa871cd0e288a4fb635c070e163fb8768d4
  plan_head_after: 6b2350a0e8cb4bc144eae3947455711ef0d3bff7

tech-stack:
  added: []
  patterns:
    - "A new area file needs its name in AREAS of scripts/check-parity-ledger.mjs"

key-files:
  created:
    - .planning/phases/02-every-row-and-the-corrected-documents/02-MAP.json
  modified:
    - .planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md
    - .planning/REQUIREMENTS.md
    - scripts/check-parity-ledger.mjs
    - features/hook/process.feature
    - parity/hook-events.json
    - parity/hook-handlers.json
    - parity/marketplaces.json
    - parity/settings-and-variables.json
    - parity/skill-and-command-fields.json
    - docs/mcp-compatibility.md
    - docs/skills-commands-compatibility.md
    - .planning/codebase/STACK.md
    - .planning/codebase/STRUCTURE.md
    - .agents/skills/local-verification/rules/commands.md

key-decisions:
  - "The two holes of a hook that guards tool calls got requirements of their own, PHRN-13 and PHRN-14, because they are security relevant"
  - "AI_AGENT is a shipped row with the value pi, and CLAUDE_CODE_ENTRYPOINT is an open row that is proposed as not applicable"
  - "autoUpdates and CLAUDE_CODE_AUTOUPDATER_DISABLED_BY_HOST got no row, because a plugin cannot notice them"
  - "D-RG7-03 stands behind the model that Pi does not have, because the maintainer confirmed exactly that part"

patterns-established: []

requirements-completed: [PLDG-03, PLDG-06]

metrics:
  duration: "about 30 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "Every research id has its rows, and every open row and every limit has one reason"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "02-area.mjs join, check:parity, and the script of the first task"
        status: pass
    human_judgment: false
  - id: D2
    description: "A lost area file, a new handler type, and a new unsupported kind turn the gate red"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "The script of the second task on a changed copy of the ledger"
        status: pass
    human_judgment: false
  - id: D3
    description: "A hook command finds the name of the agent in AI_AGENT"
    requirement: PLDG-03
    verification:
      - kind: e2e
        ref: "features/hook/process.feature, A hook command finds the name of the agent that runs it in AI_AGENT, adapter profile"
        status: pass
    human_judgment: false
  - id: D4
    description: "The list tells the maintainer what to do for each point"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "02-docs.mjs check on the whole project, and the number of the closed gate in the list"
        status: pass
    human_judgment: true
    rationale: "A script compares the numbers. A reader must judge if the groups are complete and clear."

status: complete
---

# Phase 2 Plan 22: The joined ledger and what waits Summary

**The map names the rows of all 1,223 research ids, one list holds everything that waits for the maintainer, and the gate now finds a lost area file and a missing row of three kinds.**

## Commits

| Commit | What it holds |
| ------ | ------------- |
| dac0bfb | The map, the maintainer's list, the requirements, the changed rows, two rows for variables, one scenario, and two pages that name changed rows |
| 3920053 | The gate |
| 6b2350a | Four documents that describe the ledger |

## What `join` prints

`1223 research ids stand in 1337 rows of 18 areas`. The helper counts the areas of the seed. The ledger has 19 files, because the input of the prompt events has a file of its own.

| State | Seed | Now |
| ----- | ---: | --: |
| shipped | 507 | 333 |
| shipped with a limit | 94 | 230 |
| open | 644 | 687 |
| deferred | 56 | 56 |
| declined | 33 | 31 |
| Rows | 1,334 | 1,337 |

227 rows differ from the seed, one research id has no row of its own (HF-16, a path as `shell`), and 212 rows have thin evidence. The closed form of the gate refuses 1008 rows and limits: 687 rows and 321 limits.

| Area | Rows | Work, with or without a limit | Of these thin |
| ---- | ---: | ---: | ---: |
| agents | 76 | 31 | 13 |
| commands | 67 | 22 | 4 |
| hook-events | 41 | 15 | 4 |
| hook-handlers | 99 | 68 | 19 |
| hook-input-other-events | 97 | 0 | 0 |
| hook-input-prompts | 35 | 27 | 8 |
| hook-input | 65 | 49 | 23 |
| hook-matchers | 61 | 31 | 6 |
| hook-output | 95 | 41 | 25 |
| hook-running | 76 | 34 | 14 |
| hook-tool-names | 87 | 11 | 2 |
| manifest | 59 | 25 | 10 |
| marketplaces | 94 | 42 | 10 |
| mcp-servers | 60 | 27 | 18 |
| plugin-components | 47 | 27 | 6 |
| settings-and-variables | 92 | 13 | 7 |
| skill-and-command-fields | 66 | 42 | 18 |
| skills | 62 | 31 | 10 |
| workflows | 58 | 27 | 9 |

The other six thin rows are open or deferred. `thin` in `02-MAP.json` says for each one what is not shown.

## Rows that the seed calls shipped and that do not work

`02-MAP.json` has the reason of each one. The rows that only lack a scenario (PLDG-10) are not in this table.

| Requirement | Rows |
| ----------- | ---- |
| PHRN-01 | `hook.behavior.if-mcp-server`, `hook.behavior.if-rule-that-does-not-parse` |
| PHRN-08 | `hook.handler.command.shell.powershell` |
| PHIO-02 | `hook.input.StopFailure.error_details` |
| PMNF-04 | `marketplace.field.owner` |
| PSRK-04 | `marketplace.source.file.source` |
| PCMD-06 | `env.var.CLAUDE_CODE_SYNC_PLUGIN_INSTALL` |
| PMCP-09, PMCP-10, PMCP-12, PMCP-13 | `env.var.MAX_MCP_OUTPUT_TOKENS`, `env.var.ENABLE_TOOL_SEARCH`, `mcp.behavior.prompts-as-commands`, `mcp.behavior.tasks`, `setting.key.disabledMcpServers` |
| PWFL-01, PWFL-02, PWFL-05 | `setting.key.disableWorkflows`, `setting.key.enableWorkflows`, `workflow.behavior.mcp-tools-in-agents`, `workflow.behavior.unknown-agent-type` |
| PLDG-09 | `env.var.MCP_PROTOCOL_NEGOTIATION`, `env.var.MCP_SDK_GENERATION`, `workflow.meta.model`, `workflow.meta.title` |

## New scenarios

One: "A hook command finds the name of the agent that runs it in AI_AGENT" in `features/hook/process.feature`. It failed first with a changed expected value, and then it passed. It ran under the adapter profile only.

## Acceptance criteria

| Criterion | Result |
| --------- | ------ |
| `join` says "1223 research ids stand in" | yes |
| Script of the first task | exit 0. The map counts 1008, the closed gate finds 1008, and the list holds that number |
| `## What waits` and `## Decisions with a wrong reason` in the list | 1 and 1 |
| Disagreements, and the rows of C-19 and HF-44 | 141, `plugin.behavior.mods`, `hook.behavior.mcp-tool-second-try` |
| `CI=1 npm run --silent check:parity` | `Parity gate passed.` |
| Script of the second task | prints only `exit 1`, exit 0 |
| `AREAS` in the gate | 5 lines |
| ESLint on the gate and `npm run --silent fallow` | exit 0 and 0 |
| `02-docs.mjs check` on the whole project | `1757 file(s): nothing is left` |
| `AREAS` in `STRUCTURE.md`, `CLAUDE_HANDLER_TYPES` in `STACK.md` | 1 and 1 |
| `CI=1 npm run --silent check:static` after the last commit | exit 0 |
| `parity:render` and `git status --porcelain -- docs/parity` after the last commit | no change |

The full cucumber suite did not run. `package.json` and `package-lock.json` are in no commit.

## Decisions Made

- **The two holes of a guarding hook** are PHRN-13 (a call inside the `mcp` tool of pi-mcp-adapter) and PHRN-14 (a subagent of a background subagent). Two requirements and not one, because the routes have nothing in common.
- **Five requirements are wider** for rows that had none: PHRN-08, PSRK-04, PMNF-04, PCMD-06, and PWFL-01. PMCP-13 is new, because no MCP requirement was about the choice of a user in one project.
- **`AI_AGENT`** is a capability that a plugin can notice. Claude Code sets it for its subprocesses since 2.1.120, and Pi sets it to `pi`. The row is shipped.
- **`CLAUDE_CODE_ENTRYPOINT`** reaches a hook too, but it names a start of Claude Code. The row is open and proposed as not applicable.
- **`autoUpdates`** has no row. It is an old preference in the global file of Claude Code, and Claude Code turns it into `DISABLE_AUTOUPDATER`, which has a row. The settings page does not name it.
- **`CLAUDE_CODE_AUTOUPDATER_DISABLED_BY_HOST`** has no row. A program that runs Claude Code sets it for the updates of Claude Code itself, and no page names it.
- **D-RG7-03** is now the reason of two limits (a model that Pi does not have). D-RG7-04 and D-RG8-01 are not, because the maintainer confirmed another part of each.
- **`allowedMcpServers` and `deniedMcpServers`** keep the proposal to decline them. The maintainer has not answered.
- **The gate reports `plugin.behavior.mods`** for the kind `mod`, and no longer looks for a `manifest.plugin.mod`, which cannot exist.

## Deviations from Plan

**1. [Rule 2] Two pages outside the list of files**

- `docs/mcp-compatibility.md` and `docs/skills-commands-compatibility.md` said "not decided yet" about three rows that changed. They follow the ledger again (dac0bfb).

**2. [Rule 2] Two rows and one scenario more than the plan names**

- The brief of the plan asked for a decision about four variables. Two of them became rows (dac0bfb).

**3. The third task changed no wrong sentence of the lists**

- Each entry that a document can still correct was already right. See the next section.

## Wrong sentences

I read the place of each entry again in the present text.

| Entry | Result |
| ----- | ------ |
| `docs/env-vars.md`, defaults of `userConfig` | corrected before |
| `domain/user-config.ts`, both comments | corrected before |
| `docs/hooks-compatibility.md` and `hook-events.ts`, `logout` | corrected before |
| `docs/hooks-compatibility.md`, `error` of `PostToolUseFailure` | corrected before |
| `docs/hooks-compatibility.md`, fields with no source | corrected before |
| `payloads/stop.ts`, no task registry | corrected before |
| `docs/hooks-compatibility.md`, "In Pi 1.9.1" | corrected before |
| Two comments that cite D-16-09, which PROJECT.md does not hold | moved to the maintainer's list |
| `docs/skills-commands-compatibility.md`, three skill events never run | corrected before |
| `docs/skills-commands-compatibility.md`, a preloaded skill registers no hooks | corrected before |
| `docs/mcp-compatibility.md`, a failed server is not started again | corrected before |
| Research X-41, a plain `/claude:plugin` | stays: a dated research file |
| `plugin-browser.ts`, mirrors the picker | corrected before |
| `docs/hooks-compatibility.md` and `wire-protocol.ts`, exit code 2 and `suppressOriginalPrompt` | corrected before |
| D-CF5-24 and D-PG6-18, the same claim | moved to the maintainer's list |
| `docs/hooks-compatibility.md`, a wrong `hookEventName` | corrected before |
| `docs/hooks-compatibility.md`, the limit of `systemMessage` | corrected before |
| `docs/hooks-compatibility.md`, `updatedInput` | corrected before |
| `docs/output-catalog.md`, the unknown source | corrected before |
| Research K-07, the description of a catalog | stays: a dated research file |
| `project-trust.feature`, a gap | corrected before |
| Research AF-22, `background: true` | stays: a dated research file |
| `docs/hooks-compatibility.md`, the stderr of `SubagentStart` | corrected before |
| Research EX-29 and SRC-20 | stay: a dated research file |
| `docs/workflows-compatibility.md`, the keys of `meta` | corrected before |
| `docs/workflows-compatibility.md`, the clock and random numbers | corrected before |
| `docs/workflows-compatibility.md`, the context file | corrected before |
| `run.feature`, `agent-types.feature`, `agent-restrictions.feature` | corrected before |
| `docs/skills-commands-compatibility.md`, frontmatter that does not parse | corrected before |
| `docs/skills-commands-compatibility.md`, the menu rows | corrected before |
| `docs/hooks-compatibility.md`, the other notification types | corrected before |
| `docs/hooks-compatibility.md`, a block on `SessionEnd`, twice | corrected before |
| `REQUIREMENTS.md`, PCMD-06 and `DISABLE_UPDATES` | corrected before |
| Research N-15 | stays: a dated research file |
| `README.md`, what `import` adds | corrected before |
| No page names `CLAUDE_CONFIG_DIR` | corrected before |
| The table of the `if` rules, seven rows | corrected before |
| `docs/hooks-compatibility.md`, a rule that cannot be read | corrected before |
| `hook-if-targets.ts`, `Grep` and `Glob` | corrected before |
| PROJECT.md:1255, a rule that cannot be read | stays: a closed milestone. PHRN-01 changes the behavior |
| `docs/env-vars.md`, three variables of Bash commands | corrected before |
| `docs/research/claude-subagent-hooks.md`, `usage` | corrected before by the note about the date at its top |
| Four comments of the hooks bridge that name a Pi gap | corrected before |
| `mcp-tool-names.feature`, two titles | corrected before |
| `docs/output-catalog.md` and `docs/env-vars.md`, three Pi gaps | corrected before |
| `agents-adapter-grant-conformance.test.ts`, a title | corrected before |
| `claude-user-invocable.md`, `claude-skill-run-settings.md`, `claude-forked-skills.md` | corrected before by the note about the date at their top |
| `docs/workflows-compatibility.md`, the tool lists of an agent type | corrected before |
| PROJECT.md, the old words of a note (D-PG4-11/12) | moved to the maintainer's list |
| `CHANGELOG.md`, `builtin:codemode` | stays: it describes that release |
| D-MB-20, the connection state | moved to the maintainer's list |
| `docs/research/parity-gaps/hooks.md`, two line numbers | stay: the whole table holds the numbers of its date |
| The debug line of `defer` in `wire-protocol.ts` | moved to the maintainer's list: text of the program |
| Two sentences of older plans about `project-trust.feature` and `disallowedTools` | stay: the summaries of those plans correct them |

## Known Stubs

None.

## For ROADMAP.md

- The total is 117 requirements and no longer 114 (two places: the line of the milestone and the line that names `REQUIREMENTS.md`).
- Phase 9 gets PHRN-13 and PHRN-14.
- Phase 21 gets PMCP-13.
- PHRN-08 (Phase 7) also covers a hook that names its shell. PSRK-04 (Phase 18) also covers `import` of one catalog file. PMNF-04 (Phase 5) also covers the owner of a catalog. PCMD-06 (Phase 20) also covers the wait for the install. PWFL-01 (Phase 22) also covers two settings.
- I found no sentence there that calls something a gap that the ledger holds in another state. The sentences about gaps say what happens when a trial fails.

## For the maintainer

Everything is in [02-MAINTAINER-LIST.md](02-MAINTAINER-LIST.md). It repeats nothing here. The largest groups are 108 rows proposed as not applicable, 21 proposed as declined, 12 proposed as deferred, and 77 limits that need a yes or a no.

## For the orchestrator

Points that `tmp/parity-ledger-questionable-decisions.md` does not hold yet, ready to paste:

- **Q1:** The number is 108 rows now, and no longer 88. The list per area is in `02-MAINTAINER-LIST.md`.
- **Q7:** P-32 (a question before a project's server starts) works now with a limit. The question stays the same.
- **Q9:** Of the 33 rows, some now wait for a requirement, for a scenario, or behind a limit. 12 stand as "deferred" and 13 as "declined" with no decision behind them.
- **Q10:** More decisions have a wrong reason: D-CF5-13, D-CF5-19, D-CF5-24, D-PG6-18, D-RG1-03, D-SG-24, D-RG4-03, D-RG8-04, D-RG12-04, D-RG15-02, D-RG15-03, D-RG15-04, D-RG17-02, D-CF4-07, D-CF4-14, D-PG1-15, D-PG7-08, D-MB-30, D-CF7-01, D-CF7-02, D-PG8-08, D-PG10-19, and D-PG4-11/12. The list gives the reason of each one.
- **Q11:** Three more requirements: PHRN-13 (hooks see MCP calls inside the `mcp` tool), PHRN-14 (hooks see the subagents of a background subagent), and PMCP-13 (turn off one server in one project). Five are wider: PHRN-08, PSRK-04, PMNF-04, PCMD-06, PWFL-01. The total is 117.
- **Q13:** The first two rows (a marketplace from one file, the owner of a marketplace) are no questions any more. PSRK-04 and PMNF-04 build them.
- **Q13, new questions:** May `prune` remove without asking (D-12-01)? May `uninstall` take the project's copy first, and refuse while another plugin needs the plugin (D-MF-03)? May `marketplace remove` keep such a plugin? May a plugin that depends on another marketplace through `plugin.json` fail to install? May a catalog address need `https://` and `.json` (D-PL5-04, D-PL5-36, D-SG-17)? May installed plugins go on working under a reserved name (D-PL5-28)? May the background update run after each reload (D-PL8-02)?
- **Q13, new questions about hooks:** May `continue: false` from `PreToolUse` block the call (D-CF5-11)? May RPC mode refuse a call for which a hook wants a question (D-CF5-11)? May an MCP tool hook read 50 KB only (D-RG14-05)? May tool inputs lack `description` (D-RG4-03)? May a `SubagentStop` hook have one second only? The full table has 34 lines.
- **Q16:** The second and the third hole now have requirements: PHRN-13 and PHRN-14, Phase 9.
- **Q18:** One sentence is wrong. The gate reads the last column, so it accepts all 22 decisions today. The question that stays is if each one counts whole. The ledger uses D-RG7-03 for exactly the part that was confirmed.
- **New:** `.planning/PROJECT.md` has a row for D-CPL1-01 to D-CPL1-09 and none for the D-CPL2 decisions. The gate and the documents cite D-CPL2-02, -03, -07, -13, and -17.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `02-MAP.json`, `02-MAINTAINER-LIST.md`, and the changed gate exist.
- dac0bfb, 3920053, and 6b2350a are in the branch.
- The three checks of the tasks passed again after the last of these commits.
