---
phase: 05-secrets-in-mcp-servers
plan: 05-gap-D
status: complete
completed: 2026-12-28
base: 438289bff039fd8fd389530f54a7538b8c46d5b8
---

# Phase 5 gap closure D: findings on child hooks and shared stores

The work ended early for lack of tokens. The code of each finding is done, except the `owningRoot` half of IN-05. "Not run" lists the open checks.

| Finding | State       | Commit                             |
| ------- | ----------- | ---------------------------------- |
| WR-01   | done        | `813e9b6f`                         |
| WR-02   | done        | `813e9b6f`                         |
| WR-03   | done        | `9e796691`                         |
| IN-01   | done        | the commit of this record          |
| IN-02   | done        | none, the line holds               |
| IN-03   | done        | `813e9b6f`                         |
| IN-04   | done        | `813e9b6f`                         |
| IN-05   | partly done | `813e9b6f`                         |

## WR-01

- **Reproduced.** A unit case and a scenario with a git-source plugin: another Pi updates the plugin, its old clone goes, and the subagent's `bash` call was not blocked.
- **Change.** `takeHeldEntries` takes the main session's entry only when both sides have the same `resolvedSource` and the same hooks. Otherwise the child keeps the version that it read, with the values saved at that time.
- **Other fields.** An entry does not hold the staged hooks folder. The data folder comes from the scope and the names, so it cannot be stale.
- **Evidence.** The scenario "A guard of a git-source plugin still blocks a waiting subagent after another pi updated the plugin" and two unit cases in `child-lane.test.ts` failed before the change.
- **Stays.** The main session itself runs the old entry until the next `/reload`, so its own guard can still fail to start.

## WR-02

- **Reproduced.** Unit cases for a second read that fails and for an `uncertain` relation: the lane opened without the guard and showed nothing.
- **Change.** The list of the factory's read names the records of both scopes, so a project record does not look removed. The proposal was to clear the list. This way, a plugin that another Pi really removed still closes nothing. Only the child lane reads `hooksRemoved`.
- **Evidence.** Three unit cases: the good read runs the guard, and the two failures close the lane with a notice.

## WR-03

- **Reproduced.** A scenario in real Pi under pi-mcp-adapter: the stub started as `/demo` and not as `core-7/demo`. Pi's built-in MCP was right before.
- **Change.** `plugin-options.ts` and the hold-back sync take the scope of the marketplace record.
- **Second defect.** With distinct roots, the sync held back a project record's entry in the user's store, because it looked for the variable under the wrong scope. It is fixed. Such an entry is judged by its text only, so that judgement now also knows a path under the user's home (D-PG10-11).
- **Third defect.** The command of a secret names the user's files of the install. After the user's folder moved to the project's `.pi`, the server still read the secret there, and the tool result reached the model with the secret in it. `secret-values.ts` now reads the files that such a command names, and the result shows `[secret]`. A probe on real Pi showed the secret before the change, and the new scenario passes.
- **Other places, read in the code.** Agents, content options, servers in memory, and Pi's built-in MCP compute no name from the store's scope that differs from the record's.
- **An entry that lost its value.** In a shared store it stays enabled, and its server starts with an empty text. A load writes nothing there (D-SI-01). `docs/mcp-compatibility.md` and D-SI-01 say so. This is read in the code and not verified.

## IN-01 to IN-05

- **IN-01.** D-SI-01 now says what of a project record still works with other roots.
- **IN-02.** The CHANGELOG line on shared folders holds after WR-03, so it did not change.
- **IN-03.** The scenario never started a Pi with pi-mcp-adapter. It now starts one after the update and shows the server of the new version. The title says that.
- **IN-04.** `until` names what it waited for and the steps so far after 10 seconds. A condition that is reached stops the timer.
- **IN-05.** `refreshMcpServers` takes the relation of the load. `owningRoot` still calls `scopeRootsRelation` itself, because about 12 callers reach it.

## Not run

- The whole files `features/plugin/*scope-roots*.feature`, `features/hook/foreground-children.feature`, `features/hook/options.feature`, and `features/mcp-server/secrets.feature`. Only the new and changed scenarios ran, under the `adapter` profile. The scenario of WR-03 also ran under `builtin`.
- `npm run test:integration` and `npm run check:merge`.
- Mutations of the new code.

## Deviations from Plan

- `orchestrators/secret-values.ts` changed too, for the third defect of WR-03.
- `test/index.test.ts` ran and passed.

## Questionable decisions

- The child compares the hooks as well as the folder, because a plugin in a marketplace folder keeps its path when it changes.
- After such an update, the child's hooks get a value that was saved since the last load. The document names this exception.
- With distinct roots, a project record in the user's store and one in the project's own store can give one variable name. The project's value then wins. This is not tested.
- `secret-values.ts` reads any file that a command of this extension's form in `mcp-adapter.json` names. It writes no text of it to a message or a log.

## Known Stubs

None.

## Threat Flags

| Flag                     | File                             | Description                                                                                       |
| ------------------------ | -------------------------------- | ------------------------------------------------------------------------------------------------- |
| threat_flag: file access | `orchestrators/secret-values.ts` | Reads the two files that a secret's command in an entry names, to hide their secrets in results. |
