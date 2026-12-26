---
spike: 030
idea: plugin-options
name: adapter-runtime-registration
type: standard
validates: "Given an MCP server whose definition holds a secret, when a Pi extension registers it in memory with pi-mcp-adapter 7.0.1 through the event pi-mcp-adapter:runtime-register:v1, then the server connects, the model can call its tool, and the secret is in no file and not in Pi's environment"
verdict: PARTIAL
related: [028, 029]
tags: [plugin-options, secrets, mcp, pi-mcp-adapter, pi-subagents, hooks, agents, pi]
---

# Spike 030: Can a server with a secret live only in the adapter's memory?

## What This Validates

Decision D-PO-02 says how a plugin's MCP server gets a secret under
pi-mcp-adapter ("the adapter"). Our extension registers the server in memory,
through the adapter's event `pi-mcp-adapter:runtime-register:v1` ("the
event"). The secret is then in neither `mcp-adapter.json` nor Pi's process
environment. Phase 5 of the milestone plugin-options (OPTSEC-01 to OPTSEC-04)
can build on that only if a spike proves the event.

The claim under test has four parts. A server that names a secret can be
registered in memory. It connects. The model can call it. The secret is in no
file and not in Pi's environment. The spike asks eight questions about this
claim, and each answer comes from runs of real Pi 1.11.0 with pi-mcp-adapter
7.0.1 and pi-subagents 0.91.0.

These words have one meaning below:

- A configured server has an entry in `mcp-adapter.json`. An in-memory server
  was registered through the event.
- The proxy tool is the adapter's tool `mcp`. The model reaches every server
  through it. A server's own proxy tool, `mcp__<server>`, reaches one server.
- The cache is the adapter's file `mcp-cache.json`. It keeps the tool list of
  each server between sessions.
- A wake call is a call that our extension makes for a tool that does not exist,
  through the adapter's event `pi-mcp-adapter:runtime-tool-call:v1`. It makes
  the adapter start. A wake call of a server names that server, and starts the
  server too.

## Research

These lines are in pi-mcp-adapter 7.0.1, the copy that
`node scripts/install-test-peers.mjs` installs. A path with no package name
below is in that package.

| Lines | What they do |
| --- | --- |
| `index.ts:1290-1303` | The listener of the event. The request is `{version: 1, name, definition, result?}`. The adapter sets `result` before `emit` returns: `{ok: true, registration: {dispose()}}` or `{ok: false, error}`. |
| `index.ts:1190-1237` | The registration. It refuses a name that exists (1198), sets `directTools: false` (1204), and gives `dispose()` (1222-1235). |
| `index.ts:1304-1317`, `1238-1263` | The event `runtime-snapshot:v1`. It answers any extension with a full copy of a definition (1259). |
| `index.ts:1318-1349` | The event `runtime-tool-call:v1`. It starts the adapter's runtime when it does not run yet (1332). |
| `index.ts:1522-1531` | When a session's runtime starts, a configured server wins over an in-memory server of the same name. |
| `index.ts:1099-1124`, `1757-1787` | With a full cache, the adapter does not start until something uses MCP. Until then it builds its tools from the files only. |
| `utils.ts:146-154`, `233-265`, `280-317` | What it expands in a definition. |
| `server-manager.ts:1207-1242`, `1690-1708`, `2253-2272` | Where it expands the definition, which is at each connect. |
| `server-manager.ts:1219`, `1456-1479`, `utils.ts:295` | Error texts that hold a part of the definition. |
| `metadata-cache.ts:143-178` | The hash in the cache: SHA-256 over the definition, with no salt. |

There are three ways to give the adapter a server without a secret in a file.
The spike answers the eight questions for the first one and tries the other
two in short runs (see [Two other routes](#two-other-routes)).

| Route | Where the definition is |
| --- | --- |
| The adapter's event (D-PO-02) | only in the adapter's memory |
| Pi's own `pi.registerMcpServer()`, which the adapter reads | in the memory of Pi and of the adapter |
| An entry in `mcp-adapter.json` whose `env` or `headers` value is `!<command>` | in the file, with a command in place of the secret |

## How to Run

```bash
node scripts/install-test-peers.mjs
cd .planning/spikes/030-adapter-runtime-registration
node q1-connect.ts                  # every part of question 1
node q2-leaks.ts healthy failing    # only these parts
```

| File | Role |
| --- | --- |
| `probe-extension.ts` | The extension under test. It registers what `plan.json` of the run says, at the moment that the plan names. `/spike ...` registers, disposes, calls, and lists. |
| `observer-extension.ts` | Another extension. It reads the snapshot event and logs the tool events that a hook gets. |
| `redact-extension.ts` | An extension that takes the secret out of each tool result. |
| `model-extension.ts` | A scripted model. It logs the tools and messages of each model call. |
| `stub-mcp.mjs` | An MCP server with one tool, `echo`, on stdio and on loopback HTTP, with a small OAuth sign-in. It logs what it received. |
| `pi.ts`, `servers.ts`, `children.ts` | Helpers: they start Pi in a throwaway home, search its files, and start a pi-subagents child. |
| `q1-connect.ts` | Parts `connectFour`, `directTools`, `toolNames` |
| `q2-leaks.ts` | Parts `control`, `healthy`, `traced`, `failing`, `redacted`, `talkative`, `panel` |
| `q3-expansion.ts` | One part |
| `q4-lifecycle.ts` | Parts `sessions`, `endAndReplace`, `takenNames`, `disabledByUser`, `order` |
| `q5-modes.ts` | One part |
| `q6-names.ts` | Parts `names`, `children`, `childWithoutCache`, `userServer` |
| `q7-settings.ts` | Parts `approval`, `fields`, `lifecycle`, `oauth`, `surfaces` |
| `other-routes.ts`, `print-secret.mjs` | Parts `piApi`, `commandValue`: the two other routes |

Each run makes a new folder under `$SPIKE_ROOT` (by default `spike030` in the
temp folder). `box/` in it holds the throwaway home, agent folder, project, and
temp folder of Pi, and the leak search covers all of `box/`. `evidence/` holds
the logs of the probe, the observer, the stub server, and the model. Pi's
environment is built from nothing, the network is loopback only, and the
secret is the dummy `SECRET-DUMMY-030`. Each run has a time limit.

`q2-leaks.ts traced` needs `strace`. The terminal parts need `python3`, as the
cucumber harness does.

## What to Expect

Each part prints its findings, one on a line, and ends with exit code 0. A
part does not check its findings against this document, so compare them. All
parts together take about 12 minutes. The longest are `q6-names.ts children`
and `q7-settings.ts surfaces` (100 seconds each) and `q7-settings.ts lifecycle`
(150 seconds, because it waits for timers of the adapter).

## Investigation Trail

1. The first run registered four servers at `session_start`, and the model
   called all four. The adapter then told the model to call
   `mcp__s__echo` directly, and that call failed. So part `toolNames` tries
   each name that the model reads.
2. In a second session the same registration answered `ok`, but the model was
   not told that the server exists. With a full cache the adapter does not
   start until something uses MCP. A wake call at `session_start` cured it. It
   did nothing when the adapter loads after our extension, because the adapter
   has no session yet. At `resources_discover` it works in both orders.
3. `mcp({ search })` still found no tool of an in-memory server, even with its
   tools in the cache. A wake call of the server connects it, and then the model
   finds its tools.
4. The file search found nothing for healthy servers. Part `control` puts a
   secret in `mcp-adapter.json` to prove that the search works, and part
   `traced` records each write call with `strace`, so a file that lives only
   for a moment shows too.
5. Then servers that fail were tried. The adapter puts their error texts in
   the tool result, and Pi saves tool results in the session file. There the
   secret was on disk. The same failure of a configured server, with the
   secret in a process variable as today, gave the same leak.
6. Our extension knows the secret, so it can take the secret out of a tool
   result before Pi saves it. Part `redacted` proves that, also for a server
   that a wake call starts.
7. An early version of the `npx` run blamed npm's debug log for every `npx`
   server. A second package, one that npm's cache holds, showed that the
   adapter starts such a package without `npx`.
8. The agent grant that the project writes today, `mcp:<server>`, was refused
   for an in-memory server. A grant of the server's own proxy tool worked in
   some runs only. A first version of part `childWithoutCache` said that a wake
   call of the server in the child is enough. That was wrong: the main session
   had made the same call and had filled the cache. The part now sets the two
   calls apart. The child's own call helps when our handler waits for it.
9. One early OAuth run wrote a dummy entry into the key store of the test
   machine. The entry was removed. Every run now sets
   `PI_MCP_ADAPTER_TEST_AUTH_STORE=memory`.
10. One pass of part `surfaces` had `mcp__s` in a first turn and the next pass
    did not, with a wake call that our handler does not wait for. Six runs of
    each case settled it: a handler must wait.

## Results

**Verdict: PARTIAL.** The event does what D-PO-02 needs. A server with a secret
in `env`, `args`, `headers`, or `url` registers, connects, and answers the
model through the proxy tool. A healthy server leaves the secret in no file, and
no in-memory server put it in Pi's environment. Three things keep "in no file"
from being true in full:

- When a server fails to start or refuses the connection, its error text can
  hold the secret. The adapter gives the text to the model, and Pi saves it in
  the session file. Our extension can prevent this (part `redacted`).
- When a server sends its own secret as an MCP log message, the adapter writes
  it to `<agentDir>/mcp.log`. Our extension cannot prevent this.
- When a server has the secret in `args` and starts through `npx` from a package
  that npm cannot cache, npm writes the arguments to its debug log.

The event also changes more than where the secret is. The tool gets another
name in Pi, the agent grant that the project writes today is refused, and the
model is told less about the server. OPTSEC-04 needs a design for each of
these. [Two other routes](#two-other-routes) shows a route without these changes
for secrets in `env` and `headers`.

### 1. Does an in-memory server connect, and what does the model see?

Yes, for all four places of the secret. Part `connectFour`:

```text
register s-env: ok            (secret in env, stdio)
register s-args: ok           (secret in args, stdio)
register h-headers: ok        (secret in headers, HTTP)
register h-url: ok            (secret in url, HTTP)
the model reads from mcp: MCP: 0/4 servers, 0 tools
  o s-env (not listening; disconnected) ...
the model reads from mcp: s-env says hello
...
s-env received the secret: true     (and so did the other three)
```

- The server connects at its first call, not before.
- The model has the proxy tool `mcp`, whose description names the servers.
  After the first call it also has `mcp__s_env`, the server's own proxy tool
  (`-` becomes `_`).
- `mcp({ search: "echo" })` lists the tool of a server `s` as `s_echo`. With
  `toolPrefix: "none"` it is `echo`, and with `"mcp"` it is `mcp__s_echo`. Each
  listed name works in `mcp({ tool })`, and `mcp({ server, tool: "echo" })`
  always works.
- In Pi the tool is `mcp__s__echo`, with the exposure `deferred`. The model does
  not have it, unless Pi's `tool_search` is on and loads it. But
  `mcp({ tool: "mcp__s__echo" })` answers `"mcp__s__echo" is a native Pi tool.
  Call mcp__s__echo directly`, and that call answers `Tool mcp__s__echo not
  found`. The advice leads nowhere.
- No setting of the definition or of the adapter gives an in-memory server a
  direct tool. Part `directTools` registers 20 definitions, each `toolPrefix`
  with each `directTools`, under four sets of adapter settings. Every tool stays
  `deferred`, because the code sets `directTools: false` (`index.ts:1204`). Only
  a variable in Pi's environment, `MCP_DIRECT_TOOLS=x00,x43/echo`, made direct
  tools: `x00_echo` and `mcp__x43_echo`.

### 2. Where is the secret after the run?

Healthy servers, parts `healthy`, `traced`, and `panel`:

| Place | Holds the secret |
| --- | --- |
| Each file under the home, agent, project, and temp folder (about 550 files: the adapter's config, cache, and trace, and Pi's session files, among others) | no |
| Each write call of Pi and its children (about 1,000 writes, to 548 files, in a run with a `/reload`) | only the connection to the HTTP server that needs it, and the stub's own log |
| `/proc/<pi>/environ`, `process.env` of Pi | no |
| The environment of a bash tool call, and Pi's environment as that call reads it | no |
| The environment of another MCP server, configured or in memory | no |
| What the model reads, `/mcp-adapter status`, `/mcp-adapter tools`, the panel | no |
| The adapter's cache | no, but its `configHash` is an unsalted SHA-256 that covers the secret |
| `runtime-snapshot:v1`, read by another extension | yes, the whole definition |
| The environment of the server itself, in `/proc/<server>/environ` | yes, for each process of the same user |
| The command line of a server with the secret in `args` | yes, for each user of the machine |

- The hash (`metadata-cache.ts:143-178`) lets a reader of the cache test a
  guess: of three guesses, only the right one matched. A random name in the
  definition's `excludeTools` changes the hash and nothing else, and then no
  guess matched. With process variables, as today, the hash covers the secret
  too, except for one in `args` (lines 151-157).
- In the panel, the user can make an in-memory server's tools direct and save.
  The tool becomes direct for this session. The adapter writes no file
  (`config.ts:2300-2302` leaves out a server that no file holds).
- After an OAuth sign-in, the adapter's credential store keeps the server's URL
  (`mcp-auth.ts:126`, `1084-1087`), so a secret in the URL is there too. The
  store is the system's key store, or an encrypted file. This is from the
  source, because the runs use a store in memory.

Servers that fail, part `failing`. The text goes to the model, to `mcp({})`,
and to `/mcp-adapter status`. When it holds the secret, the session file holds
it too:

| Failure | Text after `Server "x" not available (last failed 0s ago:` | Secret |
| --- | --- | --- |
| No such command | `spawn /no/such/command ENOENT` | no |
| The server exits without a word | `Connection closed` | no |
| The server exits and prints its arguments | `Connection closed (cannot start with --die --token SECRET-DUMMY-030)` | **yes** |
| `cwd` with the secret does not exist | `... configured cwd does not exist: "/no/such/SECRET-DUMMY-030"` | **yes** |
| The URL is not valid | `Invalid MCP server URL after environment interpolation: http://[bad/200/x?key=SECRET-DUMMY-030` | **yes** |
| Nothing listens, secret in the URL's query | `Nothing is listening at http://127.0.0.1:45029/200/x.` | no |
| Nothing listens, secret in the URL's path | `Nothing is listening at http://127.0.0.1:45029/200/SECRET-DUMMY-030.` | **yes** |
| 401 or 500, and the answer repeats the URL | `Error POSTing to endpoint: refused /401/x?key=SECRET-DUMMY-030` | **yes** |
| 404 | `SSE error: Non-200 status code (404)` | no |
| A header value with a line break | `HTTP header "X-Api-Key" has an invalid name or value` | no |

- Two of these failures were run again as today: the server is configured and
  names a process variable. The same texts reached the same places, and Pi's
  error output and a notice held the secret as well. So the event does not
  make this worse.
- Part `redacted` adds an extension whose `tool_result` handler replaces the
  secret in `content` and `details`. The model then reads `cannot start with
  --die --token [secret]`, and no file holds the secret. The result is the same
  when a wake call at `session_start` starts the server: our extension gets only
  the code `server_backoff`, and Pi's output does not hold the secret. The text
  of `/mcp-adapter status` on the user's screen still shows it.

What the server and npm write, part `talkative`:

- A server that sends its settings as an MCP log message:
  `home/.pi/agent/mcp.log: ... [noisy] info called with --noisy --token
  SECRET-DUMMY-030` (`server-log.ts:12-27`, documented at `docs/servers.md:64`).
  The error output of a healthy server is saved nowhere.
- `npx` with the secret in `args`: when npm's cache holds the package, the
  adapter starts the program itself. Its own file `mcp-npx-cache.json` then holds
  the package and the path, not the arguments. By the source, the adapter first
  has npm fetch a missing package, without the server's arguments
  (`npx-resolver.ts:56`, `75-81`, `251-259`). Only when the package is still not
  there, as with a package that is a folder, does it start `npx` with the
  arguments. npm then writes them to `~/.npm/_logs/<time>-debug-0.log`.

### 3. What does the adapter expand in a definition?

Everything that it expands in a configured server, at each connect. The
registration keeps the text as it is. `q3-expansion.ts`, with
`SPIKE_VAR=expanded`:

| Written | `args` | `env`, `headers` | `url` |
| --- | --- | --- | --- |
| `${SPIKE_VAR}`, `$env:SPIKE_VAR`, `{env:SPIKE_VAR}` | `expanded` | `expanded` | `expanded` |
| `${SPIKE_UNSET:-fallback}` | `fallback` | `fallback` | `fallback` |
| `${SPIKE_UNSET}` | empty | empty | the connect fails |
| `~/x` | `<home>/x` | `~/x` | `~/x` |
| `!echo ran` | `!echo ran` | `ran`: a shell runs it | `!echo ran` |
| `!!echo ran` | `!!echo ran` | `!echo ran` | `!!echo ran` |

`command` and `cwd` follow the column of `args`: `~/bin/${SPIKE_NODE}` and
`~/{env:SPIKE_BIN}` arrived expanded (`utils.ts:300-317`).

A secret needs an escape, because a `$` or a leading `!` in it can change it or
start a command. The project's `serializeLiteral(text, secret)`
(`extensions/pi-claude-marketplace/bridges/mcp/adapter-escape.ts:124`) is right
for an in-memory definition too, with `secret` true for `env` and `headers`.
Each of the 12 values tried arrived as written in `env`, `headers`, and `url`.
Two limits remain:

- An argument that is `~` or starts with `~/` always becomes the home folder.
  The definition has no way to write it. The project refuses such a server
  today (`"args ~"`).
- The escape uses `{env:PI_CLAUDE_MARKETPLACE_EMPTY}`. When that variable is not
  set, a `url` with an escape fails to connect. Percent-encoded values need no
  escape and always arrived.

With `literalEnv: true` in the definition, the adapter leaves `env` as it is
(`server-manager.ts:2265`), so a stdio server's `env` needs no escape at all.

### 4. What ends, changes, or blocks a registration?

- `/reload`, `/new`, resume, and fork end it. Each one stops the server, runs
  `session_shutdown`, and runs the factory of each extension again. A new
  registration at `session_start` answered `ok` each time, and the next call
  started the server again. A server registered only in the first session was
  `Server "s" not found` after each of the four. Quit stops the server.
  `dispose()` in `session_shutdown` changes nothing.
- `dispose()` stops the server's process and takes the server and its tools
  away: `MCP: 0/0 servers, 0 tools`, `Tool mcp__s not found`.
- To replace a value, dispose and register again. The next call started a new
  process with the new value. No event changes a definition in place.
- A second registration, or a name in the user's `mcp-adapter.json`, answers
  `MCP server "x" is already registered`.
- A name in the project's `.pi/mcp-adapter.json` answers `ok`, and then the
  configured entry wins when the runtime starts. Only Pi's error output says so:
  `runtime-registered server "in-project-file" now collides with a configured
  server; keeping the configured server`.
- `/mcp-adapter disable s` writes `{"mcpServers":{"s":{"disabled":true}}}` to the
  project's `.pi/mcp-adapter.json`. From the next session on, the registration
  still answers `ok`, but the model reads `Server "s" is disabled`.
  `/mcp-adapter enable s` removes the entry.

Load order and moment, part `order`:

| | Factory | `session_start` | `resources_discover` |
| --- | --- | --- | --- |
| The adapter loads first | `ok` | `ok` | `ok` |
| The adapter loads last | no answer | `ok` | `ok` |
| No adapter | no answer | no answer | no answer |

"No answer" means that `result` is still `undefined` after `emit`. So
`session_start` is right in both orders, and no answer there means that no
adapter is loaded.

### 5. Is the server usable in the first turn?

Yes, in terminal, print, JSON, and RPC mode, with an empty cache and with a
full one. The first call in the first turn answered `s says hello` in all eight
runs, and the server stopped with Pi.

But the model can miss that the server exists. What the first model call gets,
with a full cache:

| | MCP tools | The proxy tool names the server |
| --- | --- | --- |
| Configured | `mcp mcp__s` | yes |
| In memory | `mcp` | no |
| In memory, a wake call at `session_start`, the adapter loads first | `mcp mcp__s` | yes |
| The same, but the adapter loads last | `mcp` | no |
| In memory, a wake call at `resources_discover`, in both load orders | `mcp mcp__s` | yes |

With an empty cache the proxy tool always names the server, but `mcp__s` depends
on our handler. When the handler does not wait for a wake call of the server,
the first turn does not have `mcp__s`: 0 of 6 runs in print mode, and 0 of 6 in
RPC mode with the prompt 3 seconds after the start. When our handler of
`resources_discover` waits for the answer, the first turn has it: 6 of 6 runs in
each load order, with a server that takes 3 seconds to start.

Before the first connect, `mcp({ search: "echo" })` finds the tool of a
configured server and answers `No tools matching "echo"` for an in-memory
server, even with its tools in the cache (`init.ts:361-379` loads the cached
tools of configured servers only). `mcp({ connect: "s" })` cures it. So does a
wake call of the server (`{server: "s", tool: "none"}`), once it has answered
`tool_not_found`.

### 6. Which names and grants reach the server?

The project's key for server `s` of plugin `p` in `mcp-adapter.json` is
`plugin_p_s_` (`generatedMcpServerKey`, `domain/name.ts:721`). The same key
works in memory, but the tool then has another name in Pi. A configured server
gets its name from `toolPrefix: "mcp"`. An in-memory server always gets
`mcp__<key>__<tool>`, with `_` for each `-` in the key (`types.ts:555-567`).
Claude Code's name is `mcp__plugin_p_s__echo`. Part `names`, where each
definition has the settings that the project writes today (`directTools:
"search"`, `toolPrefix: "mcp"`, `lifecycle: "lazy-keep-alive"`):

| Server | Tool in Pi | `mcp({ tool })` with Claude Code's name | Matcher on Claude Code's exact name | Matcher `mcp__plugin_<p>_s__*` |
| --- | --- | --- | --- | --- |
| `plugin_p_s_`, configured, as today | `mcp__plugin_p_s__echo` | works | fires | fires |
| `plugin_p_s_`, in memory | `mcp__plugin_p_s___echo` | works | **does not fire** | fires |
| `plugin_p_s`, in memory | `mcp__plugin_p_s__echo` | **fails**, with the advice to call it directly | fires | fires |
| `plugin_my-plugin_s_`, configured, as today | `mcp__plugin_my-plugin_s__echo` | works | fires | fires |
| `plugin_my-plugin_s_`, in memory | `mcp__plugin_my_plugin_s___echo` | works | **does not fire** | only by the built-in rule |
| `plugin_my-plugin_s`, in memory | `mcp__plugin_my_plugin_s__echo` | **not found**, with a hint at the listed name | only by the built-in rule | only by the built-in rule |

- A hook sees two events for one call: the outer call of `mcp`, and the nested
  call of the tool, whose input is the tool's own (`{"text":"hi"}`). The table
  is about the nested call.
- The two matcher columns come from the project's own `toolLiteralNames` and
  `serverPrefixNames` (`domain/components/hooks/builtin-mcp-tool-names.ts:178`,
  `199`), run on the names that real Pi sent. The project has two rules: one for
  the adapter's names, and one for the names of Pi's built-in MCP ("the built-in
  rule"). Where the table names no rule, both give the same answer, or the
  server is configured and the adapter rule applies as today.
- When a server's name has more than 59 characters, the adapter puts a hash in
  it. The tool of such an in-memory server was
  `mcp___mcpns__h_plugin_an_example_plugin_with_a__f578af6_b74b95f4`. The exact
  matcher fires by neither rule, and the other one only by the built-in rule.
  Pi's `tool_search` did not find the tool.
- The call of an `mcp_tool` hook (`runtime-tool-call:v1`) by the server's key
  works in each case: `s says hook`.

Children of pi-subagents, part `children`. The first column is the `tools` line
of the agent file:

| Grant | Configured server | In-memory server |
| --- | --- | --- |
| none | background: works | background: works |
| `read,mcp` | background: works | background: works |
| `read,mcp:plugin_p_s_`, the adapter form that the project writes | background: works | **the launch is refused** |
| `read,mcp:plugin_p_s`, the built-in form | refused | refused |
| `read,mcp__plugin_p_s_`, the server's own proxy tool | background: works | background: works, with the wake call that is described below |
| `read,<the tool's name in Pi>` | background: the child does not get the tool | background: the child does not get the tool |

- The refusal: `Agent 'one' selects MCP tools from servers that exist only in
  pi-mcp-adapter's runtime snapshot (plugin_p_s_). MCP servers from the runtime
  snapshot cannot be provided to in-process children ... add the server to the
  adapter's configuration file instead` (pi-subagents
  `src/runs/shared/child-tool-plan.js:82-85`, `221-223`).
- A foreground child runs in Pi's process and has no MCP at all, for a
  configured server too: `Tool mcp not found`, or the launch is refused when
  the grant names an MCP tool (pi-subagents `docs/agents.md:596`).
- The registration of the main session does not reach a background child. The
  child is a Pi process of its own. It loads our extension again, registers
  again, and starts its own server.

A child whose only MCP grant is the server's own proxy tool gets that tool only
when the adapter in the child knows it before the first turn. Part
`childWithoutCache`, with a background child and a cache that is empty at first:

| Wake calls | The child has the tool |
| --- | --- |
| none | no |
| in the child, of the adapter only | no |
| in the main session, of the server, which fills the cache | no |
| in the main session, of the server, and in the child, of the adapter only | yes |
| in the child, of the server; our handler does not wait | no |
| in the child, of the server; our handler waits, at `session_start` or at `resources_discover` | yes |

### 7. Which settings and approvals apply?

| Setting | For an in-memory server |
| --- | --- |
| `approveTools` in the definition or in the adapter's settings | applies. The user gets the dialog `MCP: s wants to run echo`. In JSON mode the call is refused. |
| Approval of a project's servers | does not apply. The server also ran in a project that Pi does not trust. |
| `disabled: true` | applies. The registration answers `ok`, and a call answers `Server "off" is disabled`. |
| `requestTimeoutMs` | applies: `Request timed out`. |
| `lifecycle: lazy` with `idleTimeout` | applies. |
| `lifecycle: eager` | does not start the server. It starts at the first call. |
| `lifecycle: keep-alive` | starts the server at the first health check, after 30 seconds (`lifecycle.ts:98`), and starts it again when it dies. |
| `lifecycle: lazy-keep-alive`, as the project writes today | starts at the first call, and starts again when it dies. |
| `autoAuth` | applies. With it, the call opens the sign-in and then works. Without it, the model reads how to start one. |
| `oauth: false`, and `client_credentials` with the secret as `clientSecret` | apply. The secret went to the token request only. |
| `directTools` | does not apply (question 1). |

With an empty cache, the adapter starts each configured server at the start of
the session to read its tools, whatever its `lifecycle` is. It does not do that
for an in-memory server.

Part `surfaces` tries the adapter's settings that change the tools:

- `freezeDirectTools: true` and no entry in the cache: the adapter runs the call
  of an in-memory server inside the proxy tool (`index.ts:984-985`). A hook then
  sees only `mcp`, and a matcher on the tool does not fire. A wake call of the
  server does not change that. With an entry in the cache, or for a configured
  server, the hook sees the tool.
- `MCP_DIRECT_TOOLS=__none__` in Pi's environment: a hook sees only `mcp`, for a
  configured server too.
- `namespaceProxyTools: false`: no server has its own proxy tool. All else is the
  same.
- `disableProxyTool: true`: with a full cache the model has no `mcp`, only
  `mcp__s`, for both kinds of server. With an empty cache an in-memory server
  keeps `mcp`.

### 8. Is the event public, and does it still exist?

Yes to both.

- `docs/extension-api.md:67-120` documents the event, its request, and its
  result under "Runtime registration from other extensions". `README.md:200`
  links to it. Line 118 says to emit at `session_start` or later, and line 120
  says that a registration ends with the session, is never written to a config
  file, and gets no direct tools.
- `CHANGELOG.md:712`: the event is in the adapter since **2.28.0** (2026-08-26),
  as a "versioned shared event contract". Version 2.27.0 had only a function to
  import. The tool call event came in 4.0.0 (`CHANGELOG.md:284`). The snapshot
  event came in 2.30.0, and the documents do not name it.
- The newest release on npm is 7.0.1, the tested one, and its archive is
  identical to the installed copy. The request and the result have the same
  shape in 2.28.0, 4.0.0, 5.0.0, 6.0.0, and 7.0.1. The project's floor for the
  adapter is 7.0.1.

### What a design must handle

Registration:

1. Register at each `session_start`. A factory is too early when the adapter
   loads last, and no registration outlives a session (question 4).
2. Read `result` after `emit`. `undefined` means that no adapter is loaded, so
   the server needs the same report as a missing adapter today.
3. `ok` does not prove that the server runs. An entry of the same name in the
   project's `.pi/mcp-adapter.json`, or the one that `/mcp-adapter disable`
   writes, wins without a word to us. By the source, the snapshot event tells
   it once the runtime runs (`index.ts:1251-1253`).
4. Take our own old entry out of `mcp-adapter.json` in the command that changes
   the server, before `/reload`. The adapter reads the file when it loads, so
   while the entry is there the registration fails with `already registered`.
5. Dispose before a new value is registered, or wait for `/reload`.
6. The adapter asks for no project approval, so register a project plugin's
   server only when Pi trusts the project.

What the model knows:

7. At `resources_discover`, make a wake call of each such server and wait for
   the answer, with a time limit of our own. Without it, a model with a full
   cache is not told of the server, a search does not find its tools, and a
   child with the grant of point 16 does not have it. The call starts the
   server's process in each session and in each background child, and Pi's start
   waits for it.
8. The server never has direct tools, so `alwaysLoad: true` of a plugin has no
   effect.

The secret:

9. Take each known secret out of `content` and `details` of each tool result
   (part `redacted`), or accept that an error text can put it in the session
   file. The status text on the screen can still show it.
10. `mcp.log` holds what a server logs. An `npx` package that npm cannot cache
    leaves its arguments in npm's debug log.
11. Add a random name to `excludeTools`, so the hash in the cache does not
    confirm a guess. Keep the name with the secret and use it again, because by
    the source a cache entry counts only while its hash is the same
    (`metadata-cache.ts:251-264`).
12. Each extension in the Pi process can read the definition through the
    snapshot event. pi-subagents does so (`mcp-direct-tool-allowlist.js:24`).
13. A secret in `args` is in the process list of the machine.
14. Escape each value with `serializeLiteral`, keep
    `PI_CLAUDE_MARKETPLACE_EMPTY` set, or use `literalEnv: true` for `env`. An
    argument that starts with `~/` cannot be written.

Names, hooks, and agents:

15. Choose the key. `plugin_<p>_<s>` gives the names of Pi's built-in MCP, so the
    project's rule for that MCP fires the hooks. `plugin_<p>_<s>_` lets the model
    use Claude Code's tool name through `mcp`, but an exact hook matcher needs a
    new rule. The rule must be chosen for each server, because configured
    servers keep today's names. A skill's `disallowed-tools` and an agent's
    `excludeTools` go by the same names. They were not run.
16. The grant `mcp:<server>` makes the whole agent fail to start. The working
    grant is the server's own proxy tool, `mcp__<key>`. It allows every tool of
    the server, and no grant for one tool was found. It needs point 7 in the
    child too.
17. A background child registers again, so the secret must be readable there. It
    also starts its own server.
18. Names over 59 characters hold a hash (question 6).
19. With the user's setting `freezeDirectTools: true` and no cache entry, a hook
    on the tool does not see the call. No way around it was found.
20. An OAuth sign-in is stored under the server's name (`mcp-auth.ts:652-657`),
    so a new key means a new sign-in.

### Two other routes

Part `piApi` of `other-routes.ts`: `pi.registerMcpServer(name, config)`, Pi's own
call. The project uses it for Pi's built-in MCP already, and the adapter reads
these registrations too (since 5.0.0). All four places of the secret worked, and
the search found no file with it. It has the same gaps as the event: no direct
tools, the same tool names, and the same refused agent grant. It takes fewer
settings, for example no `lifecycle`, `approveTools`, or `literalEnv`
(`config.ts:1387-1456`), and `pi.getMcpServers()` gives the definition to each
extension. Its gain is one mechanism for both MCP implementations.

Part `commandValue`: the entry stays in `mcp-adapter.json`, as the project writes
it today, with a command in place of the secret:

```json
{ "env": { "TOKEN": "!node print-secret.mjs <file of our own>" } }
```

The adapter documents this form (`docs/servers.md:28`, `32`, and
`docs/auth.md:311`). It runs the command at each connect (`utils.ts:233-265`).

```text
the calls: ["s says hello","h says hello"]              (env, and headers)
the servers received: ["SECRET-DUMMY-030","SECRET-DUMMY-030"]
files with the secret: []
Pi's environment holds it: false
the servers received: ["another-secret","another-secret"]   (new value, next Pi)
the hash in the cache is the same for both secrets: true
tool events: mcp mcp__plugin_p_s__echo mcp__plugin_p_h__echo
a background child, tools: read,mcp:plugin_p_s_: its call: "s says child"
```

So this route keeps today's tool names, hooks, agent grants, and background
children. Of the points above, only 9, 10, and 17 stay: error texts, `mcp.log`,
and a child that must be able to read the secret. The route has its own limits:

- It works for values of `env` and `headers`, and by the documents for
  `bearerToken` and `oauth.clientSecret`. It does not work in `args` or `url`.
- The command must print the whole value, so `Bearer ${user_config.token}` needs
  a program that prints the whole header.
- The adapter runs it in a shell and blocks Pi until it ends, 10 seconds at
  most (`utils.ts:238-248`). Paths need shell quotes, on Windows for Git Bash or
  `cmd.exe`.
- Whoever can read `mcp-adapter.json` can run the command, so the command's own
  file must be readable for the user only. The model's bash tool runs as that
  user and can read the file, with each route.
- The secret is still in `/proc/<server>/environ` when it is in `env`.

The maintainer should see this route before Phase 5 is planned, because D-PO-02
does not list it. One possible split is the command for secrets in `env` and
`headers`, and the event only for a secret in `args` or `url`.

### Side findings

- Today, with process variables, a failing configured server leaks more than an
  in-memory one. The adapter connects it at the first start, so the error text
  with the secret is also in a notice and in Pi's error output.
- The project's hooks and tool limits do not know the own proxy tool of a server
  whose name has more than 59 characters. The hashed name holds `__`, so
  `isMcpProxyToolName` (`domain/components/hooks/builtin-mcp-tool-names.ts:111`)
  answers `false`. This happens today for a server that the user configured
  without direct tools (part `userServer`). A hook then gets the outer call
  `mcp___mcpns__h_...` as if it were a tool of the server, next to the nested
  call. `orchestrators/run-settings/mcp-limits.ts:312` asks the same function.
- pi-subagents looks for a background child's model before the child loads its
  extensions, so a scripted model must also stand in `models.json`.
