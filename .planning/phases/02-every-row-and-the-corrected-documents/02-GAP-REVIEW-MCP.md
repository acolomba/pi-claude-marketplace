# Second reader M: MCP servers that a plugin brings

This file holds only what does not fit in `M.json`. "The adapter" is pi-mcp-adapter 7.0.1. "The built-in MCP" is the MCP support inside Pi 1.11.0. Two fields of `M.json` are extra: `builtin` is the verdict for the built-in MCP, and `proxy` says what the proxy of `PHEV-14` could do for the row.

## Result

The list has 24 rows: 16 `route`, 8 `route-with-limit` (`C-10`, `N-27`, `P-23`, `P-54`, `N-23`, `P-34`, `P-45`, `P-59`), no `no-route`, and no `not-a-capability`. I recommend 19 rows to build, 4 to defer (`C-10`, `N-23`, `P-34`, `P-45`), and 1 to decline (`N-27`).

For the built-in MCP, 4 rows work today (`P-23`, `P-58`, `P-11`, `P-34`), 12 have a route, and 8 have a route with a limit.

All 12 rows that the first reader calls `GAP-COMPANION` have a route. No row needs an entry in `gaps`: each limit that is left can be closed at a price, or it is a choice of ours.

## What carries the rows

**1. One hidden tool of ours: `P-35`, `N-24`, `P-18`, `P-54`, and a part of `P-59`.** This is the most useful find. It needs no proxy, no process, and no change of a rule in `rule-packs/architecture.json`. It leaves the sign-in alone, and it works under both MCP programs (trials R, V, DD).

- Our `message_end` handler replaces each MCP call in the model's finished message by a call of our tool, with the real name and arguments inside.
- Our tool runs the real tool with `ctx.executeTool()`. So it can wait with a limit, stop the call, repeat it, or answer early and send the result later.
- `prepareLoadout` hides our tool from the model, and a `context` handler shows the model its own names in the history.
- One catch: a tool that is called in this way returns its whole result, without the size guard of the adapter (`docs/extension-api.md:148` of the adapter). So our tool must limit its own answer.
- In a running session, the terminal shows the row of the real tool. Only a session that is drawn again shows our tool, through our own `renderCall`. I read this in Pi's code (`dist/modes/interactive/interactive-mode.js:3042-3064,3112-3131`) and did not run it.

**2. Handlers that Pi offers anyway.** `context_with_system` changes the tool list of each request (`P-51`, `P-52`). `tool_result` changes a result (`N-21`, `P-46`, `P-47`, `P-50`, `P-58`). `before_agent_start` with `pi.setActiveTools()` loads tools for the same request (`P-48`, `N-22`). `tool_call` asks the user (`P-49`). `input` and the menu rename prompts (`P-40`).

**3. One request of ours to a remote server, with the adapter's token: `P-47` to `P-49`, and `P-58`.** The adapter documents the subpath `pi-mcp-adapter/oauth` for this. It has two catches.

- The subpath is TypeScript. Only a file that Pi's own loader converts can import it. Our bundle cannot, so this needs one small file outside the bundle.
- The adapter is not in our `node_modules`. The path comes from the `sourceInfo` of one of its tools (trials S and I2).

`P-36` also sends one request to a remote server. It needs no token, because any answer counts.

For `P-58`, a third point counts: an `oauth.scope` that is set but empty replaces the scope that the server names itself (`mcp-auth-flow.ts:82-88` of the adapter). So we fill it with the plugin's scopes, or write it only when it is needed.

**4. The events of the adapter.**

| Event | What it gives us | What it does not give |
| --- | --- | --- |
| `pi-mcp-adapter/status/v1` | The state of each server | No error text, and no word when a remote connection is lost (trial FF) |
| `pi-mcp-adapter:protocol:v1` | Starts a server when we want it (trial HH), and sends requests of our own namespace | It cannot send a notification, and it takes no method of MCP itself, such as `ping` or `tools/list`. A failed start gives no reason (trial II) |
| `pi-mcp-adapter:runtime-tool-call:v1` | Calls a tool from any handler | A failed call gives only a code (trial CC) |
| `pi-mcp-adapter:tool-approval-request` | We can answer the adapter's own questions | Only for tools that an entry or a setting puts under approval |

**5. `pi.getPendingNamespaces()` for the built-in MCP: `P-59`, `N-27`, and the status in `info`.** Pi gives each server that still connects, with a promise. The promise resolves when the server is ready, and it fails with the reason: `MCP connection closed`, or `it needs a sign-in (/mcp login ...)` (trial BB). Our documents say in several places that Pi has nothing like this. One catch: a server that we register with `exposure: "direct"` is not in the list.

## The proxy of PHEV-14

### Which rows need it

| Row | What the proxy would do | Is it the best way? |
| --- | --- | --- |
| `C-10` | Send one message to the server, take one out | Yes |
| `P-23` | Change one field of the first message | Yes |
| `P-45` | Answer `roots/list` itself, and send one notification | Yes |
| `P-47`, `P-48`, `P-49` | Read the marks in the `tools/list` answer | Yes for local servers. For remote ones, one request of ours is better |
| `P-36` | Answer `server/discover` when an old local server stays silent | Yes for local servers. Remote ones need no proxy |
| `P-59` | Tell our extension how a local server ended | Only for the error text in the first message |
| `P-35`, `N-24`, `P-18`, `P-54` | Count the time, answer early, repeat | No. The hidden tool does it for every server |
| `P-51`, `P-52`, `N-21`, `P-46`, `P-50` | Change the tool list or a result | No. A handler does it for every server |
| `N-23`, `N-27`, `P-34`, `P-40`, `P-58`, `P-11` | Possible in part | No |
| `N-22` | Nothing | It is not about messages |

### What it costs

- **One more process for each local server.** I measured the small proxy of trial Y2: 28 ms until the first message passes, and 48 MB of memory at rest, of which 9 MB are its own. When Pi is a compiled program, the machine also needs a `node`.
- **Or a relay inside our extension**, behind the adapter's `socket` entry (trial G). It saves the process and the way back. But it must listen before the adapter starts its servers. When it started in our `session_start` handler, it came too late in one order of the extensions. Pi asks extensions not to open sockets in the factory (Pi `docs/extensions.md:254`).
- **A way back to our extension**, for example a small file or a local socket. A socket needs an exemption from `no-network-modules`, and a new place that starts processes needs one from `child-process-chokepoint`.
- **The order of messages.** The proxy must keep it strictly: no progress message may follow the answer of its call. Its own requests need request numbers that the client never uses.

### Can a proxy in front of a remote server keep the adapter's sign-in?

**Yes, but only when it also stands in for the sign-in server.** Trial T has three steps:

1. When only the MCP address goes through the proxy, the adapter refuses, because the server names another address: `Protected resource X does not match expected Y`.
2. When the proxy also changes this name, the sign-in server refuses with `invalid_target`, because it reads the address of the proxy.
3. When the proxy also passes on the metadata, the registration, the authorization, the callback, and the token request, and puts the true address in, the sign-in works. The tool call works too, and the proxy can read and change every message.

The price of step 3:

- The proxy needs the same port for ever, because the adapter stores the token for the address in the entry.
- While Pi is off, another program on the machine can take this port. It would then get the token.
- A client that is registered in advance (`oauth.clientId`) works only when the sign-in server does not name itself in its answer (`iss`).
- It is about 150 lines of ours on the path of the user's token, so it needs a careful review.

A remote server without a sign-in has none of these costs, except the local port.

I would not build step 3 for these 24 rows. Only the limits of `P-23`, `P-45`, and `P-54` would close with it, and all three are rare cases. For `PHEV-14` itself (elicitation), the maintainer should decide it.

## A layer of ours around the built-in MCP

Pi exports its own MCP code as `createMcpExtension({ createTransport })` (Pi `dist/index.d.ts:33`). With a transport of ours, we see and send every message of every server, local and remote, and Pi's sign-in stays (trials H, X, and Z). `01-GAP-REVIEW.md` section 8 has the full price: we ship `@earendil-works/pi-mcp`, Pi warns at each start that its own `mcp` was not loaded, we must read `--no-mcp` ourselves, and it must stay off while the adapter is loaded.

In my list, only `P-40`, `P-36`, and the marks and roots of remote servers (`P-47`, `P-48`, `P-49`, `P-45`) need this layer under the built-in MCP. `C-10` needs it or the proxy. All other rows work without it.

The same layer also carries four things that are not in my list. The first reader or our documents call each of them a gap of Pi:

- `C-07` (channels): a message of a server started a turn (trial Z). The proxy can do this too, without the layer, because a channel server is always a local program and we register the command that Pi starts.
- `mcp_tool` hooks: a handler of an event called a tool of a server (trial X).
- `P-43` (elicitation): `01-GAP-REVIEW.md` section 8 shows it.
- `P-41` (skills of a server): the layer can send any request. I did not try this one.

`P-12` (`headersHelper`) needs no layer: `.planning/research/STACK.md:402` (F-27) has a route with `pi.exec` and a registration.

## Faults that a user can meet today

These five need no variable and no rare setting. I would build them first.

1. **One bad tool can stop a session (`P-52`).** The adapter checks no schema and hands the tool on. Once a search finds it, every later request holds it. By Claude Code's error page, the API then refuses each request, and the message names only the position of the tool. So the user cannot go on and does not see which plugin did it.
2. **A sign-in that never gets better (`P-58`).** The server wants one more scope. `/mcp-auth` says that it worked, but the next call fails in the same way.
3. **A failed server is silent (`P-59`).** From the second session on, the adapter does not start it again, and nobody is told. Claude sees a plugin without tools.
4. **A wrong hint after a lost connection (`P-54`).** The user sees a failed tool call. Claude reads `Failed to call tool: fetch failed` and a list of the parameters. So it can take this for a wrong argument and send a call again that already ran. After a cut answer, the user first waits the whole 5 minutes.
5. **Lost parameters (`P-51`).** With an Anthropic model, a tool with `anyOf` at its top arrives without any parameter. Claude has to guess them, so a call can fail at the server.

## Claims in our documents and comments that are wrong

Two of these claims are the reasons for decisions that the maintainer reviewed on 2026-11-06 (D-MB-17 and D-MB-20). So the maintainer should see both again.

| Place | What it says | What is true |
| --- | --- | --- |
| `.planning/PROJECT.md:2836` (D-MB-20), `docs/mcp-compatibility.md:695`, `:704`, `:786`, `extensions/pi-claude-marketplace/platform/mcp-builtin-status.ts:9-22`, `.planning/research/STACK.md:160`, `:276` | Pi gives an extension no connection state, and it does not tell a failed server from one that still connects | `pi.getPendingNamespaces()` tells all of it, with the reason (Pi `docs/extensions.md:1957-1959`, trial BB) |
| `.planning/PROJECT.md:2833` (D-MB-17), `docs/mcp-compatibility.md:741`, `:780` | Nothing closes the gap that a declared `timeout` starts again on progress | The hidden tool closes it under both programs (trial R) |
| `docs/mcp-compatibility.md:93`, `:102`, `:746` | The mark `anthropic/alwaysLoad` on a tool is a capability gap of Pi | We can read the mark and load the tool (trials S and E2) |
| `docs/mcp-compatibility.md:740` | Pi turns `tool_search` on only from the user's settings | An extension can turn it on with `pi.setActiveTools()` (trial P) |
| `docs/mcp-compatibility.md:762` | An empty value for an unset `${NAME}` is a capability gap of Pi | We can write the entry so that the text stays (trial U) |
| `docs/mcp-compatibility.md:789` (D-RG14-04) | Under the built-in MCP, an event handler has no way to call an MCP tool | True for Pi as it is. The layer of ours can do it, at its price (trial X) |
| `.planning/REQUIREMENTS.md:173` (`PKND-04`) | Under the built-in MCP, the ledger names the Pi gap for channels | It is not a gap by D-CPL1-09: the proxy and the layer can both carry channels (trial Z ran the layer) |
| `docs/mcp-compatibility.md:100` | `directTools` takes `true` or `"search"` | It also takes `false` and a list of names (`docs/servers.md:55` of the adapter) |
| `docs/mcp-compatibility.md:163` | Claude Code announces `elicitation: {}` | Since 2.1.287, it announces `form` and `url` to a configured server. This is why `P-23` exists |
| `.planning/research/STACK.md:253` | An extension in another folder cannot import a subpath of the adapter | It can, when it takes the path from `sourceInfo` and Pi's loader converts the file (trials S and I2) |

These sentences are true, but they leave something out:

- `docs/mcp-compatibility.md:143` and `:737` say when the adapter starts a local server. They do not say that a server which failed once is not started again in later sessions (`docs/configuration.md:160` of the adapter, trial II).
- `docs/mcp-compatibility.md:704` calls `not connected` a normal state under the adapter. It is also the state of such a failed server.

In `.planning/research/FEATURES-CONTAINER.md`, besides the 12 gap rows:

- `:401` (`P-18`) "Not closable from outside" is wrong.
- `:424` (`P-36`) `auto` cannot be the value for every server (trials Y and Y3).
- `:422` (`P-34`) a local server does connect again in the background today.
- `:428` (`P-40`), `:429` (`P-41`), `:431` (`P-43`), `:395` (`P-12`), and `:104` (`C-07`) name a gap of Pi for the built-in MCP that is none. The section on the layer says why.
- `:440` (`P-52`) the built-in MCP checks only the names of the parameters. A wrong `type` passes.
- `:345` (`N-22`) we do not always write `"search"`, and a user's change of this field is lost at the next update.

I checked these and they are right: `docs/mcp-compatibility.md:145`, `:162`, `:166`, `:337`, `:355`, and `:738`. I did not examine `:775` to `:785`, except `:780`.

## Not settled

- **No real API and no real remote server.** All trials used servers of mine on this machine. So I did not see the refusals of the Anthropic API (`P-52`) and of OpenAI (`P-51`). They rest on Claude Code's error page and on a comment in Pi's code (`dist/api/anthropic-messages.js:1445` of `@earendil-works/pi-ai`).
- **The hidden tool in a child session.** A foreground child of pi-subagents loads only `child-hooks.ts`, so our tool would have to be registered there too. I also did not try our own hooks on the inner call.
- **`P-35` and `P-54` have no requirement**, and neither has `N-24`. One tool carries them together with `P-18` (`PMCP-05`), so they belong in one plan. The other rows to build without a requirement are `P-51`, `P-52`, `P-58`, `N-21`, `N-22`, `P-11`, `P-36`, `P-40`, `P-46`, `P-50`, and `P-59`.
- **The checker for `P-52`.** Our extension runs on Pi's copy of `typebox` (1.3.27), which does not hold the rules of draft 2020-12. Version 1.4.8 holds them (trial EE). Our build leaves `typebox` out of the bundle, so this part has to go in on purpose, or we write a small check of our own.
- **`P-52` in newer versions.** Since 2.1.300, Claude Code also sends a refused request once more, without the parameters of the refused tool. I did not design that part.
- **Groups at the start (`N-27`)** under the built-in MCP: read, not run.
- **`P-45` has no section in Claude Code's documentation.** The source is the changelog of 2.1.203.
- **The marks of remote servers under the built-in MCP without the layer.** I found no way to get Pi's token for a request of ours.

## Interfaces that I looked at and do not recommend

- **`pi-mcp-adapter/host-managed`**: a second MCP client beside the user's adapter, without a sign-in, prompts, elicitation, and a new connection after a loss (`docs/extension-api.md:190-235` of the adapter).
- **Registration at run time** (`docs/extension-api.md:67-121` of the adapter): it holds only for the session and gives no direct tools. The files that we write today are better.
- **Node's diagnostics channels**: our code can watch the messages of a local server and the answers of a remote one without a proxy (trials C, I, and K). But they only watch, and Node calls these channels experimental.
- **A list of names in `directTools`**: the tools that are not in the list then get other names, with three underscores (trial Q).
- **`settings.deferWithMissingMetadata`**: it changes all servers of the user, and the first MCP call then starts them all.
- **A blocked `tool_call` with a changed result** (trial F): it works, but it holds up the next calls of the same message. The hidden tool does not.

## Trials

All trials ran with the real packages: Pi 1.11.0, the adapter 7.0.1, and Node 24.24.0. A small server of mine stood in for the model. Each trial had only the network of this machine, an empty environment, and a home folder of its own, so nothing left the machine. The scripts are in `/tmp/claude-0/s/516178347256/scratchpad/ph2/M/trial/`, and `run.sh <script>` starts one.

| Trial | Script | Rows | Result |
| --- | --- | --- | --- |
| A | `a-schemas.mjs` | `P-51`, `P-52` | For Anthropic, a tool with `anyOf` at its top arrives with no parameters, and a bad parameter name goes out as it is. For OpenAI, both go out unchanged. With our handler, both providers get a flat schema and one sentence, and the bad tool is left out |
| C | `c-lost-call.mjs` | `P-54`, `P-58` | The two MCP clients alone. The adapter's client waits the whole time limit after a cut answer. Pi's client reports it at once |
| D | `d-adapter-smoke.mjs` | `P-54` | The same in a real session: `fetch failed` at once after a broken connection, and `Request timed out` only at the end of the limit after a cut answer |
| E, E2 | `e-repeat.mjs`, `e2-repeat-search.mjs` | `P-54`, `P-48`, `N-22` | A marked tool ran once more and gave its result. `pi.setActiveTools()` loaded a tool for the same request |
| F | `f-background.mjs` | `P-35` | A first way to the background, with our `tool_call` handler. Trial R is better |
| G | `g-socket-relay.mjs` | `C-10`, `P-23`, `P-45`, `P-47` to `P-49`, `P-18`, `P-35` | A relay in front of a strict local server did all of it |
| H | `h-builtin-layer.mjs` | the same for the built-in MCP | The layer read the marks, repeated a call, kept a hard limit, and moved a call to the background |
| I | `i-scope.mjs` | `P-58` | Today: the circle of refusals |
| I2 | `i2-scope-live.mjs` | `P-58` | The way out in one session, without `/reload` |
| K | `k-observe-stdio.mjs` | - | Node's diagnostics channel shows the messages of a local server |
| L | `l-schemas-mcp.mjs` | `P-51`, `P-52` | Both MCP programs with real servers. The adapter loads bad tools too. The built-in MCP leaves out a bad name and lets a wrong type pass |
| M | `m-results.mjs` | `N-21`, `P-46`, `P-47`, `P-50` | Of 117,389 characters, the model got 51,121 (adapter) or 20,662 (built-in). Our handler put all of them back, and it saved the picture |
| N | `n-prompts.mjs` | `P-40` | Both names of Claude Code ran the prompt |
| O | `o-reconnect.mjs` | `P-34` | With `lazy-keep-alive`, a remote server was back 26 seconds after the outage. With the entry of today, only at the next use |
| P | `p-toolsearch.mjs` | `N-22` | Our handler turned `tool_search` on beside the adapter |
| Q | `q-order.mjs`, `q-order-first.mjs` | `P-48`, `N-22` | The loaded tool stayed loaded in every order of the extensions |
| R | `r-wrap.mjs` | `P-35`, `N-24`, `P-18`, `P-54` | The hidden tool, under both MCP programs. Calls of one message ran side by side, and `tool_call` handlers saw the real name |
| S | `s-meta.mjs` | `P-47` to `P-49` | The marks of a remote server with a sign-in, read with the adapter's token |
| T | `t-oauth-relay.mjs` | `P-23`, the proxy | A proxy in front of a remote server with a strict sign-in, see above |
| U | `u-header.mjs` | `P-11` | The text `${API_KEY}` reached the server |
| V | `v-wrap-proxy.mjs` | `P-35` | The hidden tool also runs a call that the model makes through the adapter's `mcp` tool |
| W | `w-failed.mjs` | `P-59` | What the user and the model read today, under both MCP programs |
| X | `x-builtin-own-requests.mjs` | `P-40`, `mcp_tool` hooks | The layer sent requests of its own |
| Y | `y-auto.mjs` | `N-23`, `P-36` | `auto` with old local servers: about half a second when they answer or end, and the whole time limit when they stay silent |
| Y2 | `y2-auto-proxy.mjs` | `P-36` | With a proxy, the silent server connected after 851 ms instead of 7,419 ms |
| Y3 | `y3-auto-http.mjs` | `P-36` | `auto` with a silent remote server: no connection at all |
| Y4 | `y4-auto-oauth.mjs` | `P-36` | `auto` with a sign-in works |
| Z | `z-channel-builtin.mjs` | `C-10`, `C-07` | A channel under the built-in MCP: its message started a turn, and its answer allowed or blocked a call |
| AA | `p36-tasks.mjs` | `P-36` | A real task: the call returned at once, and the result started a turn |
| BB | `bb-pending.mjs` | `P-59`, `N-27` | `pi.getPendingNamespaces()` gave the reason of each failed server |
| CC | `cc-reason.mjs` | `P-59` | The adapter's event for a tool call gives only a code for a failed server |
| DD | `dd-search-reason.mjs` | `P-59` | The hidden tool added the error of the failed server to a search that found nothing |
| EE | `ee-metaschema.mjs` | `P-52` | `typebox/schema` 1.4.8 found four broken schemas and accepted three good ones |
| FF | `ff-own-reconnect.mjs` | `P-34` | The status event did not report the lost connection |
| GG | `gg-next-use.mjs` | `P-34` | A call during the outage failed, and the first call after it worked at once |
| HH | `hh-groups.mjs` | `N-27` | Four servers started two by two, and the first prompt waited for them |
| II | `ii-second-session.mjs` | `P-59` | The failed server was not started in the next session. A `connect()` of ours started it again |
| JJ | `jj-what-model-sees.mjs` | `P-59` | The first request names the failed server as if it worked |
| KK | `kk-heartbeat.mjs` | `P-34` | A small request each second noticed the loss, and `/mcp-adapter reconnect` connected again |

I removed the four temporary files that trial M left in `/tmp`. No program of mine is still running.
