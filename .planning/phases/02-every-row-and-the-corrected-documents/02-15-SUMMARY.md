---
phase: 02-every-row-and-the-corrected-documents
plan: "15"
subsystem: docs
tags: [parity-ledger, settings, environment-variables, import, autoupdate, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, and the helper 02-area.mjs"
provides:
  - "The 92 rows of the settings and the environment variables, with their page and their map"
  - "Three scenarios: two more variables that stop the background update, the auto update setting of one marketplace beside another, and the folder that CLAUDE_CONFIG_DIR names"
affects: [the correction of the documents, PCMD-06, the milestone audit]

actuals:
  tokens: 24415
  tasks: 2
  commits: 2
commits: 2
plan_head_before: 0fb68281c390edb9aa9f67bcabffbad9dd0c7751
plan_head_after: 885b6a01ad6a6aa5b93f92f1847f7db48cb19fbc

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/settings-and-variables.json
    - docs/parity/settings-and-variables.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/settings-and-variables.json
  modified:
    - docs/parity/README.md
    - features/marketplace/background-update.feature
    - features/plugin/import.feature

key-decisions:
  - "A variable or a setting that nothing reads is open, also when another setting here has a like effect"
  - "DISABLE_UPDATES works: its effect on plugins is the background update only, and the code reads it"
  - "enabledPlugins has a limit: a project cannot turn off a plugin of the user"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 20 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 92 settings and variables stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check settings-and-variables, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run settings-and-variables: 9 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 15: Settings and Environment Variables Summary

The ledger now has the 92 rows about the settings and environment variables of Claude Code: 7 work, 6 work with a limit, 60 are open, 1 is deferred, and 18 are declined. The seed said 11, 9, 53, 1, and 18.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `d1f286c` | docs: add the parity rows of the settings and variables |
| 2 | `885b6a0` | docs: add the parity rows of the settings that wait |

## The rows

The output of `node $A check settings-and-variables`:

```text
settings-and-variables: 92 rows: declined 18, deferred 1, open 60, shipped 7, shipped-with-limit 6
the seed: 92 rows: declined 18, deferred 1, open 53, shipped 11, shipped-with-limit 9
Departures from the seed: 15
- env.var.CLAUDE_CODE_SYNC_PLUGIN_INSTALL: shipped-with-limit PLDG-07 -> open PLDG-09. Nothing reads the variable, and the method keeps such a row out of the works states. PCMD-06 names only the variable that limits the wait.
- env.var.CLAUDE_CONFIG_DIR: shipped -> shipped-with-limit PLDG-09. The variable moves the plugins of Claude Code too. Here only orchestrators/import/settings.ts reads it, and PI_CODING_AGENT_DIR moves the plugins.
- env.var.DISABLE_UPDATES: open PCMD-06 -> shipped. The seed waits for PCMD-06, but passEnabled in orchestrators/marketplace/background-update.ts reads the variable. Its effect on plugins is the background update only (plugins/loading#when-auto-update-runs). The new outline proves it.
- env.var.ENABLE_TOOL_SEARCH: shipped-with-limit PMCP-10 -> open PMCP-10. A search of the extension and of the three installed companions for the variable found no reader. Another setting with a like effect does not make the variable work.
- env.var.MAX_MCP_OUTPUT_TOKENS: shipped-with-limit PMCP-09 -> open PMCP-09. A search of the extension and of the three installed companions for the variable found no reader. Another setting with a like effect does not make the variable work.
- env.var.MCP_PROTOCOL_NEGOTIATION: shipped-with-limit PLDG-09 -> open PLDG-09. A search of the extension and of the three installed companions for the variable found no reader. Another setting with a like effect does not make the variable work.
- env.var.MCP_SDK_GENERATION: shipped-with-limit PLDG-09 -> open PLDG-09. A search of the extension and of the three installed companions for the variable found no reader. Another setting with a like effect does not make the variable work.
- setting.key.allowedHttpHookUrls: shipped -> shipped-with-limit D-RG11-02. The rules are the same, but only the config files of this extension count, and import does not copy the list. D-RG11-02 says so, and the maintainer confirmed it.
- setting.key.autoUpdate: shipped -> shipped-with-limit PLDG-07 PLDG-09. Import does not copy the value (orchestrators/import/marketplaces.ts). The update runs again after each reload (docs/env-vars.md). D-PL8-02 is about that, but the gate refuses it, because nobody confirmed it. So the limit names PLDG-09.
- setting.key.disableWorkflows: shipped-with-limit PLDG-07 -> open PLDG-09. Nothing reads the setting. Removing the engine is another act of the user, and PWFL-01 names only the variable.
- setting.key.disabledMcpServers: shipped-with-limit PLDG-07 -> open PLDG-09. Nothing reads the list. It is kept for each project, and the field of an entry in mcp-adapter.json is another place that counts for the scope of the plugin.
- setting.key.enableWorkflows: shipped-with-limit PLDG-07 -> open PLDG-09. Nothing reads the setting. PWFL-01 names only the variable CLAUDE_CODE_DISABLE_WORKFLOWS.
- setting.key.enabledPlugins: shipped -> shipped-with-limit PLDG-09. Claude Code lets a project turn off a plugin of the user (plugins/loading, the table of six sources). A scenario that was run once and not kept showed that the skill of the user's plugin stays when claude-plugins.json of the project holds false for it and apply has run.
- setting.key.extraKnownMarketplaces: shipped-with-limit PLDG-07 -> shipped-with-limit PLDG-07 PSRK-04. Two of the forms that import leaves out belong to PSRK-04, which builds them.
- setting.key.httpHookAllowedEnvVars: shipped -> shipped-with-limit D-RG11-02. As allowedHttpHookUrls.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 0
Thin evidence: 6
- env.var.CLAUDE_CODE_PLUGIN_PREFER_HTTPS: An update of an installed plugin with the variable set is in no scenario.
- env.var.CLAUDE_CONFIG_DIR: The scenario names a folder that cannot be read, /dev/null, because no step gives a path of the sandbox to a variable. It shows that import looks there and not in ~/.claude. An import that succeeds from such a folder is not shown.
- setting.key.allowedHttpHookUrls: That a list in the settings of Claude Code has no effect is read from the code and is in no scenario.
- setting.key.autoUpdate: The second update after a reload is read from the code and the page and is in no scenario.
- setting.key.enabledPlugins: The limit itself is in no scenario that stays.
- setting.key.httpHookAllowedEnvVars: That a list in the settings of Claude Code has no effect is read from the code and is in no scenario.
```

No row has PLDG-10. The section "For the maintainer" lists the rows that no requirement names yet.

## New scenarios

Three of the budget of eight. The outline has three examples.

| Scenario | File | Row | How it failed |
| --- | --- | --- | --- |
| The `<variable>` variable set to `<value>` keeps the TUI from updating an autoupdate marketplace | `features/marketplace/background-update.feature` | `env.var.DISABLE_UPDATES`, `env.var.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` | With the plugin expected at the new version, all three examples failed |
| The auto update setting of a marketplace updates its plugins in the background and leaves those of a marketplace without it | `features/marketplace/background-update.feature` | `setting.key.autoUpdate` | With the plugin of the other marketplace expected at the new version |
| Importing the user scope reads the claude code settings from the folder that CLAUDE_CONFIG_DIR names | `features/plugin/import.feature` | `env.var.CLAUDE_CONFIG_DIR` | With another text expected in the warning |

`node $A run settings-and-variables` counts four new scenarios and 9 runs. The fourth, about the source forms that import takes, is from an earlier plan. This area cites it too.

The scenario about `CLAUDE_CONFIG_DIR` names `/dev/null` as the folder, because no step gives a path of the sandbox to a variable. The warnings name the two files that import tried to read there. The settings in the default folder declare a marketplace, and import does not add it.

## Acceptance criteria

Task 1:

- `check --only works` printed 20 rows: met.
- `CI=1 npm run --silent check:parity` printed `Parity gate passed.`: met.
- Each shipped row `env.var.<NAME>` cites a scenario that sets `<NAME>`: met. The outline sets two of them through its examples.
- No row that works says that a variable is not read: met. Five variables that the seed counted as working with a limit are open.
- The commit holds the ledger file, both pages, the map, and the two changed feature files: met.

Task 2:

- `check` printed `settings-and-variables: 92 rows`: met.
- No `gap` and no `not-applicable`: met.
- This summary has the output of `check`, the thin evidence, and the rows that no requirement names: met.
- `git status --porcelain -- parity docs/parity features` prints nothing: met.

For the whole plan, `CI=1 npm run --silent check:static` exited 0, and `npm run --silent parity:render` changed no page. `allowManagedHooksOnly` and `strictPluginOnlyCustomization` are declined, `disableAllHooks` is open with PHRN-10, and `statusLine` is open with PLDG-09, as the fresh reading says.

## Decisions Made

A maintainer could see these choices differently:

- A setting that exists here only under another name or in another place is open, not "works with a limit". This is so for `disableWorkflows`, `enableWorkflows`, `disabledMcpServers`, and the five variables that nothing reads. The note of each row says what a user can do today.
- `enabledPlugins` and `extraKnownMarketplaces` count as working, although `settings.json` is read during an import only. The config files here have the same role, so this difference is a note and no limit.
- `allowedHttpHookUrls` and `httpHookAllowedEnvVars` have a limit: import copies neither list, so a user who had a list in Claude Code has none here until they write it. D-RG11-02 covers that the extension reads its own files only.
- `DISABLE_UPDATES` is shipped. Upstream it also blocks updates of Claude Code itself. That part has no meaning in Pi, and the row says that only the background update concerns plugins.
- The limit of `CLAUDE_CONFIG_DIR` names PLDG-09. The variable moves the plugins of Claude Code, and here `PI_CODING_AGENT_DIR` does that.

## Deviations from Plan

None of the rules for deviations applied. No code changed.

- `package-lock.json` had a change that npm had made in the worktree before the plan started. It was set back to the committed file and is in no commit.
- The optional companions were copied from the main checkout into the git-ignored cache of the worktree, so that no run had to download them.
- A trial scenario showed that `false` in the config of a project leaves the plugin of the user on. It was not kept.

## For the maintainer

- The gate refused D-PL8-02, because nobody confirmed it. It says that the background update runs once for each load of the extension, and not once for each start of Pi. The limit of `setting.key.autoUpdate` names PLDG-09 instead.
- No requirement names these four rows, and they propose nothing: `env.var.CLAUDE_CODE_SYNC_PLUGIN_INSTALL`, `setting.key.disableWorkflows`, `setting.key.enableWorkflows`, and `setting.key.disabledMcpServers`. PWFL-01 could take the two about workflows, because it already builds the variable `CLAUDE_CODE_DISABLE_WORKFLOWS`. PCMD-06 could take the first.
- 20 rows propose "not applicable": `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS`, `CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL`, `ENABLE_CLAUDEAI_MCP_SERVERS`, `MCP_CLIENT_SECRET`, `MCP_DISCOVERY_CACHE`, `MCP_OAUTH_CALLBACK_PORT`, `allowAllClaudeAiMcps`, `allowClaudeInChromeWithManagedMcp`, `desktopMcpServersListScope`, `disableBundledSkills`, `disableClaudeAiConnectors`, `disabledMcpjsonServers`, `enableAllProjectMcpServers`, `enabledMcpjsonServers`, `managedMcpServers`, `statusLine`, `syncClaudeAiPlugins`, `syncClaudeAiSkills`, `workflowKeywordTriggerEnabled`, and `workflowSizeGuideline`.
- Six rows propose "declined": `CLAUDE_CODE_ENABLE_BACKGROUND_PLUGIN_REFRESH`, `CLAUDE_CODE_MCP_STARTUP_WAIT_MS`, `MCP_CONNECTION_NONBLOCKING`, `MCP_CONNECT_TIMEOUT_MS`, `MCP_REMOTE_SERVER_CONNECTION_BATCH_SIZE`, and `MCP_SERVER_CONNECTION_BATCH_SIZE`.
- Five rows propose "deferred": `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS`, `CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS`, `MAX_STRUCTURED_OUTPUT_RETRIES`, `MCP_PROTOCOL_NEGOTIATION`, and `MCP_SDK_GENERATION`.
- These rows do not work although the seed says that they work with a limit: `CLAUDE_CODE_SYNC_PLUGIN_INSTALL`, `ENABLE_TOOL_SEARCH`, `MAX_MCP_OUTPUT_TOKENS`, `MCP_PROTOCOL_NEGOTIATION`, `MCP_SDK_GENERATION`, `disableWorkflows`, `enableWorkflows`, and `disabledMcpServers`. Nothing reads any of them.
- A project cannot turn off a plugin of the user (`setting.key.enabledPlugins`). In Claude Code it can. The limit names PLDG-09, because no requirement and no decision is about it.
- Import reads `extraKnownMarketplaces` and not its other name, `additionalMarketplaces`. The limit names PLDG-07.

## Wrong sentences

None of these is in `02-DOC-CLAIMS.md`.

- `.planning/REQUIREMENTS.md`, PCMD-06: "The variables that limit an install and turn off updates work. Rows: N-09, N-15." `DISABLE_UPDATES` (N-15) already turns off the background update. Only N-09 is left to build.
- The research table of the variables, row N-15, says that our gate does not read `DISABLE_UPDATES`. `passEnabled` in `orchestrators/marketplace/background-update.ts` reads it.
- `README.md:639`: "The `import` command adds marketplaces and plugins already defined in Claude Code settings." It leaves out marketplaces with a `file` or a `settings` source, and it ignores `autoUpdate`, `path`, `headers`, and `sparsePaths`.
- No page under `docs/` names `CLAUDE_CONFIG_DIR`, although import reads it. This is a gap and not a wrong sentence.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None.

## Self-Check: PASSED

The three created files exist, both commits are in the branch, and `package.json` and `package-lock.json` are unchanged.
