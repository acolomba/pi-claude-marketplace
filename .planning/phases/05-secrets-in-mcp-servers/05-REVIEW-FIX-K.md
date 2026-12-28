---
phase: 05-secrets-in-mcp-servers
review: 05-VERIFICATION.md, success criterion 4
part: K
status: complete
fixed: [AR-05-13 (failed calls), AR-05-21 (the user reads it)]
documented: [the rest of each case, with a way out]
skipped: [AR-05-13 case 5 has no scenario]
commits: 2
base: f55686d8b92e36e8380c2cd10e4b2a72266db0c9
---

# Phase 5: Fixes of part K, the hooks that did not run and were not reported

Success criterion 4 says: "An agent or a hook that names one of its tools either works or is reported." Two cases broke it for a server in memory. A hook after a failed call was not selected by the tool's own name, and a hook that could not run just before a call left only a debug line. The first hook now runs, and the user reads about the second.

## (a) A hook after a call whose result does not name the tool

A failed direct result of pi-mcp-adapter holds the server and not the tool. The approval request before the call holds both. `reachedToolCheckFor` in `bridges/hooks/dispatch.ts` now gives the tool to the open call (`keepReached` in `bridges/hooks/open-calls.ts`), and the handler after the call reads it (`reachedBy`) before it drops the call. The selection is the one that a successful call already had: the hook is tested once, against Pi's name and the tool's own name together. So a hook that both names select runs once.

`PostToolUse` had the same gap. A successful direct call of a resource tool gives `{server, resourceUri}` and no tool. The same code closes it.

| Point to watch | What the code does |
| --- | --- |
| The request is read when no `PreToolUse` hook has to run | The tool is kept before the check looks for hooks. The check then gives nothing, so nothing is claimed |
| A call that was refused before the server got it | The result has the code `approval_denied`, and no hook runs after it, as before |
| Parallel calls with equal arguments | The request has no id of Pi's call. The tool is kept only with calls that ask for this tool. When two calls ask for it in different ways, no call keeps it. A call of `mcp` keeps none while another open call of `mcp` with equal arguments asks for another tool. Then today's selection stays |
| Pi's name of a tool | A direct call counts only when its name in Pi, with its hash, is a name of this tool. Pi gives each name to one tool |
| Nested calls | The call that a proxy issues keeps the tool, and the proxy's call around it does not |
| Memory of ended calls | The tool stands in the open call, which goes away with the result, at a new session, and at a load |
| A call that reached two different tools | It gives no name |

## (b) A hook that did not run just before a call

`onMcpToolReached` in `platform/mcp-approval.ts` now reports a call whose request it could not use, and `bridges/hooks/unchecked-calls.ts` builds the notice. It goes out as an ordinary hook notice (`hook-notice`, severity `info`), so there is no new JSON kind and no schema change.

| Case | When | How often |
| --- | --- | --- |
| Another extension answered the request first or locked it | A matching `PreToolUse` hook exists that has not run for the call | Once in a load for each server |
| The request has an unknown form | A server in memory exists, the request names no other server, and a `PreToolUse` hook can be for a tool of a server in memory | Once in a load |

The two texts:

> A PreToolUse hook did not run for a call to the MCP server "plugin:hook-demo:stub-server", because another Pi extension answered or locked the approval request of pi-mcp-adapter. The hook did not stop the call. Remove that extension, or load it after pi-claude-marketplace, then run /reload.

> pi-mcp-adapter announced an MCP call in a form that pi-claude-marketplace cannot read, so a PreToolUse hook for MCP tools may not have run for it. The call was not stopped. Update pi-claude-marketplace and pi-mcp-adapter, then run /reload.

They hold the server's display name and no argument, option value, or hook text.

The call goes on, as before. A stop would need a claim, which is exactly what this extension cannot make in both cases. The adapter also has its own rules (`approveTools`) for the call.

## Case 5

A tool of a server that is off, which Pi still lists, has a unit test only. The stub server cannot change its tool list while the tools are frozen, as part G found, so there is no scenario.

## Evidence

Each new scenario runs in real Pi and failed without the change to `extensions/`, for the expected reason: no recorded run of the hook `pattern`, or no notice.

| Check | Result |
| --- | --- |
| `features/hook/mcp-reached-tools.feature`, 3 new scenarios, without the change | 3 failed |
| The same file with the change, profile `adapter` | 11 scenarios passed |
| `features/hook/*.feature`, profile `adapter`, in 30 parts | 838 scenarios passed, each part under 90 seconds |
| `features/hook/*.feature`, profile `builtin`, in 2 parts | 27 scenarios passed |
| Direct coverage of the 7 changed sources | 100% each |
| `test/index.test.ts` | 117 passed |
| `npm run test:integration` | passed |
| Type check, ESLint, `npm run fallow`, `npm run check:features` | passed |

## New text for AR-05-13

> A `PreToolUse` hook with a pattern can miss a call to a server without an entry when the check just before the call does not run (AR-05-21). A tool then can pass by an unusual spelling of its name, and the user reads a notice. A hook with `*` still runs before each call that the model makes. For a call from another extension or from the page of an MCP app, this check is the only one, so then no hook runs. At this check, a hook can deny the call, but it cannot change its input, and `continue: false` does not end the turn. `PostToolUse` and `PostToolUseFailure` hooks do not run for a call from another extension or from a page. After a call of the model, they are selected by the tool that the call reached, also when it failed. A pattern can miss such a call only when it is not certain which tool the call reached: equal calls at the same time that ask for different tools, arguments that another extension changed after the hooks, arguments over the size limits, a request of an unknown form, and a resource tool whose name in Pi ends in a hash. A script that compares `tool_name` gets the name as the call spells it, so it must accept `_` for `-` and a shortened name that ends in a hash.

Where it is written: `docs/hooks-compatibility.md`, "The check just before a server gets a call" and "Calls that a hook can miss".

## New text for AR-05-21

> The check just before a call does not run when another extension answers the request of pi-mcp-adapter first, when it makes the request read-only, or when the request has a shape that this extension does not know. The call then goes on. The user reads a hook notice that says what to do: in the first two cases once in a load for each server, when a matching hook had not run for the call, and in the third case once in a load, when a hook can be for a tool of a server without an entry. The debug log has one line for each such call. The check also does not run for a call that another extension sends over the adapter's event from inside a running call of an `mcp_tool` hook, and no notice tells that. An installed extension runs with full rights in Pi, and a conformance test checks the shape against the installed release.

Where it is written: `docs/hooks-compatibility.md`, "Calls that a hook can miss".

`05-SECURITY.md` is not changed here.

## Deviations from Plan

Files outside the named documents:

- `docs/output-catalog.md` and `docs/json-output.md` name the new texts and the new use of `hook-notice`.
- `.planning/codebase/STRUCTURE.md` lists the new module.
- `features/lib/mcp-stub-server.ts` has a new variable `STUB_CALL_ERROR`, because the stub of a server in memory could not answer a call with an error. The cucumber skill names it.
- `features/lib/mcp-request-answerer.ts` is the other extension of the two notice scenarios.

There is no CHANGELOG line. Servers in memory are not in a release yet.

## Questionable decisions

- A `PostToolUseFailure` hook after a direct call still gets the name that Pi shows (`get_issue`) in `tool_name`, as `PostToolUse` does. Only the selection uses the own name. A hook after a call of `mcp` gets the own name.
- For an unknown form, a pattern counts as one for MCP tools unless it shows that it is about Pi's native tools. So a hook for `mcp__github__.*` can cause a notice that the user does not need. The other choice would hide a real gap.
- A check that throws and cannot be claimed counts as a hook that did not run.
- Any extension on the event bus can send a request of an unknown form and so cause the second notice, once in a load.
- "Once" ends at `/reload`, also when the user did not follow the advice.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
