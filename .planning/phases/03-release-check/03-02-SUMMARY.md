---
phase: 03-release-check
plan: "02"
subsystem: docs
tags: [parity-ledger, environment-variables, scopes, output-styles, headersHelper]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The ledger of 1,337 rows in 19 areas, its gate, its pages, and the list for the maintainer"
provides:
  - "33 new rows: the 12 capabilities that the first run of the release check finds, and 21 variables"
  - "Higher row counts in the gate for the six areas, so that a lost row turns it red"
  - "The list for the maintainer with each new row and limit that waits, and with the numbers of today"
affects: [03-03, the release check, the milestone audit]

actuals:
  tokens: 23954
  tasks: 2
  commits: 2
  plan_head_before: 2ca4f3a434c2411f84e047e4eff75f5de0ca2b4d
  plan_head_after: 0f75e9a4da604384564d41109c78c6af48f374e2

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - parity/commands.json
    - parity/plugin-components.json
    - parity/manifest.json
    - parity/settings-and-variables.json
    - parity/hook-handlers.json
    - parity/mcp-servers.json
    - scripts/check-parity-ledger.mjs
    - .planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md

key-decisions:
  - "The --scope rows of enable, disable, and marketplace remove work with a limit, and are not shipped without one as proposed"
  - "The three limits name PLDG-09, because no decision that the gate accepts stands behind them"
  - "CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL gets no row, because it changes only the price of requests"

patterns-established: []

# PLDG-04 is complete only when the check itself runs (03-03).
requirements-completed: []

coverage:
  - id: D1
    description: "Each of the 12 capabilities that the first run finds has a row with one state, its evidence or its requirement, and its source"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "npm run check:parity, rows-stand.mjs, and the cited scenarios run against three scratch copies"
        status: pass
    human_judgment: true
    rationale: "A reader must judge whether the three new limits are worded right."
  - id: D2
    description: "Each of the 22 variables was read: 21 have a row, and one has none with its reason"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "npm run check:parity, rows-stand.mjs"
        status: pass
    human_judgment: true
    rationale: "The proposals in the notes wait for the maintainer."
  - id: D3
    description: "The list for the maintainer names each row that waits, with the numbers of the ledger"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "list-fits.mjs"
        status: pass
    human_judgment: false

duration: 12 min
completed: 2026-12-26
status: complete
---

# Phase 3 Plan 02: Rows of the Release Check Summary

**33 rows for the scope options, the output style fields, one dependency field, and 21 variables, with every shipped scope row proved by scenarios that fail when the option breaks**

## Performance

- **Tasks:** 2 of 2
- **Files modified:** 15, the ones that the plan names
- **Ledger:** 1,337 rows before, 1,370 after

## Accomplishments

- The 12 capabilities that the first run finds have a row.
- Each of the 22 variables was read on its page. 21 have a row, and one has none.
- The closed gate refused 1,014 rows and limits before, and it refuses 1,044 now.
- Reading the documentation showed three differences that the proposed rows did not name. They stand as limits.

## Task Commits

1. **Task 1: the rows of the 12 capabilities** - `41d9caf` (docs)
2. **Task 2: the variables and the list for the maintainer** - `0f75e9a` (docs)

## The 12 rows

A fault was put into a scratch copy of the checkout, never into the project: once the command handlers ignored `--scope` ("ignored"), and once they always took the user ("always user"). Each cited scenario passes in the copy without the fault.

| Row | State | What fails when the capability breaks |
| --- | --- | --- |
| `cli.plugin.disable.scope` | works with a limit (PLDG-09) | "Disabling in the user scope leaves ...": `the result lists these plugins` (ignored). "Disabling in the project scope leaves ...": the same step (always user) |
| `cli.plugin.enable.scope` | works with a limit (PLDG-09) | "Enabling in the user scope leaves ...": `the result lists these plugins` (ignored). "Enabling in the project scope leaves ...": the same step (always user) |
| `cli.plugin.marketplace.remove.scope` | works with a limit (PLDG-09) | "Removing a marketplace from the user scope keeps the marketplace updatable ...": `the result has these fields`, in all four examples (ignored). "Removing a marketplace keeps a workflow ...": `the results list these marketplaces and plugins` (always user) |
| `cli.plugin.prune.scope` | shipped | "Pruning the project scope removes ...": `the result lists these plugins` (ignored). "Pruning without a scope ...": the table of the pruned plugins and the unchanged project files hold the default. This one was read and not broken in a trial |
| `cli.plugin.uninstall.scope` | shipped | "A user uninstall keeps a workflow ...": `the results list these marketplaces and plugins` (ignored). "In the home folder, uninstalling the project installation ...": `the result lists these plugins` (always user) |
| `cli.plugin.update.scope` | shipped | "Each scope keeps its own copy ...": `the results list these marketplaces and plugins` (ignored). "A project update writes ...": the same step (always user) |
| `cli.plugin.uninstall.yes` | open, PLDG-09 | proposed: not applicable |
| `cli.plugin.update.yes` | open, PLDG-09 | proposed: not applicable |
| `cli.plugin.update.accept-command` | open, PSRK-03 | the text covers the accepted command. It does not name the option, as for `cli.plugin.install.accept-command` |
| `frontmatter.style.name` | open, PKND-01 | the text covers the choice of a style |
| `frontmatter.style.description` | open, PKND-01 | the text covers the list of the styles |
| `manifest.plugin.dependencies.marketplace` | open, PLDG-10 | It works: a scenario in the scratch copy installed `lib` from the marketplace `other` for `{"name":"lib","marketplace":"other"}`. No scenario of the project uses that form |

The proposal calls `cli.plugin.update.scope` shipped and the research calls it open. The two scenarios above settle it: shipped.

## The 22 variables

The pages were read on 2026-12-26. A search of `extensions/`, `features/`, `node_modules/@earendil-works/`, and the installed companions found no reader of any of these names. The five settings of pi-subagents 0.91.0 that the notes name stand in its code and documentation.

| Variable | Outcome |
| --- | --- |
| `CLAUDE_AUTO_BACKGROUND_TASKS` | row `env.var.*`, proposed: deferred |
| `CLAUDE_CODE_BASH_EDIT_DIFF` | row `hook.env.*`, proposed: deferred |
| `CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME` | row `hook.env.*`, proposed: deferred |
| `CLAUDE_CODE_DISABLE_FILE_MENTIONS` | row `env.var.*`, proposed: deferred |
| `CLAUDE_CODE_DISABLE_MCP_TASK_BACKGROUND` | row `env.var.*`, proposed: deferred |
| `CLAUDE_CODE_DISABLE_PERMISSION_PROMPT_NOTIFY_HOOKS` | row `hook.env.*`, proposed: not applicable |
| `CLAUDE_CODE_DROP_UNAVAILABLE_DEFERRED_TOOL` | row `hook.env.*`, proposed: deferred |
| `CLAUDE_CODE_FORK_SUBAGENT` | row `env.var.*`, proposed: not applicable |
| `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` | row `env.var.*`, proposed: declined |
| `CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH` | row `env.var.*`, proposed: declined |
| `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` | row `env.var.*`, proposed: declined |
| `CLAUDE_CODE_MCP_SERVER_NAME` | row `mcp.field.headersHelper.*`, PMCP-01 |
| `CLAUDE_CODE_MCP_SERVER_URL` | row `mcp.field.headersHelper.*`, PMCP-01 |
| `CLAUDE_CODE_MCP_TOOL_DISCOVERY` | row `env.var.*`, proposed: not applicable |
| `CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY` | row `hook.env.*`, proposed: deferred |
| `CLAUDE_CODE_PROPAGATE_TRACEPARENT` | row `hook.env.*`, proposed: not applicable |
| `CLAUDE_CODE_SUBAGENT_EFFORT` | row `env.var.*`, proposed: deferred |
| `CLAUDE_CODE_SUBAGENT_MODEL_FORCE` | row `env.var.*`, proposed: deferred |
| `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL` | no row: it chooses how long the API keeps a cached prompt, which changes the price of requests and nothing that a plugin does |
| `MCP_DISCOVERY_CACHE_MAX_STALE_S` | row `env.var.*`, proposed: not applicable |
| `MCP_DISCOVERY_CACHE_STRIKES` | row `env.var.*`, proposed: not applicable |
| `MCP_DISCOVERY_CACHE_TTL_S` | row `env.var.*`, proposed: not applicable |

## For the maintainer

Every line below also stands in `02-MAINTAINER-LIST.md`.

**Three new limits, yes or no:**

- `cli.plugin.disable.scope` and `cli.plugin.enable.scope`: with `--scope project`, the command does nothing for a plugin that is installed only for the user. Claude Code writes an override into the project, so the plugin is off, or on, in that project alone. This is the question of the row `setting.key.enabledPlugins` (Q13).
- `cli.plugin.marketplace.remove.scope`: the command uninstalls the plugins of the named scope also while the other scope still has the marketplace. Claude Code uninstalls them only with the last declaration. D-MF-04 describes our behavior, and the gate refuses it because its row does not say who made it.

**21 new rows that wait for an answer (PLDG-09):**

- Not applicable (9): `cli.plugin.uninstall.yes`, `cli.plugin.update.yes`, `hook.env.CLAUDE_CODE_DISABLE_PERMISSION_PROMPT_NOTIFY_HOOKS`, `hook.env.CLAUDE_CODE_PROPAGATE_TRACEPARENT`, `env.var.CLAUDE_CODE_FORK_SUBAGENT`, `env.var.CLAUDE_CODE_MCP_TOOL_DISCOVERY`, `env.var.MCP_DISCOVERY_CACHE_MAX_STALE_S`, `env.var.MCP_DISCOVERY_CACHE_STRIKES`, `env.var.MCP_DISCOVERY_CACHE_TTL_S`
- Declined (3): `env.var.CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, `env.var.CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH`, `env.var.CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`
- Deferred (9): `hook.env.CLAUDE_CODE_BASH_EDIT_DIFF`, `hook.env.CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME`, `hook.env.CLAUDE_CODE_DROP_UNAVAILABLE_DEFERRED_TOOL`, `hook.env.CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY`, `env.var.CLAUDE_AUTO_BACKGROUND_TASKS`, `env.var.CLAUDE_CODE_DISABLE_FILE_MENTIONS`, `env.var.CLAUDE_CODE_DISABLE_MCP_TASK_BACKGROUND`, `env.var.CLAUDE_CODE_SUBAGENT_EFFORT`, `env.var.CLAUDE_CODE_SUBAGENT_MODEL_FORCE`

**Texts of requirements that are narrow:** PMCP-01 asks only that a server with `headersHelper` connects. The notes of the two rows say that the command must also get the variable. PSRK-03 names no `--accept-command`.

## Acceptance criteria and trials

| Check | Result |
| --- | --- |
| The six new ids of the criteria, each in its file | PASS, one each |
| The six lines of `AREAS` (76, 49, 60, 105, 105, 62) | PASS, one each |
| No removed line under `parity/` in either commit | PASS, 0 |
| The verify command of task 1 (its two parts run separately) | PASS: the gate is quiet, "every row stands" |
| The verify command of task 2, as the plan writes it | PASS, exit 0: "every row stands", "the list fits the ledger" |
| `refuses 1041 rows and limits` in the list | DEPARTS: the list says 1044, as the closed gate does. The three limits are the difference |
| Old rows compared with the base commit | PASS: 33 added, 0 changed, every area in the order of its ids |
| `git diff --stat` against the base | PASS: the 15 files of the plan |
| `git status --porcelain` after the second commit | PASS, empty |

One row was taken out of each of the six areas in a scratch copy. The gate was red each time, and green when the row was back. An example:

```text
parity/commands.json: holds 75 rows, but AREAS in this gate counts 76. Restore the lost rows, or lower the number in scripts/check-parity-ledger.mjs when they left on purpose
Parity gate failed with 1 finding(s).
```

The scenarios in the scratch copies (`adapter` profile):

```text
as built:      10 + 5 scenarios passed, and 3 trial scenarios for the two limits and the dependency object
ignored:       10 scenarios (4 passed, 6 failed), 5 scenarios (1 passed, 4 failed)
always user:    6 scenarios (6 failed)
```

Under "ignored", the scenarios that name the project still pass, because a command without the option takes the project first. That is why each row cites one scenario for each scope.

## Decisions Made

- The three `.scope` rows named above are "works with a limit" and not "shipped". The plan asks to correct a proposal where the documentation says something else.
- The limit of `marketplace remove` first named D-MF-04. The gate refused that decision, so the limit names PLDG-09.
- `cli.plugin.update.scope` also names the row of the value `managed`, because the page lists that value.
- Three notes and one sentence of the variables are more exact than the proposal: the keyboard shortcut of pi-subagents, the tasks of an MCP server, which a user can turn on by hand (one sentence and one note), and the instructions of a server, which Pi's built-in MCP cuts by itself.
- `requirements-completed` is empty, because PLDG-04 needs the check itself.

## Deviations from Plan

**1. [Rule 1 - Wrong proposal] Three rows get a limit**

- **Found during:** Task 1, in the sections `plugin enable` and `plugin marketplace remove` of the CLI reference
- **Fix:** state `shipped-with-limit` for three rows. The closed gate therefore refuses 1,044 and not 1,041
- **Commit:** `41d9caf`

**2. [Rule 2 - Missing] More places of the list for the maintainer changed than the plan names**

- **Found during:** Task 2. The plan says to change nothing else, and it also calls the document the one list of what waits
- **Fix:** the section "Limits that need a yes or a no" has the three limits (80 limits in 63 rows), and D-MF-04 stands among the refused decisions
- **Commit:** `0f75e9a`

**Total deviations:** 2. No file outside the plan changed.

## Issues Encountered

No page differed from the table of the plan in a way that changes an outcome.

The reading found one more name without a row. The table of the `headersHelper` variables on the page `mcp` also holds `CLAUDE_PLUGIN_ROOT`: the command of a plugin's server gets the folder of the plugin. The ledger has this variable for hooks, skills, and the manifest, and not for this command. The plan gives such a find no row, so plan 03-03 answers it. PMCP-01 would build it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Plan 03-03 can compare each family with these rows. Its exceptions must leave out `CLAUDE_CODE_SUBAGENT_PROMPT_CACHE_TTL` or keep `env.var` compared in one direction, as D-CPL3-09 says.

## Self-Check: PASSED

- The eight files under `key-files` exist, and both commits are ancestors of HEAD.
- The verify command of task 2 passed after the last commit of the rows.
