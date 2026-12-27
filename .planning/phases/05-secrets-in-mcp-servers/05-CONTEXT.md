# Phase 5: Secrets in MCP Servers - Context

**Gathered:** 2026-12-27
**Status:** Researched. Ready for planning, after Phase 4 is built

<domain>
## Phase Boundary

An MCP server that needs a secret connects with it, under pi-mcp-adapter and under Pi's built-in MCP. The secret is in the environment of no other process, and of the files that the extension writes, only the secrets file holds it.

Out of this phase: the form (Phase 6).

</domain>

<decisions>
## Implementation Decisions

The maintainer decided the two routes under pi-mcp-adapter on 2026-12-26 (D-PO-04). The rest was settled in the autonomous run and is in `tmp/plugin-options-questionable-decisions.md`.

### Evidence

- `.planning/spikes/030-adapter-runtime-registration/README.md`: pi-mcp-adapter 7.0.1, run. "Point 9" names an item of its section "What a design must handle".
- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`, section D2.

### Decision index

- **D-PO5-01:** The route of each server.
- **D-PO5-02:** The command that prints a secret.
- **D-PO5-03:** Servers that are registered in memory.
- **D-PO5-04:** The names, hooks, and agents of such a server.
- **D-PO5-05:** Pi's built-in MCP.
- **D-PO5-06:** Secrets in tool results.

### The route (D-PO5-01; OPTSEC-01, OPTSEC-02)

- A secret is what D-PO4-02 says: a value of an option that is declared as sensitive, or a value that comes from the secrets file.
- A server that names a secret in `env` or `headers` only keeps its entry in `mcp-adapter.json`, and each such field holds a command.
- A server that names a secret in any other field, such as `args`, `url`, or `command`, has no entry and is registered in memory, with all of its fields.
- A server that names no secret does not change.
- The route is judged anew at each stage and at each option sync (D-PO1-06), which runs before pi-mcp-adapter reads its file. So a server changes its route when an update makes an option sensitive or moves it to another field.
- The one judge of a server without a usable value stays `mcpOptionBlock`. A server whose secret is not set, not usable, or not readable is held back, or not registered, as Phase 1 to 4 report it. An empty text counts as no usable value for a field that holds a command, because the adapter refuses empty output.

### The command (D-PO5-02)

- The field holds `!<node> <program> <argument>`. The program is one more entry of the extension, bundled in the package like `fork-child`. It reads the secrets file itself, builds the whole value of the field, `Bearer ` in front of a token included, and prints it.
- The argument names the plugin and holds the field's text with its references, encoded so that it needs no shell quotes. It holds no secret. So the entry stays the same when the value changes, and the server gets the new value at its next connect.
- The adapter expands nothing in the output, so the program fills the other references of the field too: options that are no secret, and Claude Code's variables with the rules and the deny-lists of the adapter's encoder (AVAR-05).
- `<node>` is the program that runs Pi when that is Node, and else `node` from PATH. Both paths are quoted for a POSIX shell and for Git Bash.
- The program prints nothing but the value. On any failure, it prints nothing, exits with a code, and the server fails to connect. It never writes a secret or a reason with a value to its error output.
- The adapter waits for the command at each connect, 10 seconds at most. The program must stay small, so that it loads fast.

### Registration in memory (D-PO5-03; OPTSEC-01, OPTSEC-04)

- `pi-mcp-adapter:runtime-register:v1` at each `session_start` (point 1), in the main session and in a background child, for each enabled record. The project scope counts only when Pi trusts the project and the scope roots are distinct (point 6).
- No answer means that no adapter is loaded. The report is today's for a missing adapter (point 2). An answer that the name is taken is reported like a taken name in the file today.
- An old entry of ours in `mcp-adapter.json` goes away in the stage or the sync, before the adapter reads the file (point 4). The entry is the only thing that a user's edit could have changed, so an edited entry is kept, held back, and reported as today.
- At `resources_discover`, one wake call for each such server, all at once, with a wait of 10 seconds at most (point 7). Without it, the model may not know that the server exists. Claude Code connects its servers at the start too.
- Values are escaped with the adapter's encoder, or `env` goes in literally with `literalEnv: true` (point 14). An argument that would start with `~` stays refused, as today.
- `list`, `info`, `disable`, `enable`, `update`, `reinstall`, `uninstall`, and `reset` work from the install record and treat the server as any other. A change reaches a running session at the next `/reload`, as today.
- The document names what stays different: no direct tools, `alwaysLoad` has no effect, no project approval by the adapter, and a secret in `args` is in the machine's process list, as in Claude Code.

### Names, hooks, and agents (D-PO5-04; OPTSEC-04)

- The server keeps today's key, `plugin_<p>_<s>_`. So `mcp_tool` hooks, an OAuth sign-in, and Claude Code's tool name in the proxy call go on.
- The tool has another name in Pi (`mcp__plugin_p_s___echo`). The hooks bridge gives hooks Claude Code's name for it, as it does for the tools of Pi's built-in MCP, so matchers and `if` rules fire. The rule is chosen for each server, because entries in the file keep today's names. The limits of a skill's `disallowed-tools` follow the same names.
- An agent's grant `mcp:<server>` for such a server makes pi-subagents refuse the whole agent (point 16). An agent that grants the whole server gets the server's own proxy tool, `mcp__<key>`. For an agent that grants single tools of it, no such grant exists, and the proxy tool would give it every tool of the server. So that grant is left out, and the agent's row reports it with a warning.
- The agent grants step at `session_start` keeps the forms right when a server changes its route.
- Names with a hash (point 18) and the setting `freezeDirectTools` (point 19) are documented limits.

### Pi's built-in MCP (D-PO5-05; OPTSEC-03)

- The secret goes into the registration in memory, in every field, through the encoder that escapes what Pi expands (D-MB-14). Each extension in the same Pi process can read a registration. This is so for each value today.

### Secrets in tool results (D-PO5-06; OPTST-04)

- An error text of a failed server can hold its secret, and Pi saves tool results in the session file (point 9). A handler of `tool_result` replaces each known secret by `[secret]` in the results of the proxy tools and of the tools of MCP servers, under both MCP implementations.
- Only secrets with 8 or more characters are replaced. A short one, such as a PIN, would damage normal text.
- The results of other tools stay as they are. A model that reads the secrets file with bash gets its text.
- `mcp.log`, npm's own logs, and the adapter's status screen are outside the reach of the extension. The document says so.

### Changes after the research (2026-12-27; they win over the text above)

The numbers name the rows of "Question 8" in `05-RESEARCH.md`.

- **D-PO5-01:** A field gets a command only when it names a secret that has a value. An optional secret without a value gives an empty text, as today (7). `command`, `args`, `url`, and each other field that is not `env` or `headers` lead to the registration in memory (12).
- **D-PO5-02:** The stage puts finished pieces of text into the argument, so the program expands nothing (2). The program reads the secrets file and then `claude-plugins.json`, because a value of a sensitive option can still stand there (3). It prints with `writeSync(1, ...)`, and the decision row names this one exception to IL-2 (6). Without Git Bash, the adapter uses `cmd.exe`, so on Windows the paths have double quotes and forward slashes (5). The option sync writes the command again when Node or the package moved. A project's entry then needs the adapter's approval again (14).
- **D-PO5-03:** Our marked entry of a server that is registered in memory is always removed, also when the user edited it, because a kept entry stops the registration. The user's own fields stay in `_piClaudeMarketplace.serverChoices` (D-08-02) and go into the registration, `disabled` included. A field that cannot go there is reported (1). One server is registered for each key, and the project's record decides, as today. A user entry that blocks a project's server is reported as a taken name (11). A background child registers from the record and skips a key that an entry holds (8). A registration that is refused as already registered runs once more at `resources_discover`, and a test against the installed release proves it. The check of the home path covers secrets, and its reason never shows the value (13).
- **The wake call and NFR-5:** The call can reach a remote server at a load without `autoapply`. It is allowed for an enabled record, and in a project only when Pi trusts it. The adapter already contacts each server that its cache does not know. The phase adds the decision row and its ID to NFR-5 before the registration is built.
- **D-PO5-04:** The name of a tool does not show the route, so the hooks bridge and the tool limits ask for the set of keys that this session registered. The limits of `disallowed-tools` cover these tools before the registration lands, or in the same plan (10). An agent that grants a whole server but denies one of its tools gets no proxy tool, and its row warns (9).
- **D-PO5-05:** The secrets go to the built-in registration only, never into `mcpValues` in general.
- **D-PO5-06:** The handler covers `content`, `details`, and `structuredContent`, and it is registered before the hooks bridge. The adapter writes a large result to a temporary file (mode 0600) before any handler runs. The document says so (4).
- **The hash in the adapter's cache:** a random name in `excludeTools`, new for each load.
- **`${NAME}` inside a secret** is filled as in every saved value, after one check of Claude Code with a sensitive option.
- **Documented limits:** white space at the ends of a secret is cut, a Pi binary without Node on `PATH` cannot run the program, and Windows and macOS were not run.

### The agent's discretion

- The wording of rows, notices, and documents.

</decisions>

<code_context>
## Existing Code Insights

- `bridges/mcp/stage.ts`, `adapter-escape.ts` (`serializeLiteral`), `withHeldBackState`, `optionBlockedNotice`
- `orchestrators/option-sync.ts`, `orchestrators/reconcile/option-withhold.ts`, `orchestrators/plugin-options.ts`
- `orchestrators/mcp/session-materialize.ts` runs the MCP session steps, `builtin-registration-step.ts`, `agent-grants-step.ts`, `recorded-servers.ts`
- `bridges/hooks/mcp-tool-view.ts` (`identify`), `domain/components/hooks/builtin-mcp-tool-names.ts`, `domain/name.ts` `generatedMcpServerKey`
- `platform/mcp-tool-call.ts` is the model of a client of an adapter event, with a conformance test against the installed release
- `bridges/agents/grant-forms.ts` and the stored forms of the agents index
- `scripts/build-package.mjs`: the entries of the package

</code_context>

<canonical_refs>
## Canonical References

- `.planning/spikes/030-adapter-runtime-registration/README.md`
- `.planning/PROJECT.md`: D-PO-02, D-PO-04, D-PO1-05, D-PO1-06, D-PO4-01 to D-PO4-07, D-PG10-11, D-MB-03, D-MB-10, D-MB-12, D-MB-14, D-P5-03, D-RG14-01, D-BND-01, D-CPR-02
- `docs/mcp-compatibility.md`, `docs/agents-compatibility.md`, `docs/env-vars.md`

</canonical_refs>

<deferred>
## Deferred Ideas

- Direct tools for a server that is registered in memory. The adapter gives none.

</deferred>
