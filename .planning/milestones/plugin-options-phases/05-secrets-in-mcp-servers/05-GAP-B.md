# Gap fixes, part B: hooks that miss an MCP tool because of its name

One rule closes HOOKDASHKEY-01, HOOKDIRECTENV-01, and HOOKLONGNAME-01: the check that runs just before pi-mcp-adapter calls a server now serves every server, not only one without an entry in `mcp-adapter.json`. HOOKNOTICEMIX-01 has its own small change in the same commit.

| Gap | Commit | Result |
| --- | --- | --- |
| HOOKDASHKEY-01 | `cbcf4f86` | closed |
| HOOKDIRECTENV-01 | `cbcf4f86` | closed |
| HOOKLONGNAME-01 | `cbcf4f86` | closed |
| HOOKNOTICEMIX-01 | `cbcf4f86` | closed |
| Pages, CHANGELOG, PROJECT.md, ARCHITECTURE.md | `7e6570c6` | done |

## Measured before the change

Each case ran in real Pi with pi-mcp-adapter 7.0.1, a stub server, and a scripted model.

| Gap | Case | Name in Pi | What the hooks did |
| --- | --- | --- | --- |
| HOOKDASHKEY-01 | the user's server `my-server`, tool `echo`, called through `mcp` with `server` | `mcp__my_server__echo` | A hook with `mcp__my-server__echo` ran neither before nor after the call. A hook with `*` ran on both. |
| HOOKDIRECTENV-01 | a plugin's server, `MCP_DIRECT_TOOLS=github/search` | `mcp__plugin_hook_demo_stub_server___echo` | A hook with the full name ran neither before nor after. A hook with `*` ran, got Pi's name, and got no `mcp_server`. |
| HOOKLONGNAME-01 | a plugin's server, tool `delete/namespace`, a joined name over 64 characters | `mcp__plugin_kubernetes-operations_kubernetes-cluster-ad_8ac1ca80` | A `PreToolUse` hook with the full name did not run. A `PostToolUse` hook with the full name ran. |

HOOKNOTICEMIX-01 was read in the source and then shown by a unit case and a scenario.

## The rule, and what was weighed

pi-mcp-adapter sends an approval request before each call, with the server's key and the tool's own name. From these two, the extension builds Claude Code's name: `mcp__<server>__<tool>`, with `_` for each character that Claude Code replaces. The key of a plugin's server is Claude Code's server name and one more `_`. The key of a user's server is its name. Each matching `PreToolUse` hook that did not run for the call runs then.

| Question of the task | Answer |
| --- | --- |
| A hook that runs where it did not run before | Yes. That is the aim, and Claude Code runs it too. |
| A second run of a hook | No for an ordinary call. The hooks that ran for the call are remembered. A second run happens only when another extension changed the arguments after the hook, or when they hold more than 10,000 values or 256 levels. This is the rule that servers without an entry already had. |
| The approval question of the adapter | It stays. The extension answers the request only when a hook has to run. A hook that denies wins. Otherwise the next extension and the user's `approveTools` decide. |
| Calls of other extensions and of app pages | `PreToolUse` hooks now also run for them on a server with an entry. |
| The notices of `unchecked-calls.ts` | They now also show for a server with an entry. |
| Time per call | 0.065 ms for each call with 200 tools and about 100 values in the arguments, when no hook has to run (measured with a script outside the tests). |

The change is small enough to take, so no name has its own repair.

## What changed in the code

- `bridges/hooks/dispatch.ts`: `reachedToolCheckFor` has no condition on servers in memory. `claudeServerName` gives the server's name from its key.
- `bridges/hooks/open-calls.ts`: it keeps each call except one of Pi's own tools, because `directTools` gives names without `mcp__`. `knownTool` keeps the tool that a direct call reached for certain. So the hooks judge the next call before it starts, and a changed input then reaches the server.
- A hook that only Claude Code's name selects reads that name in `tool_name`. Every other hook reads the name that Pi has, so a hook with `*` keeps its behavior on the calls that it already saw.
- The hooks after a call follow the same names, also after a failed call, whose result does not name the tool. After a call inside the proxy tool, they run on the proxy's result (`insideProxyView`).
- A result of another extension's tool that happens to hold `server` and `tool` gives no name. The tool's name in Pi must be a name of that tool (`asksForReachedTool`).
- `domain/mcp-implementation.ts`: `adapterProxyName` encodes a user's key with characters such as `.` or a space as the adapter does.
- `bridges/hooks/unchecked-calls.ts`: a pattern counts as one that can be for an MCP tool, unless each word in it is part of the name of a tool of Claude Code itself. So `Write|.*delete.*` counts and `Edit|Write|Notebook.*` does not.
- Tools of Pi's built-in MCP keep their path. No approval request exists there.

This also closes two cases of "Calls that a hook can miss" that had no item: a call that the adapter makes inside its proxy tool on a server with an entry (`MCP_DIRECT_TOOLS=__none__`, `freezeDirectTools`), and a call of another extension to such a server.

## Evidence

- `features/hook/mcp-entry-tools.feature` is new, with ten scenarios. All ten fail with the source changes taken out, and all ten pass with them.
- `test/bridges/hooks/{dispatch,open-calls,unchecked-calls}.test.ts`, `test/domain/components/hooks/builtin-mcp-tool-names.test.ts`, `test/domain/mcp-implementation.test.ts`, and `test/platform/mcp-approval.test.ts` cover each changed file at 100%.
- `test/integration/adapter-tool-name-conformance.test.ts` compares five unusual server names with the adapter's own function. `test/integration/mcp-approval-conformance.test.ts` reads the shown name from a real request.
- `npm run test:integration` and `test/index.test.ts` pass.
- `features/hook/*.feature` pass: 849 scenarios under the `adapter` profile and 27 under `builtin`, in parts of five files. Two parts took 121 and 137 seconds, over the two minutes asked for, while other checks ran beside them. `features/plugin/subagent-child.feature`, `features/mcp-server/tool-results.feature`, and `features/skill/run-tool-limits.feature` pass too, 96 and 35 scenarios.

## What stays open

`docs/hooks-compatibility.md`, "Calls that a hook can miss", names each case and what a user can do:

- The check does not run when another extension answers or locks the request, when the request has an unknown form, and for a call that is sent from inside a running call of an `mcp_tool` hook.
- A changed input cannot reach a server with an entry when the call stays inside the proxy tool. The call is stopped, and the message says why.
- The first direct call of such a tool is stopped when a hook changes its input. The message tells the model to call again in the same way, and that call works.
- `PostToolUse` hooks do not run for calls of other extensions, or for a resource that the proxy tool reads on a server with an entry.
- A script that compares `tool_name` itself, under a matcher such as `*`, still gets the name that Pi has.

## New texts for `05-SECURITY.md`

AR-05-13:

> A `PreToolUse` hook can miss a call to an MCP server of pi-mcp-adapter when the check just before the call does not run (AR-05-21). A tool then can pass by the name that Pi has for it, or by an unusual spelling of its name, and the user reads a notice. A hook with `*` still runs before each call that the model makes, except a call that the adapter makes inside its proxy tool to a server with an entry. For that call, and for a call from another extension or from the page of an MCP app, this check is the only one, so then no hook runs. At this check, a hook can deny the call, but it cannot change its input, and `continue: false` does not end the turn. `PostToolUse` and `PostToolUseFailure` hooks do not run for a call from another extension or from a page, or for a call inside the proxy tool that reads a resource of a server with an entry. After any other call of the model, they are selected by the tool that the call reached, also when it failed. A pattern can miss such a call only when it is not certain which tool the call reached. The cases are: equal calls at the same time that ask for different tools; arguments that another extension changed after the hooks, or that are over the size limits, while a second open call asks for the same tool; arguments that another extension changed so that they equal those of another open call of a different tool; a request of an unknown form; and a resource tool whose name in Pi ends in a hash. A script that compares `tool_name` gets the name that Pi has when that name selects the hook, so it must accept `_` for `-` and a shortened name that ends in a hash.

AR-05-17: the text stays right, because it is about the tool list of an agent and not about hooks.

AR-05-20: the text stays right. Its evidence moved to `docs/hooks-compatibility.md`, "Calls to a server without an entry through a proxy tool", from "Some calls do not tell which tool they reach" on (line 754).

AR-05-21:

> The check just before a call does not run when another extension answers the request of pi-mcp-adapter first, when it makes the request read-only, or when the request has a shape that this extension does not know. The call then goes on. This holds for every server of pi-mcp-adapter, with or without an entry in `mcp-adapter.json`. The user reads a hook notice that says what to do: in the first two cases once in a load for each server, when a matching hook had not run for the call, and in the third case once in a load, when a hook can be for an MCP tool. A pattern whose words are all parts of the names of Claude Code's own tools, such as `.*Write.*`, gives no notice in the third case. The debug log has one line for each such call, and one more when the notice itself cannot be built or shown. The check also does not run for a call that another extension sends over the adapter's event from inside a running call of an `mcp_tool` hook, and no notice tells that. An installed extension runs with full rights in Pi, and a conformance test checks the shape against the installed release.

## Deviations

- Three scenarios of earlier work changed their expected result, because the behavior changed on purpose. In `features/hook/mcp-tool-names.feature`, a server prefix now also runs before a call with a shortened name, and a `PostToolUseFailure` hook gets the full name. In `features/hook/mcp-reached-tools.feature`, a hook that another extension kept from the first call now stops the second one. So "once for each server" of that notice is now shown by `test/bridges/hooks/dispatch.test.ts` and not by a scenario.
- In the two scenarios about a failed call of `get-issue`, the hook that only Claude Code's name selects now reads `get-issue` in `tool_name`, not `get_issue`.
- The unit case "a call of a server from the adapter's file is not checked" stated the gap itself. It now states that a call is not checked when no hook names its server.
- `test/platform/mcp-approval.test.ts` and the approval probe expect one more field, the name that the adapter shows.

## Places in files of the neighbor

None in the code: `event-router.ts`, `child-lane.ts`, and `recorded-servers.ts` are unchanged. In `docs/hooks-compatibility.md`, only the matcher table, "Tool name mapping", and the sections up to "Calls that a hook can miss" changed.

## Questionable decisions

1. The first call of a renamed tool is stopped when a hook changes its input, and the second one works. The other choice was to read the adapter's configuration and work out the names before the first call. That copies more of the adapter's rules, and it is wrong when a file changes.
2. A hook that only Claude Code's name selects gets that name, and a hook with `*` gets Pi's name. So two hooks of one call can read two names. One name for all would change what a hook with `*` reads today.
3. No `PostToolUse` hook runs after a call that was refused before the server got it, now also on a server with an entry. Before, the `PostToolUse` hooks ran on the refusal text. Claude Code runs none for a call that `PreToolUse` denied, and servers without an entry already had this rule.
4. A pattern such as `.*Write.*` that was written for an MCP tool gives no notice about a request of an unknown form. Without this limit, each user with a hook for `Edit|Write.*` reads a notice that is not for them.
5. A folded matcher such as `mcp__my_server__echo` does not run for a call inside the proxy tool, because Claude Code's name is `mcp__my-server__echo`. It still runs for each call that shows Pi's name.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The check reads a request that the extension already received, and it can only refuse a call. It never allows one. More calls now meet a hook, and the texts of AR-05-13 and AR-05-21 above say which do not.
