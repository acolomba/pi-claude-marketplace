---
phase: 05-secrets-in-mcp-servers
plan: 09
subsystem: plugin-options
tags: [secrets, MCP, mcp-adapter.json, registration in memory, notifications]
requires:
  - "The holder of the servers in memory from plan 05-07"
  - "The notice kind entry-fields-dropped and the optional file of option-blocked from plan 05-08"
provides:
  - "directOptionKeys and mcpOptionBlock without the reason secret: one judge for every field and both implementations"
  - "withoutMemoryServers: the document without the entries of the servers that run from memory, and the fields that they lose"
  - "entryFieldsDroppedNotices, raised by the stage, configure, and the load"
  - "A table that gives each declared server exactly one form, for five places and five states of a secret"
affects: [name collisions at the load, grants of agents, info, documentation]
actuals:
  tokens: 69096
  tasks: 4
  commits: 4
plan_head_before: 6db66d8425bf8646b45de78fb2903c437db32ae6
plan_head_after: bd1bb7e5ad0c6c45a2c130f16840f109da503b36
tech-stack:
  added: []
  patterns:
    - "A row runs a real stage, then the first pass of the holder, and compares the entry and the registration together"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/mcp/entry-fields-notice.ts
    - test/bridges/mcp/entry-fields-notice.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
    - extensions/pi-claude-marketplace/domain/user-config.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/option-withhold.ts
    - extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts
    - extensions/pi-claude-marketplace/bridges/mcp/builtin-entry.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts
    - extensions/pi-claude-marketplace/orchestrators/option-sync.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - schema/claude-plugin.schema.json
    - features/mcp-server/secrets.feature
    - features/mcp-server/saved-options.feature
    - features/plugin/secrets.feature
    - features/lib/mcp-server-http.ts
    - features/step_definitions/mcp-server/configuration.steps.ts
    - test/orchestrators/mcp/runtime-servers.test.ts
    - docs/env-vars.md
    - docs/mcp-compatibility.md
    - docs/output-catalog.md
    - docs/json-output.md
key-decisions:
  - "A server whose command, arguments, or address name a saved secret has no entry in mcp-adapter.json, and the session registers it (D-PO5-01, D-PO5-03)"
  - "The option sync only takes entries out of the file. The next stage writes one again (D-PO5-03)"
  - "The reason secret is gone from every type, text, and schema, because no server waits for a secret any more (D-PO5-01)"
requirements-completed: []
duration: 65min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 09: A Server with a Secret in Its Command, Arguments, or Address Runs Summary

**A server whose command, arguments, or address name a saved secret now runs under both MCP implementations. Under pi-mcp-adapter it has no entry in `mcp-adapter.json`, and each session registers it in the adapter's memory. The notice reason `secret` is gone.**

## What was built

| Task | Commit | What changed |
| --- | --- | --- |
| 1. The way into memory | `0c3732ff` | The judge lets a saved secret through in every field. The stage writes no entry for such a server, the sync takes a present one out, and the holder registers it |
| 2. The notice on lost fields | `23986eee` | One notice names each field of the user that does not apply to a server in memory. `configure` names no file for a waiting server without an entry |
| 3. The reason `secret` | `5e76d2d1` | The reason leaves the types, the texts, the JSON schema, and the catalog |
| 4. One form for each server | `bd1bb7e5` | The table of 25 rows and the table of the sync, five scenarios, the path and query in the log of the HTTP stand-in, and the documents |

## Checks

| Check | Result |
| --- | --- |
| Unit tests of every changed test file, on the last commit | 2055 passed |
| `test/architecture/**` | 1159 passed |
| Direct coverage of the changed modules of tasks 1 to 3 | Complete |
| `mcp-runtime-register` and `adapter-expansion` conformance tests (after task 1) | 123 passed |
| Profile `adapter`: `secrets`, `configuration`, `saved-options` of `mcp-server` | 85 scenarios passed |
| Profile `builtin`: `secrets`, `configuration` of `mcp-server` | 37 scenarios passed |
| Profile `adapter` after task 2: `secrets`, `lifecycle`, `configure` | 115 scenarios passed |
| `plugin/secrets.feature` on the last commit, both profiles | Passed (31 scenarios under `adapter`) |
| `npm run check:features`, `npx tsc --noEmit`, `npm run fallow` | Passed |
| The commit hook of each commit | Passed |

Not run, as the plan says: `npm run check`, `npm run check:merge`, and a whole cucumber profile.

### Failures seen before the change

- Task 1: with the old production code, 6 of 82 scenarios failed: the two new ones and four changed ones.
- Task 2: both new scenarios failed with the production change taken out.
- Task 3: the row that refuses the reason `secret` failed against the old schema.
- Task 4: with the production code of the plan's base, all five new scenarios failed under `adapter`, and the four of them that run there failed under `builtin`. 35 of the 66 tests of `runtime-servers.test.ts` failed there too. On the code of tasks 1 and 2 the two tables passed at once, so they found no fault to correct.
- Not seen to fail: the changed scenario "A secret stands in the secrets file and nowhere else after every command that names the plugin (D-PO4-05)". Its edit only takes away the rows of the old notice.

## Deviations from Plan

1. **Three files outside the list.**
   - `bridges/mcp/option-blocked-notice.ts`: the builder takes the optional `file`, because `configure` names a waiting server that has no entry.
   - `bridges/mcp/substitute.ts`: one comment, which said that Pi's built-in MCP still blocks such a server.
   - `test/index.test.ts`: one expected debug line, now `unset (token)` and not `secret (token)`.
2. **Two listed files did not change.** `test/orchestrators/plugin-options.test.ts` passed as it was, because only a comment of its source changed. `features/step_definitions/mcp-server/secrets.steps.ts` needed no new step. Both new steps are about the HTTP stand-in and stand in `configuration.steps.ts`.
3. **The scenario on the command checks the whole file.** `install --config` installs first and saves then, so the file exists and holds `"mcpServers": {}`. The scenario compares that text. A plugin whose secret is saved before the install makes no file, and rows of `stage.test.ts` hold that.
4. **The two tables stand in the group `atSessionStart`**, because the pass that they run is that function.
5. **The two plugins of one name have marketplaces of one name too, from two sources.** That is the harder case of the plan's row, because only the source tells the two secrets apart.

### Removed or replaced unit rows

No row went without a new row for the same place:

- `option-blocked-notice.test.ts`: "names the keys of a secret and nothing more (D-PO4-04)" is gone, because its reason is gone.
- `notification-mcp.test.ts`: the row on the line with the reason `secret` is gone, for the same reason. So is the state `mcp-option-blocked-secret` of `mcp-config-notices.test.ts`.
- `notification-wire.test.ts`: the row that accepted the reason now refuses it.
- `claude-mcp-variables.test.ts`: the four rows in which a secret blocks a server are now rows in which it blocks nothing, or blocks as unset, refused, or unreadable.
- `builtin-entry.test.ts`, `stage.test.ts`, `option-withhold.test.ts`, `runtime-servers.test.ts`: each row that held a saved secret back now shows the registration, the missing entry, or a home path.

## Questionable decisions

Each point names what the user sees, the reason, the alternative, and the cost of a change.

1. **The way back into the file.** When the value is no secret any more, the server keeps running from memory with the same value. It gets an entry again at the next install, update, reinstall, or enable. This differs from D-PO5-01, which judges the way anew at each option sync. To write an entry, the sync would have to check the name against every source, stamp the entry, and take the lock of a scope without a file. The cost of a change is that part of the stage inside the sync.
2. **An entry that the user deleted by hand comes back as a registration** at the next load, when its server names an option in its command, arguments, or address. `/mcp-adapter disable` is the way to turn a server off. The alternative is a mark in the install record for each server in memory, which is a new record field.
3. **A reload can be needed twice after a hand edit.** The user writes a secret into the file by hand, and the server's entry holds a field that no longer applies. The step before the load shows no notice, so it holds the entry back, and the load takes it out. When pi-mcp-adapter started its runtime already, it has read the old entry and refuses the name also at the second try. Then the server starts only after one more `/reload`, and only a debug line says so. It happens without a cached list of the tools, with an `eager` or `keep-alive` server, and with a project server. `docs/mcp-compatibility.md` names it. The alternative is to move the entry silently and lose the notice. Plan 05-10 reports the taken name.
4. **A server in memory whose required secret the user takes out of the file by hand has no form.** `info` says that it is not loaded, and the list of `configure` says that the value is missing. The load shows no row, as today for an option that is not set. The alternative is a held-back entry that the load writes, with the cost of point 1.
5. **A file with comments keeps the entry until the load**, because its rewrite needs a notice. The entry is held back until then and holds no secret.
6. **A stub of the user that an entry had taken in does not come back** when the plugin goes away later. The fields that applied stay in `serverChoices`, and the notice names the others. The alternative is to keep the whole stub in the store, which changes its form.
7. **A stub of the user under the key of a server in memory stops the registration.** With `disabled`, that is what the user asked for. Plan 05-10 reports any other stub.
8. **A second plugin with the key of a server in memory installs.** The install looks at files only. Plan 05-10 lets the load report it. The alternative is a look at the install records in the stage, which sees only its own scope.
9. **A secret over 128 KB in one argument cannot start a server on Linux, and `~${user_config.KEY}` with a value that starts with `/` becomes a path below the home folder.** Both are as with any option today.
10. **Until plan 05-11, pi-subagents refuses to start an agent that grants the tools of a server in memory.** Nothing is released between the two plans.
11. **The notice `option-blocked` of `configure` names the scope and no file for a server without an entry.** In JSON, `file` is missing then. The alternative is to name a file that holds nothing about the server.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-05-26: a scenario searches every file and the environment of bash, of a hook, and of another server. T-05-27: rows keep a stub, another plugin's entry, and the bytes of a file without an entry of the plugin. T-05-28: the two tables. T-05-29: the notices and debug lines hold keys and field names only. T-05-30: a row compares the secret of the registered server. T-05-56 is accepted, and `docs/env-vars.md` and `docs/mcp-compatibility.md` say it.

## Known Stubs

None.

## Notes for later plans

### Changed scenarios

| File | Old title | New title |
| --- | --- | --- |
| `mcp-server/saved-options.feature` | The notices of an install name a secret that a server cannot get and an option that the plugin does not declare (D-PO4-04, D-PO1-07) | The notices of an install name a wrong saved value beside a saved secret and an option that the plugin does not declare (D-PO5-01, D-PO1-07) |
| `mcp-server/saved-options.feature` | An install holds a server back when the value of its option comes from the secrets file (D-PO4-04) | An install writes no entry for a server when the value of the option in its arguments comes from the secrets file (D-PO4-04, D-PO5-01) |
| `mcp-server/saved-options.feature` | Saving a secret holds back the server that names it (D-PO4-04) | Saving a secret takes the entry of the server that names it in an argument out of the file (D-PO5-01, D-PO5-03) |
| `mcp-server/saved-options.feature` | A server that waits for a value in the secrets file that the plugin does not mark gets it once the user saves it again (D-PO4-02) | A server keeps its value when a new save moves the value out of the secrets file (D-PO4-02, D-PO5-01) |
| `plugin/secrets.feature` | A secret stands in the secrets file and nowhere else after every command that names the plugin (D-PO4-05) | The title stays. Six `mcp-config-notices` rows are gone |

### For plan 05-10, on a taken name

- `followLoad` in `orchestrators/mcp/runtime-servers.ts` tries a taken name twice. After the second try it only writes the debug line `MCP server <key> not registered: another server has its name`. That loop is the place for the notice with the holder `other`.
- `hasEntry` in `chosenServers` leaves out a key that an entry has, with no line at all. A stub of the user ends there, and so does an entry of another plugin. That is the place for `user-file` and `project-file`.
- `chosenServers` writes `MCP server <key> not registered: <other key> holds its Pi namespace` for two servers with one namespace. That is `installation`. A project's server that takes the place of the user's one with the same key writes nothing.
- See point 3 of "Questionable decisions": the `other` text already says `/reload` first, which is right for that case.

### For plan 05-13, on the documents

- `docs/mcp-compatibility.md`, "Plugin options": the new paragraph on a server without an entry says nothing yet about the approval of a project server, `info`, `/mcp-adapter disable`, and the grants of agents. The paragraph "pi-mcp-adapter approves a project server by a hash of its entry" speaks only of servers with an entry.
- `docs/mcp-compatibility.md`, "User overrides": the store `serverChoices` now also keeps the choices of a server that runs without an entry. The paragraph names only a server that is not installed.
- `docs/mcp-compatibility.md`, "Connection lifecycle": the text speaks of entries. A server in memory gets the same defaults, and the load connects it at once.
- `docs/mcp-compatibility.md`, "Server and tool names": the sentence on an install that does not see the key of a server without an entry must name the notice of plan 05-10.
- `docs/mcp-compatibility.md`, "Divergences": no entry says that such a server is missing from `mcp-adapter.json`.
- `.planning/PROJECT.md` and `.planning/codebase/ARCHITECTURE.md` still name the reason `secret` of `mcpOptionBlock` and say that no server gets a secret. This plan does not change them.

### For everyone

- A silent run of the sync leaves to the load each move that needs a notice. The option is `silent`, in the place of `keepCommentedFile`.
- A scenario that expects a server in memory after a reload must first wait until the adapter has listed the tools. Without that wait, the case of point 3 makes it fail at times.
- `McpHttpRequest` has `pathAndQuery`. Its reader refuses a line without it.

## Self-Check: PASSED

The four commits are ancestors of HEAD, both created files exist, every other changed file is in the plan's list or under "Deviations from Plan", no file was deleted, and `package-lock.json` did not change.
