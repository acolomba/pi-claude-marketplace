---
phase: 05-secrets-in-mcp-servers
review: second review round
part: D
status: partial
fixed: [B2-IN-01, B2-WR-01, B2-WR-02, A2-IN-02]
skipped: [A2-IN-01]
commits: 4
base: 14630d7de33cc37f6ec0a78d2683e6457ea9b465
---

# Phase 5: Fixes of part D of the second review round

Four of the five points are fixed. A2-IN-01 stays as it is, with the evidence below and a sentence for the documents. Each commit passed the commit hook (`check:commit`).

## What changed

| Point | Commit | Change |
| --- | --- | --- |
| B2-IN-01 | `641cdc6f` | `shared/redact-secrets.ts` looks for the JSON text of .NET (`"` as `\u0022`, `+` as `\u002B`), and for each `\uXXXX` form also in capital hex digits |
| B2-WR-01 | `7f38a0c7` | `bridges/mcp/secret-command.ts` never names a bare `node` on Windows |
| B2-WR-02 | `a16de69b` | A damaged `state.json` no longer counts as "no secrets", and an unreadable secrets file hides the results of MCP tools |
| A2-IN-02 | `10077f09` | The notice `MCP server name taken.` names the user's file when that file keeps a project's server off |

### B2-WR-01: the Node of the Windows command

The command names the first of these:

1. the Node that runs Pi, when it is a Node and its path can stand in double quotes
2. the first existing `node.exe` in an absolute entry of `PATH` whose path can stand in double quotes, with the rule of `platform/process-run.ts`
3. `C:/Program Files/nodejs/node.exe`, the place of Node's installer

All three are absolute, so neither shell searches the working folder. When no Node is at the last place, no program runs. The server does not connect, and pi-mcp-adapter says `Failed to resolve <field>: command exited with code <n>`. The entry in `mcp-adapter.json` shows the path. After the user installs Node there, the server connects. A Node on `PATH` counts from the next `/reload`.

### B2-WR-02: a damaged file

- Each text under the options of `claude-plugins.secrets.json` counts always, whatever the install records say, also the secret of a plugin that is not installed.
- A sensitive value in `claude-plugins.json` counts by the mark in the install record. When the records of a scope cannot be read, damaged or of another generation, the commands in the `mcp-adapter.json` of that scope name the keys.
- When the secrets file exists and cannot be read, or a part of it has the wrong form, this text takes the place of each result of an MCP tool: `This result is hidden, because it can hold a saved secret and the claude-plugins.secrets.json of the user scope cannot be read. When the file is correct again, results are shown.`
- When the secrets file does not exist, results stay. So a user who never saved a secret sees no change, also with a damaged `state.json`.

The header comment of `edge/secret-results.ts` says this now.

### A2-IN-02: the file in the notice

An entry of the project that has no definition and holds `disabled: false` only turns on what the user's file turns off. For it, the notice names the user's file, whatever the scope of the plugin. When the user takes out only that entry, the next load names the project's file, because its entry still has the name.

## A2-IN-01: not changed

The point: a server in the user's `mcp-adapter.json` starts in a project whose own server has the same key, has no entry, and is blocked by an option.

It can be done without a write into the user's file: a held-back entry with no definition in the project's file turns the user's server off there. I built this and measured it, and then took it out, because it repairs only half of the case and makes the result change direction.

| State of the project's server | pi-mcp-adapter starts | Message at the load |
| --- | --- | --- |
| Its secret has a value | the user's server | `MCP server name taken.`, holder `installation` |
| Its secret is gone | the user's server | none |

Both rows were measured with pi-mcp-adapter 7.0.1 in a scenario outside the repository: a plugin in the user scope with a server in its entry, and a newer version in the project scope whose server names a secret in an argument. The project's server never ran in either row, because an entry in any file stops its registration. So with the change, the user's server would run while the project's one could run too, and stop only when the project's one lost its secret. In the first row, the change is not possible: an entry in the project's file would keep the project's own server off as well.

The change also amends the rule of D-PO5-01 that the sync only takes an entry out. A way that serves both rows needs pi-mcp-adapter to let a registration in memory win over a file, or the project's definition in a file, which would show the secret.

## Evidence

| Check | Result |
| --- | --- |
| Commit hook on each of the four commits | passed |
| `features/mcp-server/tool-results.feature` and `features/mcp-server/secrets.feature`, adapter profile | 60 of 60 |
| The same two files, builtin profile | 29 of 29 |
| Direct coverage of each changed source file | 100 % (part of the hook) |

Seen to fail with the old source:

- B2-IN-01: 7 unit tests.
- B2-WR-01: 3 unit tests.
- B2-WR-02: 2 new scenarios, one of them under both profiles. The third new scenario guards the user without a secret and passes with both sources. The new unit tests use members that the old source does not have, so they do not compile with it.
- A2-IN-02: 1 unit test and 1 new scenario.

The whole `npm run check` and the whole behavioral suite did not run here.

## Deviations

1. **A2-IN-01 is not changed.** See above.
2. **B2-WR-02 goes further than the point asks.** Every text of the secrets file counts always, and not only while a record cannot be read. There is one rule then, and the documents already say "each saved secret".
3. **B2-WR-01 and B2-IN-01 have no scenario.** No Windows shell and no .NET program runs here. Unit tests cover both. The behavior of the .NET encoder comes from knowledge and was not run.
4. **`tool-results.feature` has its `@mcp` tag on each scenario now**, and not on the feature, because two new scenarios are `@adapter-only`. Under Pi's built-in MCP, no server of a plugin runs without a readable install record.
5. **The first try of two commits failed in the hook** (a nested conditional, and two tags on one scenario). Both were corrected and committed again without `--amend`.

## Questionable decisions

1. **An unreadable secrets file hides each MCP result.** This replaces question 1 of report B. A server in an entry or in memory can hold a secret, and nobody can tell which text it is. It also hides the results of a server that never had one, until the user corrects the file. Alternative: hide only the results of servers whose entry holds a command. Cost to change: medium, because a result must then be matched to its server.
2. **A `claude-plugins.json` that cannot be read hides nothing.** A sensitive value that a user put there by hand, and that this session did not read before the damage, is not found then. Alternative: hide results there too. This would hide them for a user who only made a mistake in a config file with no secret. Cost: small.
3. **The last place of Node on Windows is the installer's place.** Alternatives: hold the server back, which needs a new reason in the domain, the notices, and the schema, or register it in memory, which changes the names of the tools. Cost: medium.
4. **A `node.exe` in an absolute `PATH` entry inside the working folder is not refused.** The lookup of the package manager has the same rule. The lookup of git refuses it, because Claude Code does. Cost: small.
5. **A Node on `PATH` that moves changes the entry**, for example with a version manager. pi-mcp-adapter then asks again to approve a project's server. This held for the path of Pi's own Node before.
6. **A user's server that the user's file turns off gives no notice when the project's file holds a full definition with `disabled: false`.** The notice named the user's file before. The project's own definition runs there, so the user has nothing to do. Cost: one condition.
7. **A POSIX system with Pi on Bun still gets `node` in the command.** `sh` searches only `PATH` for it, so the working folder is no risk unless `PATH` names it.

## Sentences to change in the documents

This work did not touch these files, because another change is open on them.

`docs/mcp-compatibility.md`:

- Line 774, after "for a space (`test/shared/redact-secrets.test.ts`)": "It also finds the text that a JSON writer of .NET gives, for example `\u002B` for `+`. Each text in `claude-plugins.secrets.json` counts, also the secret of a plugin that is not installed, so a `state.json` that cannot be read changes nothing."
- Line 781, as a new paragraph after it: "While `claude-plugins.secrets.json` exists and cannot be read, nobody knows your secrets. Each result of an MCP tool is then replaced by this text: `This result is hidden, because it can hold a saved secret and the claude-plugins.secrets.json of the user scope cannot be read. When the file is correct again, results are shown.` Correct the file to see the results again. Without the file, the results stay (`features/mcp-server/tool-results.feature`)."
- Line 787: "If Pi runs on Bun, for example as one binary, the command needs `node` on `PATH`. On Windows, the next item says which Node the command names."
- Line 789, in place of "For such a path of Node, the command needs `node` on `PATH`.": "The command always names the full path of a `node.exe`, because `cmd.exe` would look for a bare `node` in the project first. When Pi runs on Bun, or when the path of Pi's Node has such a text, it names the first `node.exe` in an absolute `PATH` entry, and `C:/Program Files/nodejs/node.exe` when there is none. If no Node is there, the server does not connect, and pi-mcp-adapter says that the command exited with an error. Install Node there, or put it on `PATH` and run `/reload`."
- After line 745 (any other entry under the key keeps the server from starting): "A server of your user plugin that has an entry also starts in a project whose plugin has a server with the same name and no entry. The server of the project does not run then. Each load says so with the notice `MCP server name taken.`, but it does not while an option keeps the project's server from running. To keep your server off there, disable it with `/mcp-adapter disable <key>`. To run the project's server, disable or uninstall your plugin."
- After line 725: "When your user file turns the server off, `/mcp-adapter enable` cannot turn it on, because both entries have the name of the server. The load names your user file. Take the entry out of both files (`features/mcp-server/secrets.feature`)."

`.planning/PROJECT.md`:

- D-PO5-02: replace "and `node` from `PATH` takes the place of such a path of Node" with "and for such a path of Node, or for Pi on Bun, the command names the first `node.exe` in an absolute `PATH` entry, or `C:/Program Files/nodejs/node.exe`. On Windows it never names a bare `node`, because `cmd.exe` searches the working folder first". Replace "and `node` from `PATH` when Pi runs on Bun" with "and, on POSIX, `node` from `PATH` when Pi runs on Bun".
- D-PO5-06: add "Each text in `claude-plugins.secrets.json` counts, whatever the install records say. When the records of a scope cannot be read, the commands in its `mcp-adapter.json` name the sensitive values of `claude-plugins.json`. While the secrets file exists and cannot be read, one sentence takes the place of each result of an MCP tool. Without the file, results stay."
- D-PO5-03: add to the limits "a server with an entry in the user's `mcp-adapter.json` starts in the place of a project's server with the same key and no entry, because an entry in any file stops the registration. The notice says so, but not while an option blocks the project's server".

`.planning/codebase/ARCHITECTURE.md`:

- Section "Option Values", item 8: replace "A result whose check fails is hidden as a whole, unless the user is known to have no secret (D-PO5-06)." with "It takes every text of the secrets file, and for a scope whose records cannot be read it takes the keys from the commands in `mcp-adapter.json`. While the secrets file exists and cannot be read, each result is hidden as a whole. A result whose check fails is hidden too, unless the user is known to have no secret (D-PO5-06)."

`docs/hooks-compatibility.md`, line 732: add "While `claude-plugins.secrets.json` exists and cannot be read, the hook reads one fixed sentence in the place of the result."

`docs/env-vars.md` is already changed in `a16de69b`.

## Threat Flags

| Flag | File | Description |
| --- | --- | --- |
| threat_flag: program lookup | `extensions/pi-claude-marketplace/bridges/mcp/secret-command.ts` | On Windows, the path of `node.exe` can come from `PATH`, and the entry keeps it. Only absolute entries count, and a path that a shell could change is refused. A person who can write into a folder on the user's `PATH` can already replace programs there. |

The other changes narrow what a secret can reach and add no surface.
