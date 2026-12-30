# API Coverage: what pi-mcp-adapter offers to other extensions

> Full coverage by default. Opt-outs are explicit, reasoned decisions.

The detector fires on the roadmap entry ("connects" beside "mcp") and on one plan. The phase calls no web service, but it takes on one new interface: the event of pi-mcp-adapter that registers a server in memory. The surface below was read in the installed release 7.0.1 (`docs/extension-api.md`, `index.ts`, and the exports in `package.json`). Spike 030 ran the parts that the plans use. For a capability that the phase integrates, the last column names the plans, or the module that uses it today.

| capability | decision | reason |
| --- | --- | --- |
| `runtime-register:v1`: a server that runs a command | INTEGRATE | 05-07, 05-09 |
| `runtime-register:v1`: a server at an address, with headers | INTEGRATE | 05-07, 05-09 |
| `runtime-register:v1`: the adapter's own fields, such as `lifecycle` | INTEGRATE | 05-09, from the user's choices in `serverChoices`, `approveTools` and `disabled` among them |
| `runtime-register:v1`: a taken name, another refusal, and no answer | INTEGRATE | 05-07, 05-10 |
| `runtime-register:v1`: `dispose`, to end or to change a registration | INTEGRATE | 05-07 |
| `runtime-tool-call:v1`: a call that wakes a server, and a hook's call | INTEGRATE | 05-07 for the wake call, and `platform/mcp-tool-call.ts` today |
| `status/v1`: the state of a server for `info` | INTEGRATE | 05-12 shows it, and `platform/mcp-status.ts` reads it today |
| a `!<command>` as the value of `env` or `headers` in an entry | INTEGRATE | 05-04, 05-05 |
| direct tools of a registered server | OPT-OUT | pi-mcp-adapter turns them off for each registered server, and 05-CONTEXT.md defers them |
| `runtime-snapshot:v1`: read the registered definitions | OPT-OUT | It hands out the whole definition with its secret, and this extension knows its own registrations |
| `tool-approval-request`: decide on a call | INTEGRATE | `platform/mcp-approval.ts`: the `PreToolUse` hooks judge a call to a server in memory just before the server gets it (D-PO5-04). With no hook to run, the extension claims nothing, and pi-mcp-adapter asks the user itself (`approveTools`) |
| `protocol:v1`: protocol methods and streams | OPT-OUT | No Claude plugin can declare one |
| `pi.registerMcpServer` while pi-mcp-adapter is loaded | OPT-OUT | It has the gaps of the event, and no place for `lifecycle`, `approveTools`, or `literalEnv` (05-RESEARCH.md) |
| servers from package files: `claudePlugins`, `agentPluginPaths`, `pi.mcp` | OPT-OUT | Each one reads a server from a file, and that file would hold the secret |
| the exported modules, such as `createMcpAdapter`, `oauth`, `host-managed` | OPT-OUT | pi-mcp-adapter is no dependency of this extension (PIFL-03), so no code imports a module of it |

`test/integration/mcp-runtime-register-conformance.test.ts` (plan 05-07) holds the new event to the installed release, as the tests on the tool call and on the entries do for theirs.

## Edge coverage (spec-less probe fallback)

Source: the deterministic edge probe. The phase has no SPEC, so `EDGE_ABSENT=1` and `PROHIB_ABSENT=1`. The orchestrator ran the probe over OPTSEC-01, OPTSEC-02, OPTSEC-03, and OPTSEC-04: 11 applicable items, 0 resolved, 11 unresolved. OPTST-06 joined the phase later, and OPTST-04 also applies to what the phase adds. So the planner ran the probe once more over all six requirements. It names the same 11 items and three more: OPTST-06 empty, OPTST-06 encoding, and OPTST-04 unclassified. The planner added two rows for OPTST-06 by hand. Each item has a truth in a plan's `must_haves.truths`. None is dropped.

Two items are unclassified (OPTSEC-02 and OPTST-04). Their truths are the planner's reading of the requirement, so they stay a flagged assumption for the verifier.

| requirement | probe category | resolution | where |
| --- | --- | --- | --- |
| OPTSEC-01 | empty | truths: a field gets a command only for a secret that has a value; an optional secret with no value gives an empty text, and a required one, or a saved blank one, holds the server back with the reason `unset`; the program prints nothing and exits with 1 when it finds no value; an optional header secret with no value leaves `auth` out (D-PO5-01, D-PO5-02) | 05-04, 05-05, 05-09 |
| OPTSEC-01 | encoding | truths: quotes, `$`, a backquote, `%`, `!`, white space inside, and non-ASCII letters reach the server character by character, and `${NAME}` inside a secret is filled as for every saved value; a secret that would turn the command or an argument into a home path holds the server back with the reason `home-path` (D-PO5-01) | 05-04, 05-05, 05-09 |
| OPTSEC-02 | unclassified | truths: while a server uses a secret, the bash tool, a hook of another plugin, and another MCP server have no variable that holds it, and of the files that the extension writes, only `claude-plugins.secrets.json` holds it; the results of MCP tools show `[secret]` to the model, to hooks, and in the session file (D-PO5-02, D-PO5-06) | 05-03, 05-04, 05-05, 05-09 |
| OPTSEC-03 | empty | truth: under Pi's built-in MCP, a required secret that is not set, or a blank one, holds the server back, and an optional one gives an empty text (D-PO5-05) | 05-09 |
| OPTSEC-03 | encoding | truths: the same characters reach a server of Pi's built-in MCP unchanged, through the registration in Pi's memory (D-PO5-05) | 05-04, 05-05, 05-09 |
| OPTSEC-04 | adjacency | truths: two servers whose keys start alike or differ only in `-` and `_` keep their own hooks and limits; of two servers whose names fold to one, the first one starts with the secret of its own plugin, and the other one gets nothing; an agent gets the own tool of a server only when the server is one of its own plugin; a matcher that writes `_` for each `-` does not run (D-PO5-03, D-PO5-04) | 05-06, 05-10, 05-11, 05-12 |
| OPTSEC-04 | empty | truths: a plugin whose servers all run from memory makes no `mcp-adapter.json`; after a failed removal, the record keeps no server that has no entry; an agent whose tools list would be empty keeps its grant, and the notice says that it does not start (D-PO5-03, D-PO5-04) | 05-08, 05-09, 05-11, 05-12 |
| OPTSEC-04 | encoding | truths: names with `-`, `.`, `_`, or two underscores, and names that pi-mcp-adapter cuts and ends with a hash, are covered by hooks and limits (D-PO5-04) | 05-06, 05-12 |
| OPTSEC-04 | ordering | truths: a server is registered whichever extension Pi loads first, also when the secret came into the file by hand between two starts; the grant of an agent follows its server at the next session start (D-PO5-03, D-PO5-04) | 05-07, 05-10, 05-11 |
| OPTSEC-04 | idempotency | truths: the two passes of a load register each key once; a second stage, sync, or session start writes nothing; no server has both an entry of this extension and a registration (D-PO5-03) | 05-07, 05-09, 05-11 |
| OPTSEC-04 | concurrency | truths: the wake calls run at once, and a load waits 10 seconds at most for all of them; a held lock leaves the entry as it is until the load of the same session; two sessions in two projects do not write a user's agent back and forth (D-PO5-03, D-PO5-04) | 05-07, 05-09, 05-11 |
| OPTST-06 | empty | truths: an entry with the key `<plugin>@<marketplace>` gives no value and no secret (D-PO-06) | 05-01, 05-02 |
| OPTST-06 | encoding | truths: two spellings of one GitHub repository, and a folder and the path of its manifest file, give the same values; a host in capital letters, a port, a path with `%`, `@`, or a letter outside ASCII, and a link each give one fixed key, and two different pairs of plugin and source never give one key; a login or a query counts only as a digest (D-PO-06, D-PO5-07) | 05-01 |
| OPTST-06 | adjacency (by hand) | truths: two marketplaces with one name and two sources have two entries, and one source under two names has one; when the two scopes have the plugin from two sources, `configure` saves nothing and names the command for each scope (D-PO-06) | 05-01, 05-02 |
| OPTST-06 | idempotency (by hand) | truths: the same save twice gives the same bytes and keeps every other entry and member (NFR-3) | 05-01, 05-02 |
| OPTST-04 | unclassified | truths: no key, row, notice, or debug line that this phase adds holds a secret, or a user name and password of an address; a saved secret of 8 or more characters is `[secret]` in the results of MCP tools (D-PO5-06) | 05-01, 05-03, 05-05, 05-07, 05-08, 05-11 |

**Tally:** 14 applicable = 14 with truths. 14 surfaced, 14 authored, and 2 more rows by hand.

## Prohibitions (spec-less recall)

The kept prohibitions stand in each plan's `must_haves.prohibitions`, with no `check_*` field, so each is flagged as unverified until a person or the verifier judges it.

| requirement | prohibition | plan |
| --- | --- | --- |
| OPTST-06 | A value that a user typed for a plugin of one source must never be saved for a plugin of another source without a word | 05-01 |
| OPTST-04 | A user name, a password, a token, or a query of a marketplace address must never stand in a key, a row, a notice, or a debug line | 05-01 |
| OPTST-06 | The identity must never be stored in state.json or be taken from a value that a project's config states instead of from the marketplace record | 05-01 |
| OPTST-06 | No code may look a secret up by the name of a marketplace, not even when the lookup by source finds nothing | 05-02 |
| OPTST-06 | The new module must never import a module that reads or writes a file, because a small program loads it in a later plan | 05-02 |
| OPTST-04 | No debug line, error, or notice of the handler may hold a secret, a part of one, or a part of the result | 05-03 |
| OPTSEC-02 | The handler must never change the result of a tool that no MCP server provides | 05-03 |
| OPTSEC-02 | The value of a secret must never enter mcpValues, a process variable of Pi, mcp-adapter.json, state.json, a debug line, a notice, or an error | 05-04 |
| OPTSEC-02 | The program must never print a part of a value, a key with its value, or the text of an error when it fails | 05-04 |
| OPTSEC-01 | The text of a plugin's manifest must never reach the shell unencoded, and a plugin must never name the secret of another plugin, or of a plugin with the same names from another source | 05-04 |
| OPTSEC-01 | The check of Claude Code must never run where it can read a credential of the user or of this session, and it must never reach the network | 05-05 |
| OPTSEC-01 | A server must never connect with a header from which the secret is missing, such as `Bearer ` alone | 05-05 |
| OPTSEC-04 | A tool of a server in memory must never pass a limit that names it, also when its name cannot be read back | 05-06 |
| OPTSEC-04 | A hook must never run for a tool of another server because the two names look alike in Pi | 05-06 |
| OPTSEC-04 | An agent must never get a tool that its author denied because the tool's server lost its entry and so changed the tool's name in Pi | 05-06 |
| OPTSEC-02 | A definition that holds a secret must never be written to a file, a debug line, or a session entry by this extension | 05-07 |
| OPTSEC-04 | A project that Pi does not trust must never get a server registered, because pi-mcp-adapter starts a server in memory there too | 05-07 |
| OPTSEC-04 | A load must never wait without a limit for a server that does not answer | 05-07 |
| OPTST-04 | A notice about an MCP server must never show the value of a field, an address, or an argument | 05-08 |
| OPTSEC-04 | A record must never keep a server that a finished removal took away, because a later command would report or start it | 05-08 |
| OPTSEC-02 | An entry of mcp-adapter.json must never hold the text of a secret, and an enabled entry must never name a secret that nobody gives to pi-mcp-adapter | 05-09 |
| OPTSEC-04 | The sync and the stage must never remove or change an entry that has no marker of this extension for the same plugin | 05-09 |
| OPTSEC-04 | A field that the user set on an entry must never get lost without a notice when its server moves into memory | 05-09 |
| OPTSEC-02 | The definition of a server whose name is taken must never go to the holder of the name, to the notice, or to the debug log | 05-10 |
| OPTSEC-04 | A load must never fail or stop because a notice could not be shown | 05-10 |
| OPTSEC-04 | An agent must never get a tool that its author denied because the server of that tool runs without an entry | 05-11 |
| OPTSEC-04 | A save of an option must never fail because the grant of an agent could not be judged | 05-11 |
| OPTSEC-04 | An install must never fail because the only tools of an agent belong to a server that runs without an entry | 05-11 |
| OPTST-04 | No scenario must need a real credential, and no text of a failed step may show the value of a secret | 05-12 |
| OPTSEC-04 | A scenario that shows a defect of the product must never be changed so that it passes with the defect | 05-12 |

Plan 05-13 adds four prohibitions about its texts. No document shows a secret in an entry, in another file, or on a line that stays without a word on it, and none promises a behavior that nothing shows. No text names a form or later work as a way to save a value, and nothing that nobody measured stands as Claude Code's behavior.

## Upstream evidence

This phase relies on the reading of Claude Code 2.1.358 from 2026-12-26 (`../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`, `docs/research/claude-plugin-options.md`). Claude Code gives a secret to a server in plain text in `command`, `args`, `env`, `url`, and `headers`, reads a saved value a second time for `${VAR}`, and asks for no approval of a plugin server. Two points are open. Whether it also reads the value of a sensitive option a second time was not measured: plan 05-05 checks it and quotes the result. What it does with a secret in the result of an MCP tool was not measured either, so the documents call the replaced text a rule of this extension.
