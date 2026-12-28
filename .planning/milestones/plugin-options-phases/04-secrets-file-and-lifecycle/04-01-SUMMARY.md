---
phase: 04-secrets-file-and-lifecycle
plan: 01
subsystem: plugin-options
tags: [userConfig, secrets, mcp, notifications, environment]
requires:
  - "Phase 1: mcpOptionBlock, the option variables, and the notice of a held-back server"
provides:
  - "isServerSecret in domain/claude-mcp-variables.ts: the one test of a key whose value no MCP server can get yet"
  - "The reason `secret` of McpOptionBlockReason and McpOptionBlockedReason, before every other reason"
  - "The catalog block mcp-option-blocked-secret"
  - "Option variables that never name a secret, neither as a value nor as one to leave"
affects: [04-03, 04-05, 04-07, 04-08, 04-09, phase 05]
actuals:
  tokens: 15712
  tasks: 2
  commits: 2
plan_head_before: 17179d0a0a559c707ee9d001c62c78c85a8c87d2
plan_head_after: 67544926e9732b41a6d2c0cc0f02d02e049852ed
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
    - extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - schema/claude-plugin.schema.json
    - docs/output-catalog.md
    - docs/json-output.md
    - features/mcp-server/saved-options.feature
    - features/plugin/options.feature
key-decisions:
  - "A sensitive option counts as a secret for MCP servers whenever it has no entry in mcpValues, also when the saved values cannot be read"
requirements-completed: []
duration: 20min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 01: Servers That Name a Secret Summary

**An MCP server that names a secret option now says that it cannot get one yet, as text and as JSON. Pi's environment loses the variable of an option as soon as a command makes it sensitive.**

## Performance

- **Duration:** about 20 minutes
- **Completed:** 2026-12-27
- **Tasks:** 2, in 2 commits
- **Files:** 25, all in the plan's `files_modified`

## Accomplishments

- `mcpOptionBlock` tries the reason `secret` first and names only the secret keys. The stage, the sync, and the built-in registration share it.
- The line of the notice ends after its last key, because no step of the user starts the server yet. The member `sensitive` is gone from the notice, its JSON form, and the schema.
- `stateVariables` names no secret, so the ledger deletes a variable that an earlier apply set, also in the apply after a command.
- A sensitive option with a declared default, or an optional one with no value, still reaches its server.

## Task Commits

1. **Task 1: A server that names a secret says that it cannot get one yet** - `af73ee0` (feat)
2. **Task 2: No process variable holds a secret** - `6754492` (fix)

## Scenarios that failed first

- `features/mcp-server/saved-options.feature:1016`, "The notices of an install name a secret that a server cannot get and an option that the plugin does not declare (D-PO4-04, D-PO1-07)". Before the code, the notice of `keyed` had `"names":["count","token"],"reason":"refused","sensitive":["token"]`.
- `features/plugin/options.feature:1291`, "An option that an update makes sensitive loses its variable after the command (D-PO4-04)". Before the code, the bash tool returned `user:PI_CLAUDE_MARKETPLACE_OPTION_8327543a562fe281` and not `(no output)`.
- With the filter of `stateVariables` switched off, the two unit rows for the apply after a command fail. The two rows for the apply for a load, and the two rows with a declared default, pass without the change. They are guards.

## Checks

| Check | Result |
| ----- | ------ |
| Adapter profile: `plugin/options`, `mcp-server/saved-options`, `mcp-server/options` | 87 scenarios passed |
| Built-in profile: `plugin/options`, `mcp-server/saved-options`, `mcp-server/builtin-options` | 27 scenarios passed |
| Adapter profile: `mcp-server/options`, `mcp-server/lifecycle`, `plugin/install-options`, after Task 1 | 107 scenarios passed |
| Direct coverage of each changed source file | full |
| `test/integration/adapter-expansion-conformance.test.ts` | 114 passed |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | passed |
| `npm run schema:generate` after the commits | changed no file |
| Commit hook `npm run check:commit`, both commits | passed |

## Deviations from Plan

- **`savedFaultsOf` is gone.** The plan kept this private function of `shared/notification-mcp.ts`. Without the member `sensitive`, its branch for the reason `refused` had no effect any more, so the rest is one expression in the new `optionBlockedRemedies`. The lines of the other reasons did not change, and the catalog test proves it.
- **`builtinServerConfig` gives no block.** The plan says that it "gives the block and no config". It returns `undefined`, and `builtin-registration-step.ts` asks `mcpOptionBlock` again for its debug line. The unit row checks `undefined`.
- **The scenario of Task 2 does not publish the marketplace.** The background of `features/plugin/options.feature` does that already.
- **The header of `test/architecture/mcp-config-notices.test.ts` did not change.** It said "eight" while there were nine blocks. Now eight is right.

## Questionable decisions

1. **Saved values that cannot be read give the reason `secret` for a sensitive option.**
   - What the user sees: with a broken `pluginConfigs`, a server that names a sensitive option says that it cannot get a secret yet, and not that the file cannot be read. This also holds for a sensitive option that has only a default. The load warning still names the file, and a server without a sensitive option still gets the reason `unreadable`.
   - Why: `isServerSecret` has the form that the plan fixed, and nobody knows whether the user saved a secret. The catalog says it, and a unit row pins it.
   - Alternative: let `unreadable` win when the option has a default or is optional, because the server could start after the correction. Then the notice can name a step that does not start the server, when the file turns out to hold a secret.
   - Cost to change: one condition in `isServerSecret`, one unit row, and one sentence of the catalog.
2. **A sensitive option whose declared default is too long for a variable gives the reason `secret`, not `too-long`.**
   - What the user sees: a wrong cause for a server that cannot run in either case. It needs a default of more than 128 KB, so it is a theoretical case.
   - Why: the option has no entry in `mcpValues`, and the fixed rule reads only that.
   - Alternative: read the cause of the refusal too.
   - Cost to change: one condition and one unit row.
3. **The notice gives one reason (assumption of the plan).** A server that names a secret and has another fault shows only the secret. The other fault shows in the warning of the load, in `configure <plugin>`, and in `info`. The alternative is one line for each reason, which changes the public JSON form.
4. **A server that the running pi-mcp-adapter starts again before the next `/reload` gets an empty text for the option (assumption of the plan).** The old value would keep it running, but it would leave a secret in Pi's environment. A change costs the filter of `stateVariables` and its scenario.
5. **A declared default of a sensitive option is no secret (assumption of the plan).** It stands in the plugin's manifest and in `state.json`. The alternative holds back each server that names such an option, also when nobody saved a value.

## For the next plans

- `isServerSecret(options, key)` is true when the key is in `options.sensitive` and not in `options.mcpValues`. A reader of the secrets file must put each secret key into `sensitive` and leave it out of `mcpValues`. Then the servers, the notices, and the variables follow with no further change.
- `optionRemedies` still takes `sensitive`, for the warning row of a load and for `unsetOptionError`. The notice of a server gives it an empty list.
- The catalog paragraph below "MCP server left out" counts the blocks by their place: `secret` is the fifth of eight.
- `docs/mcp-compatibility.md`, `docs/env-vars.md`, and the other documents were not changed here.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-04-01 and T-04-02 have their mitigations: the scenario and the unit rows of Task 2, and the closed schema with its rows of Task 1.

## Self-Check: PASSED

Both commits are ancestors of HEAD, the changed files are the 25 of the plan, and the closing checks ran on the committed tree.
