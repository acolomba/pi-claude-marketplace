---
phase: 02-every-row-and-the-corrected-documents
plan: "07"
subsystem: docs
tags: [parity-ledger, commands, plugin-panel, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, and the helper 02-area.mjs"
provides:
  - "The 67 rows of the commands, options, and views for plugins and marketplaces, with their page and their map"
  - "Five scenarios about the panel, info, the ls alias, and a reload"
affects: [the correction of the documents, the plugin commands that wait, the milestone audit]

actuals:
  tokens: 21864
  tasks: 2
  commits: 2
  plan_head_before: 3f8ce4f73715845cfdb6f03c11d28602db445d67
  plan_head_after: bf95c8e80e72ac4b174d675538b29d8d6405343e

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/commands.json
    - docs/parity/commands.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/commands.json
  modified:
    - docs/parity/README.md
    - features/plugin/browse.feature
    - features/plugin/info.feature
    - features/plugin/list.feature
    - features/plugin/reload.feature

key-decisions:
  - "A command that refuses a bare plugin name works with a limit under PLDG-07"
  - "The missing question before a prune is a limit under PLDG-09, as is the option that skips the question"
  - "The row of /workflows is open under PLDG-10, because no step can state what the command shows"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 25 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 67 commands, options, and views stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check commands, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run commands: 5 new scenarios, 5 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 07: Plugin commands Summary

The ledger now has the 67 rows of the commands, options, and views that Claude Code has for plugins and marketplaces: 8 work, 14 work with a limit, 44 are open, and 1 is declined. The seed said 20, 3, 43, and 1.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `40926da` | docs: add the parity rows of the plugin commands that work |
| 2 | `bf95c8e` | docs: add the parity rows of the plugin commands that wait |

## The rows

The output of `node $A check commands`:

```text
commands: 67 rows: declined 1, open 44, shipped 8, shipped-with-limit 14
the seed: 67 rows: declined 1, open 43, shipped 20, shipped-with-limit 3
Departures from the seed: 13
- cli.behavior.panel: shipped-with-limit PLDG-07 -> shipped-with-limit PCMD-03 PLDG-07 POPT-01. PCMD-03 names the Installed, Errors, and Stats views that the panel lacks, and POPT-01 names the dialog of the options, so each part has its own limit.
- cli.behavior.reload-plugins: shipped -> shipped-with-limit PLDG-09. The command refuses a one-shot run and a busy session, which Claude Code does not. The gate does not accept RELOADCMD-D1 as a decision of the maintainer.
- cli.command.workflows: shipped -> open PLDG-10. No scenario types the command, and the steps cannot compare the message that it posts, which holds a run id. The terminal session of the harness loads no workflow engine.
- cli.plugin.disable: shipped -> shipped-with-limit PLDG-07. The command refuses a plugin name without its marketplace, which Claude Code takes, and no requirement names that.
- cli.plugin.enable: shipped -> shipped-with-limit PLDG-07. The command refuses a plugin name without its marketplace, which Claude Code takes, and no requirement names that.
- cli.plugin.list.available: shipped -> shipped-with-limit PLDG-07. The option hides the installed plugins and three kinds of plugins that are not installed, where Claude Code adds all plugins that are not installed.
- cli.plugin.marketplace.add: shipped -> shipped-with-limit PLDG-09. The code clones a web address that does not end in .json and refuses an http:// catalog. The decision that says so, D-PL5-04, names nobody.
- cli.plugin.marketplace.list: shipped -> shipped-with-limit PLDG-07. The rows of the list hold no source, and the strict scenarios of the list show that.
- cli.plugin.marketplace.remove: shipped -> shipped-with-limit PLDG-09. The command changes one scope when no scope is given. The gate does not accept D-MF-05 as a decision of the maintainer.
- cli.plugin.prune: shipped -> shipped-with-limit PLDG-09. The command asks nothing before it removes plugins, where Claude Code asks. The decision that says so, D-12-01..03, names nobody.
- cli.plugin.uninstall: shipped -> shipped-with-limit PLDG-07 PLDG-09. The command refuses a plugin name without its marketplace. Without a scope it takes the project's copy first, where Claude Code takes the user's copy.
- cli.plugin.uninstall.prune: shipped -> shipped-with-limit PLDG-09. The option asks nothing before it removes the dependencies, where Claude Code asks.
- cli.plugin.update: shipped -> shipped-with-limit PLDG-07. The command refuses a plugin name without its marketplace, which Claude Code takes, and no requirement names that.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 1
- cli.command.workflows
Thin evidence: 4
- cli.plugin.details: No scenario shows the parts of a plugin together with an MCP server; the MCP server has its own scenario with a plugin that is not installed.
- cli.plugin.install.scope: The scenarios compare the records of the user scope and the row of the project scope.
- cli.plugin.marketplace.add: The scenarios show a branch as the ref. Other scenarios of the same folder show tags and commit ids.
- cli.plugin.marketplace.update: The scenario of the named update uses a local and a hosted git marketplace. The versions that arrive are shown by the list after it.
```

## New scenarios

Five of the eight allowed. `node $A run commands` passed for each. I saw each one fail first, with a wrong value in the step that the table names.

| Scenario | File | Row | Wrong value that failed |
| --- | --- | --- | --- |
| Choosing Disable in the terminal picker turns an installed plugin off, and choosing Enable turns it on again | `features/plugin/browse.feature` | `cli.behavior.panel` | `enabled` as `true` after Disable, then as `false` after Enable |
| Choosing Uninstall in the terminal picker uninstalls the plugin | `features/plugin/browse.feature` | `cli.behavior.panel` | The removed plugin still in the record |
| Info on an installed plugin lists its skills, commands, agents, hooks, and workflows | `features/plugin/info.feature` | `cli.plugin.details` | The fields of agents, commands, and workflows left out |
| The ls alias lists an installed plugin | `features/plugin/list.feature` | `cli.behavior.short-names` | Version `9.9.9` |
| Reloading over rpc makes the skill of a plugin that the session installed run | `features/plugin/reload.feature` | `cli.behavior.reload-plugins` | Text `x` as the message of the user |

I also tried a scenario for `/workflows` in `features/workflow/run.feature` and removed it. The terminal session of the harness does not load the workflow engine, so the command went to the model. Over rpc the engine posts a message with a random run id, and no step compares such a message.

## Acceptance criteria

Task 1:

- 23 rows with `check commands --only works`: met.
- `CI=1 npm run --silent check:parity` prints `Parity gate passed.`: met.
- Each shipped row `cli.plugin.<command>` cites a scenario that runs the command in a When step: met, checked with a script.
- `settled` texts for `cli.behavior.panel` and `cli.plugin.details`: met.
- The commit holds only the ledger file, both pages, the map, and the changed feature files: met.

Task 2:

- `check commands` prints `commands: 67 rows`: met.
- The counts hold no `gap` and no `not-applicable`: met.
- The output of `check` stands above, with the PLDG-10 row and the rows of thin evidence: met.
- `git status --porcelain -- parity docs/parity features` prints nothing after the last commit: met.

The plan as a whole:

- `CI=1 npm run --silent check:static` exits 0: met.
- A second `parity:render` changes nothing: met.

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

A maintainer could see these differently:

- `uninstall`, `enable`, `disable`, `update`, and `details` have a limit because they refuse a plugin name without its marketplace. PCMD-01 names only the install, so the limit stands under PLDG-07.
- The missing question before `prune` and `uninstall --prune` is a limit under PLDG-09. `cli.plugin.prune.yes` is proposed as not applicable for as long as `prune` asks nothing.
- `list.available` stays `shipped-with-limit`. A `list` with no option shows the installed and the other plugins together, which is what Claude Code's option gives.
- `marketplace.list` stays `shipped-with-limit`, although it shows no source. A stricter reader could call half of the capability missing.
- `cli.behavior.reload-plugins` has one limit for the refusals and for the missing count. Part of it is a Pi limitation: Pi cannot reload while a run works, and no context survives a reload.
- `restore-set-aside` is described as the documentation describes it. It restores options and secrets that Claude Code set aside when an organization replaced a marketplace, not files that an update set aside, as the seed says.

## Deviations from Plan

None in scope. The first commit attempt died because the kernel killed the type check and the linter for lack of memory while another agent ran the same checks. I repeated it after the memory was free, and the hook passed.

`cli.command.workflows` is open under PLDG-10, the way out that the plan names.

## For the maintainer

- The gate does not accept D-MF-05 as a decision of the maintainer, although its row says "user decisions 2026-10-18". The limit of `cli.plugin.marketplace.remove` therefore waits under PLDG-09. If the row said it in the form that the gate reads, the limit could name D-MF-05.
- The gate does not accept RELOADCMD-D1 either, although its row says "maintainer decisions 1 to 4 of 2026-11-23". The limit of `cli.behavior.reload-plugins` waits under PLDG-09 for the same reason.
- D-12-01..03 (no question before a prune) and D-PL5-04 (catalog addresses) name nobody. Their limits wait under PLDG-09.
- I found no decision about the scope of an `uninstall` with no `--scope`: the project's copy here, the user's copy in Claude Code. PLDG-09.
- No requirement names these: a bare plugin name outside `install`, the source in `marketplace list`, the token estimate and the permissions in `info`, the short names `i`, `rm`, `remove`, and `autoremove`, one searchable list of all plugins in the panel, and the update and marketplace actions of the panel. PLDG-07.
- Does not work although the seed says so: `marketplace list` shows no source. The other departures work in part.

## Wrong sentences

- The research on X-41 says that a plain `/claude:plugin` prints the usage. It opens the panel in the terminal. `features/plugin/browse.feature` proves it. This is a planning file and not a page for users.
- `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:5`: "mirrors Claude Code's `/plugin` picker UX". Claude Code's panel has tabs and opens on a list of all plugins, and this one goes from marketplaces to plugins.

I met no wrong sentence in the pages under `docs/`. I did not read them in full for this plan.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three files that this plan created exist, and both commits are on the branch.
