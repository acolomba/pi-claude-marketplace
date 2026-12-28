---
phase: 05-secrets-in-mcp-servers
plan: 08
subsystem: plugin-options
tags: [secrets, MCP, notifications, JSON output, uninstall]
requires:
  - "The option-blocked notice with unreadable files from plans 05-04 and 05-05"
provides:
  - "The notice kinds entry-fields-dropped, server-name-taken, and agent-grant-left-out, with text, order, JSON form, schema, and catalog blocks"
  - "An optional file in variables-missing, credentials-blanked, tool-rules-unenforced, and option-blocked"
  - "UnstageOutcome.dropped.mcpServers from the record, not from the entries of mcp-adapter.json"
affects: [registration in memory, grants of agents, info, documentation]
actuals:
  tokens: 24565
  tasks: 2
  commits: 2
plan_head_before: 713af43489a41fc4f2cae6aa780e662da7a69ce6
plan_head_after: 0b239531301bc90988625589f087ef1233ee75e4
tech-stack:
  added: []
  patterns:
    - "One private function gives the place of a server in a notice line, with the file or with the scope only"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - schema/claude-plugin.schema.json
    - docs/output-catalog.md
    - docs/json-output.md
    - test/architecture/mcp-config-notices.test.ts
    - test/shared/notification-mcp.test.ts
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-wire.test.ts
    - test/shared/notification-dispatch.test.ts
    - test/orchestrators/marketplace/shared.test.ts
key-decisions:
  - "A notice on a server that has no entry names the scope and no file (D-PO5-03)"
  - "A removal takes every server that the record declares out of the record, once its MCP step returned (D-PO5-03)"
requirements-completed: []
duration: 22min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 08: The Notices on a Server without an Entry Summary

**The output has words for the three facts that a server without an entry in `mcp-adapter.json` brings, and a removal takes such a server out of the record too. No command shows one of the new forms yet.**

## What was built

| Task | Commit | What changed |
| --- | --- | --- |
| 1. Notices | `0b263d77` | The kinds `entry-fields-dropped`, `server-name-taken`, and `agent-grant-left-out` with one text for each case, one JSON form, and one place in the order. Four present kinds can leave `file` out |
| 2. Removal | `0b239531` | `cascadeUnstagePlugin` counts the servers of the record. `foldUnstageNotices` also drops the three new kinds of a removed server |

## Checks

| Check | Result |
| --- | --- |
| New rows of task 1 before the code | 60 of 925 failed, all of them new or extended rows |
| New rows of task 2 before the code | 4 failed. The row on a file that is not valid is a guard and passed |
| Tests of task 1 (8 files) | 1066 passed |
| Tests of task 2 (10 files) | 1368 passed |
| Direct coverage of the five notification modules and of `orchestrators/marketplace/shared.ts` | 100% |
| `lifecycle.feature` and `uninstall.feature`, profile `adapter` | 76 scenarios passed |
| `npx tsc --noEmit`, `npm run fallow` | Passed |
| `test/architecture/**` | 1163 passed |
| Catalog blocks of the three kinds | 7 |
| `npm run schema:generate`, then `git diff` | No difference |
| `pre-commit` on the two documents | Passed |
| The commit hook, both commits | Passed |

## Deviations from Plan

1. **Two subject functions in `notification-json.ts`, not one.** The plan lets `wireNoticeSubject` leave `file` out. The payload is checked against the schema type, where `override-kept`, `ca-file-removed`, `entry-fields-dropped`, and `server-name-taken` need `file`. So `wireEntrySubject` serves these four, and `wireNoticeSubject` serves the four kinds whose `file` is optional. For the same reason, `entry-fields-dropped` shares the arm of `override-kept` only, and `tool-rules-unenforced` has its own arm.
2. **`server-name-taken` shares the arm of `ca-file-removed` in `redactNotice`.** The plan asks for an own arm. The two bodies would be the same, because `holder` is a closed set. It has its own arm in `wireNotice`.
3. **The plugin of a notice counts for every kind in `describesUnstaged`.** Before, only `option-blocked` compared the plugin, and the other kinds compared the key of the server. The plan asks to keep a notice of another plugin. Two plugins can have servers with one key (`a` with `b_c`, and `a_b` with `c`), and `server-name-taken` is about just that case. One test row holds it.
4. After task 2, `orchestrators/marketplace/shared.ts` also names the new kinds, because `describesUnstaged` reads them. No code raises them.

No test of a caller expected a server without an entry to stay in the record, so no present row changed.

## Questionable decisions

Each point names what the user sees, the reason, the alternative, and the cost of a change.

1. **The words "hold a secret".** The texts say that the command, arguments, or address of the server hold a secret. They do not name the option. The reason is that a notice about a lost field or tool is about the consequence, and the plan has no member for the keys. The alternative is a list of the option keys. That needs a new member in the schema and in the code that raises the notice.
2. **`server-name-taken` with `installation` names two cases.** The user reads "another installed plugin, or hello in the other scope". The code that raises it does not say which one it is. The alternative is two values of `holder`, which changes the schema.
3. **`server-name-taken` with `other` says `/reload` first.** pi-mcp-adapter can still hold an entry that this extension just removed, and it does not say what has the name. The alternative is to name the other sources at once, which can send the user after a problem that is gone. The cost is one text and one catalog block.
4. **`server-name-taken` always has `file` in JSON.** It is `mcp-adapter.json` also when the holder is not in that file, and the text then names no file. The plan's interface asks for it. A script can read it as the place of the holder, so `holder` is the member to read. The alternative is to leave `file` out for `installation` and `other`. After a release, that breaks a script.
5. **`agent-grant-left-out` is an MCP notice and not a warning in the agent's row.** The row D-PO5-04 says that the agent's row warns. A standalone install, update, reinstall, or enable does not show the warnings of agents, so the user would not see it there. The alternative is a warning of the agents bridge, and it costs plan 05-11 another route.
6. **The way out of `agent-grant-left-out` gives the agent all tools of the server.** The text says so. The alternative is to say that the option must leave the command, arguments, and address, which only the plugin's author can do.
7. **A second plugin of the same key keeps its notice** (deviation 3). The alternative is to compare the key only, as before for four kinds. The cost is one condition.
8. **A removal that fails late also forgets a server whose entry the user deleted by hand.** Before, that name stayed in the record until the next try. The server has no entry then either, so the record is right now. The alternative is a list of the servers in memory, which the removal does not have.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-05-54: each name of the three notices goes through `printable` and `redactCredentials`, and rows hold a control character and an address with a login. A closed schema refuses a further member. T-05-55: the names leave the record only after the MCP step returned, and a row holds that a step that fails drops none.

## Known Stubs

None. The three kinds and the forms without `file` have no producer yet. Plans 05-09, 05-10, and 05-11 raise them.

## Notes for later plans

- The catalog paragraphs name no command. Each plan adds one sentence after the first sentence of the paragraph, "This notice goes through `notifyMcpConfigNotices`.", and corrects it when its code differs:
  - 05-09, section "MCP server fields dropped (D-PO5-03)": "Every command that stages a plugin's MCP servers, `configure`, and the load show it when they remove the entry of a server that runs without an entry now."
  - 05-10, section "MCP server name taken (D-PO5-03)": "The load shows it for each server that it could not start, after it tried once more."
  - 05-11, section "MCP tools of an agent left out (D-PO5-04)": "Every command that stages a plugin's agents shows it: install, update, reinstall and enable, run directly or inside the reconcile, import and marketplace update cascades."
- The private function that gives the text on an agent is `agentGrantLeftOut` in `shared/notification-mcp.ts`. It takes `server`, `serverTool`, `tools`, and `starts`, and it gives the part of the line after `Agent "demo:runner" from demo in the user scope`. Plan 05-11 exports it for `info`. It escapes control characters and redacts nothing. Resolve redacts a notice before, so `info` must redact the names itself if its own path does not.
- `serverPlace` in the same module gives `in the user-scope mcp-adapter.json` or `in the user scope`. Leave the member `file` out for a server without an entry. Do not set it to `undefined`, because `exactOptionalPropertyTypes` refuses that.
- `server` is the key (`plugin_<plugin>_<server>_`) in the three new kinds, and the declared name in `option-blocked`.
- `McpServerNameHolder` is exported from `shared/notification-types.ts`.
- The line of `option-blocked` with the reason `secret` still says "this server cannot get a secret yet". When no server waits for a secret any more, that text goes.
- `dropped.mcpServers` no longer says whether a server had an entry. A caller that needs that reads `removedNames` of `unstageMcpServers`.

## Self-Check: PASSED

The two commits are ancestors of HEAD, every changed file is in the plan's list, no file was deleted, and `package-lock.json` did not change.
