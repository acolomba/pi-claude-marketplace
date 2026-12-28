# Gap record: the findings of the review of the last check before an MCP call

The work stopped early because the token budget ran out. The code for all seven findings is
in place. What was not run is listed under "Not run".

## Findings

"Reproduced in real Pi" means that the new scenario in `features/hook/mcp-entry-tools.feature`
failed before the change. All five new scenarios pass after it, under the `adapter` profile.

| Finding | State | Reproduction | Change |
| --- | --- | --- | --- |
| F1 | Done | Reproduced in real Pi, twice: 10,001 values, and another extension that changes the arguments. Both calls were refused with "Call the tool again in the same way." | `open-calls.ts` keeps a SHA-256 of the JSON text in place of a copy. A hook that ran before the arguments changed runs again. Its denial counts, and its changed input does not. "Call the tool again" shows only for a direct call that made a renamed tool known. |
| F2 | Done | Reproduced in real Pi with the user's server `plugin_hook-demo_stub-server2`: the guard did not run. | `mcp-server-table.ts` compares the whole key when the adapter told the server. `McpToolIdentity.reachedServer` carries the key, also to the `mcp_server` facts after the call. A unit test covers the key `plugin_demo_entry`, which equals Claude Code's name of a plugin's server. |
| F3 | Done | Reproduced in real Pi with `MCP_DIRECT_TOOLS=__none__`: the hooks before and after the call got two ids. | `sentArguments` reads `args` for every proxy call, and `asksProxyOf` accepts `adapterProxyName(server)`. |
| F4 | Done | Reproduced in real Pi with `{"text":5}`. | After `call_failed` inside the proxy, a hook runs only when a request was heard for the call. |
| F5 | Done, unit tests only | By reading the adapter's code. A nested call that a proxy hands over also has the origin `proxy`. | `McpReachedCall` carries `origin`. `direct` fits direct calls only. `proxy` fits calls of a proxy and nested calls. `resource` fits any call. |
| F6 | Done, unit tests only | By reading the list of names. | The list has more names. One word of the pattern must also start such a name, so `.*Create.*` still gives a notice. |
| F7 | Done by removal | By reading the code. | The copy and its limits are gone. |

Evidence for F4: the hooks page of Claude Code (read on 2026-12-28) says that input that fails
validation is rejected before hooks run, so neither `PreToolUse` nor `PostToolUseFailure` fires.

## Deviations

- `features/lib/mcp-implementation.ts` now finds the listed tools of a server that a user
  configured. Before, the wait for such a server beside a plugin's server never ended.
- Two parallel direct calls of the same Pi tool with changed arguments now both make the tool
  known. Pi's name belongs to one tool, so this is certain.

## Questionable decisions

1. **An input that a hook gives again does not stop the call.** The server then gets the
   arguments of the other extension, without the change of the hook. A hook that cleans the
   input can lose its change this way. Alternative: refuse, which stops some calls on each try.
   Cost to change: remove `withoutRepeatedInput` in `dispatch.ts`.
2. **A hook that did not run before still stops the call when it changes the input.** The
   message then says that nothing can change the input.
3. **`call_failed` on a server in memory still runs `PostToolUseFailure`**, because the
   `PreToolUse` hooks ran for that call. Claude Code runs neither.
4. **Names such as `ListAgents`, `SendMessage`, and `ToolSearch` are not in the list of F6**,
   because MCP tools often start with the same word. A pattern for one gives a needless notice.

## Not run

- `test/index.test.ts` and `npm run test:integration` as a whole. Of the integration tests, only
  `mcp-approval-conformance.test.ts` ran, and it passes with the installed adapter.
- `features/hook/*.feature` under both profiles, except the five new scenarios under `adapter`.
- The cost of the digest for 1,000,000 values, and mutations of the changed code.
- A real Pi scenario for the message about a call inside the gateway after a direct call. A
  unit test covers it.
- `CHANGELOG.md` has no line about an input that a hook changes late.

## Texts for the accepted risks

AR-05-13, in place of the case "arguments that another extension changed after the hooks, or
that are over the size limits, while a second open call asks for the same tool":

> arguments that another extension changed after the hooks, while a second open call asks for the same tool under another name or through a proxy

AR-05-13, one more sentence:

> When another extension changes the arguments after a `PreToolUse` hook, the hook judges them again and can deny the call, but the server gets them without the change that the hook makes.

AR-05-21 keeps its text.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

| Threat | State |
| --- | --- |
| T-05-90 (F2) | Mitigated in code, with a scenario and unit tests |
| T-05-91 (F1) | Mitigated in code, with two scenarios and unit tests. Decision 1 leaves a rest. |
| T-05-92 (F5) | Mitigated in code, with unit tests |
| T-05-93 (F3) | Mitigated in code, with a scenario and unit tests |
