# Review fixes, part A: hooks through a server's own proxy, a blocked project server, and the off state

The three findings CR-01, WR-01, and WR-02 of `05-REVIEW.md` are fixed. One gap of CR-01 stays open: the gateway tool `mcp` under pi-mcp-adapter's setting `freezeDirectTools`. See the first questionable decision.

| Finding | Commit | Result |
| --- | --- | --- |
| CR-01 | `383a286d` | fixed as "Hook gap" of the review designs it |
| WR-01 | `0128f2e9` | fixed |
| WR-02 | `44052f55` | fixed with the entry that the review proposes |

## What changed

### CR-01: the hooks judge a call through a server's own proxy tool

- `bridges/hooks/dispatch.ts` gives a view for a call of the own proxy of a server in memory: Claude Code's name of the tool that the call asks for, and `input.args` as the tool's input, the same object. So a hook's `updatedInput` reaches the server.
- `domain/components/hooks/proxied-tool-names.ts` (new) reads back every spelling of a tool that pi-mcp-adapter 7.0.1 accepts, so another spelling does not pass a deny matcher.
- `bridges/hooks/proxied-call.ts` (new) and `bridges/hooks/runtime.ts` keep the outer call. Its nested call of the same tool runs no hook again. A nested call of another tool runs its hooks.
- `PostToolUse` and `PostToolUseFailure` run on the proxy's result. When the proxy ends with an error code before the tool ran, neither runs.

### WR-01: a blocked server of the project keeps the user's server off

- `orchestrators/mcp/runtime-servers.ts`: a server of the project whose options block it holds its namespace in Pi, in each spelling. The user's server with that name does not register.
- The same plugin in both scopes gives no notice, only a debug line. A server of another plugin gives the notice about a taken name, with the holder `installation`.

### WR-02: `/mcp-adapter disable` and `enable` both work

- `bridges/mcp/adapter-doc.ts`, `withoutMemoryServers`: when the user turned the server off, `{ "disabled": true }` without a marker takes the place of the entry. It is what `/mcp-adapter disable` writes for a server in memory. The other fields still go into `serverChoices`.
- A stored `disabled: true` from before an uninstall or a disable moves into the file in the same way. `bridges/mcp/stage.ts` writes the file for this change alone.
- `orchestrators/mcp/runtime-servers.ts`: such an entry counts as no entry for the grants of agents, so an agent file does not change when the user turns the server off or on.
- `/mcp-adapter enable` always writes into the project's file. When the user's own file turns the server off, that entry keeps the name after the command. The load now names that file. Before, nothing said why the server did not start.

What the review asked to check:

| Case | Result |
| --- | --- |
| Uninstall | The off entry has no marker, so it stays in the file, as the entry of `/mcp-adapter disable` does today. |
| Reinstall, or uninstall and install | The server stays off. `enable` and `/reload` start it (scenario). |
| Way back into the file | The stage takes the off entry into the marker as an override, and the new entry has `disabled: true`. This is the rule for each override of the user, and its cases exist. |
| Notice about a taken name | Silent while the server is off. It names `user-file` when only the project's file turns the server on (scenario). |
| Grants of agents | The off entry counts as no entry (unit case). |

## Evidence

- CR-01, without the fix: a denying hook did not run, and the server answered `echo:1` to `echo:6`; a changing hook changed nothing; in a real background child the hook table was empty. With it: `features/hook/{mcp-tool-names,mcp-tool-hooks,tool-failure,tool-use}.feature` 116 of 116 under `adapter` and 17 of 17 under `builtin`, `features/plugin/subagent-child.feature` 38 of 38.
- WR-01, without the fix: `mcp returned: echo:ping` from the user's server. With it: `no tool mcp__plugin_demo_tagged__echo`, and no server started.
- WR-02, without the fix: 4 of the 5 selected scenarios fail. The adapter's own command says that the server is already enabled, and a load says nothing about the user's off entry. With it, all pass. The scenarios run the adapter's real commands.
- `features/mcp-server/{secrets,agent-grants,lifecycle}.feature` after the last fix: 125 of 125 under `adapter`.
- Direct coverage of every touched pair is 100%. `npm run check:commit` passed in the hook of each commit. The whole behavioral suite did not run.

## Deviations

- CR-01 touched harness files that the review does not name: `features/lib/mcp-implementation.ts`, `features/lib/real-subagent-child.ts`, `features/step_definitions/mcp-server/listing.steps.ts`, `features/step_definitions/plugin/subagent-hooks.steps.ts`.
- WR-02 changed one step of an existing scenario, "Saving a secret keeps the user's choices for its server and names the fields that no longer apply". It compared the file with the off state in `serverChoices`, which was the fault.
- `docs/output-catalog.md` did not change: no notice text and no state is new.

## Questionable decisions

1. **The gateway `mcp` under `freezeDirectTools: true` still runs a call past the hooks.** With this setting of pi-mcp-adapter, a server in memory gets no own proxy, and a call through `mcp` runs inside the proxy. A real run showed that a denying hook did not run. D-CF5-12 records the same gap for servers with an entry. The design covers only the server's own proxy, and a gateway call can name a tool without its server. Alternative: judge a gateway call that names a server in memory by its `server` or by the prefix of the tool. Cost to change: one more case in `proxiedToolOf` and its unit cases.
2. **After a call through the proxy, `tool_response` holds `content` only.** The adapter gives the proxy's result no `structuredContent`. No alternative is known.
3. **A matcher is tried against the `-` and `_` spellings of a tool, up to 6 separators.** So a hook can run for a sibling tool. A guard that runs too often is the smaller harm. Alternative: ask the adapter's tool list, which a hook cannot read. Cost: small.
4. **A blocked server of the project holds its namespace, not only its exact key.** Pi cannot tell two such servers apart. When the project's record or file cannot be read, the user's server still registers, as before. Alternative: hold all user servers back then, which would stop servers because of a broken project file.
5. **The off entry stays after an uninstall.** It has no marker, and `/mcp-adapter disable` writes the same bytes, so its author cannot be told. An install after that finds the server off, as D-08-02 wants. Alternative: move it into `serverChoices` at the uninstall. Cost: the unstage must know the keys of the servers in memory.
6. **For a user-scope server that the user turned off by hand in the user's file, `enable` alone does not start the server.** The command writes `{ "disabled": false }` into the project's file, and pi-mcp-adapter registers no server whose name has any entry. The load names the user's file. After the user removes that entry, the next load names the project's file. Alternative: this extension removes both entries by itself, but then a choice for one project turns the server on in every project. Cost: small, in `runtime-servers.ts` and the option sync.
7. **An off state stays in `serverChoices` while the user has another entry under the key**, because one key holds one entry. That entry stops the server and has its own notice.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. CR-01 closes a path past a denying hook. The gateway path of decision 1 stays open and needs its sentence in the documents.

## Sentences to change afterwards

### `docs/hooks-compatibility.md`

The hook gap text stands in the paragraph that starts "A call made through pi-mcp-adapter's `mcp` proxy tool (`mcp({ tool })`)" (line 723).

- Replace "The same rule applies to a namespace proxy tool `mcp__<server>`, and to the name `mcp___mcpns__h_...` that the adapter makes from a server name of more than 59 characters." with: "The same rule applies to a namespace proxy tool `mcp__<server>`, and to the name `mcp___mcpns__h_...` that the adapter makes from a server name of more than 59 characters, when the server has an entry in `mcp-adapter.json`. For a plugin server that runs without an entry, the hooks judge the call of its own proxy tool instead: each matching hook runs once, on that call, under Claude Code's name of the tool that the call asks for, with the call's `args` as `tool_input`, and a nested call of that tool runs no hook again (D-PO5-04, `features/hook/mcp-tool-names.feature`). So a denying hook also holds in a background agent that reaches the server only through this tool (`features/plugin/subagent-child.feature`). The `tool_response` of such a call holds `content` only. When pi-mcp-adapter refuses the call before the tool runs, no `PostToolUse` or `PostToolUseFailure` hook runs."
- Replace "A call that the adapter runs inside the proxy with no nested Pi call does not reach hooks (Pi gap)." with: "A call that the adapter runs inside its `mcp` tool, or inside the proxy tool of a server with an entry, with no nested Pi call does not reach hooks (Pi gap). For a plugin server that runs without an entry, this happens when `settings.freezeDirectTools` of pi-mcp-adapter is `true`: then a call of `mcp` runs no hook, not even one that denies the tool."
- Line 687, the row "MCP literal": after "also when the call goes through pi-mcp-adapter's `mcp` proxy (D-CF5-12)", add "or through the own proxy tool of a server without an entry (D-PO5-04)".

### `docs/mcp-compatibility.md`

- "User overrides" (line 399), after "pi-mcp-adapter ignores this member.": add "A server that runs without an entry keeps your choices there too, except the off state. When you turned the server off, `{ "disabled": true }` stands under its key in the file, where `/mcp-adapter enable` finds it (D-PO5-03)."
- Line 401: replace "For a project-scope plugin, the choice lands in the plugin's entry, and the store above keeps it." with: "For a project-scope plugin, the choice lands in the plugin's entry, and the store above keeps it. For a server that runs without an entry, the choice is an entry of its own, and it stays in the file after an uninstall."
- Line 649, after "Your own choices for the server stay, and a notice names each of your fields that no longer applies.": add "A server that you turned off stays off, and `/mcp-adapter enable` and `/reload` start it. If you turned it off by hand in the user-scope `mcp-adapter.json`, remove that entry instead: the command writes only into the project file, and any entry with the name keeps such a server from starting."
- The same paragraph, after "when something else has the name of such a server": add "While a server of a project waits for an option, a server of the user scope with the same name does not start in that project."

### `.planning/PROJECT.md`

- D-CF5-12: replace "Residual (Pi gap): a call the adapter runs without a nested Pi call never reaches hooks." with "Residual (Pi gap): a call the adapter runs without a nested Pi call never reaches hooks, except a call through the own proxy tool of a server in memory (D-PO5-04)."
- D-P5-06, D-P5-07: add "The own proxy of a server in memory is judged without this answer, because only pi-mcp-adapter registers such a server."
- D-PO5-03: after "The fields that the user added stay in `_piClaudeMarketplace.serverChoices` (D-08-02) and go into the registration.", add "`disabled: true` is the exception: it stays in the file as an entry without a marker, because `/mcp-adapter enable` does not see the store." After "when both scopes have the key, the project's record decides", add ", also while its options block its server".
- D-PO5-04: after "A hook sees Claude Code's name of the tool", add "also on a call of the server's own proxy tool, which the hooks judge as a call of the tool that it asks for. A nested call of that tool runs no hook again. Limit: a call through `mcp` under pi-mcp-adapter's `freezeDirectTools` runs no hook." Add to "Measured": `features/hook/mcp-tool-names.feature`, `features/plugin/subagent-child.feature`.

### `.planning/codebase/ARCHITECTURE.md`

- "Hooks bridge, built-in tool names": add "`proxied-call.ts` with `domain/components/hooks/proxied-tool-names.ts` judges a call of the own proxy tool of a server in memory as a call of the tool that its input names, and `HooksRuntime` keeps that call so its nested call runs no hook again (D-PO5-04)."
- "MCP session steps", at `runtime-servers.ts`: add "A server of the project whose options block it keeps the user's servers with its namespace from registering."
- The list of modules for a server without an entry, at `mcp/adapter-doc.ts` or `mcp/memory-route.ts`: add "`withoutMemoryServers` leaves `{ "disabled": true }` without a marker for a server that the user turned off, and `isOffSwitch` tells such an entry (D-PO5-03)."

### Plan texts

- `05-11-SUMMARY.md` says that a call through a server's own proxy tool from an agent runs no hook and asks for a review. This is no longer true. The file is a record, so it needs no edit.
