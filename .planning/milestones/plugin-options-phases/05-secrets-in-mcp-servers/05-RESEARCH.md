# Phase 5: Secrets in MCP Servers - Research

**Researched:** 2026-12-27
**Domain:** pi-mcp-adapter 7.0.1 (entries with a command, servers registered in memory), Pi 1.11.0 extension events, pi-subagents 0.91.0 agent grants
**Confidence:** HIGH for what was read or run on Linux, LOW for Windows and macOS, and for everything that rests on Phase 4, which is planned and not built

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer decided the two routes under pi-mcp-adapter on 2026-12-26 (D-PO-04). The rest was settled in the autonomous run and is in `tmp/plugin-options-questionable-decisions.md`.

#### Evidence

- `.planning/spikes/030-adapter-runtime-registration/README.md`: pi-mcp-adapter 7.0.1, run. "Point 9" names an item of its section "What a design must handle".
- `../01-saved-values-in-hooks-and-mcp-servers/01-UPSTREAM-PROBE.md`, section D2.

#### Decision index

- **D-PO5-01:** The route of each server.
- **D-PO5-02:** The command that prints a secret.
- **D-PO5-03:** Servers that are registered in memory.
- **D-PO5-04:** The names, hooks, and agents of such a server.
- **D-PO5-05:** Pi's built-in MCP.
- **D-PO5-06:** Secrets in tool results.

#### The route (D-PO5-01; OPTSEC-01, OPTSEC-02)

- A secret is what D-PO4-02 says: a value of an option that is declared as sensitive, or a value that comes from the secrets file.
- A server that names a secret in `env` or `headers` only keeps its entry in `mcp-adapter.json`, and each such field holds a command.
- A server that names a secret in any other field, such as `args`, `url`, or `command`, has no entry and is registered in memory, with all of its fields.
- A server that names no secret does not change.
- The route is judged anew at each stage and at each option sync (D-PO1-06), which runs before pi-mcp-adapter reads its file. So a server changes its route when an update makes an option sensitive or moves it to another field.
- The one judge of a server without a usable value stays `mcpOptionBlock`. A server whose secret is not set, not usable, or not readable is held back, or not registered, as Phase 1 to 4 report it. An empty text counts as no usable value for a field that holds a command, because the adapter refuses empty output.

#### The command (D-PO5-02)

- The field holds `!<node> <program> <argument>`. The program is one more entry of the extension, bundled in the package like `fork-child`. It reads the secrets file itself, builds the whole value of the field, `Bearer ` in front of a token included, and prints it.
- The argument names the plugin and holds the field's text with its references, encoded so that it needs no shell quotes. It holds no secret. So the entry stays the same when the value changes, and the server gets the new value at its next connect.
- The adapter expands nothing in the output, so the program fills the other references of the field too: options that are no secret, and Claude Code's variables with the rules and the deny-lists of the adapter's encoder (AVAR-05).
- `<node>` is the program that runs Pi when that is Node, and else `node` from PATH. Both paths are quoted for a POSIX shell and for Git Bash.
- The program prints nothing but the value. On any failure, it prints nothing, exits with a code, and the server fails to connect. It never writes a secret or a reason with a value to its error output.
- The adapter waits for the command at each connect, 10 seconds at most. The program must stay small, so that it loads fast.

#### Registration in memory (D-PO5-03; OPTSEC-01, OPTSEC-04)

- `pi-mcp-adapter:runtime-register:v1` at each `session_start` (point 1), in the main session and in a background child, for each enabled record. The project scope counts only when Pi trusts the project and the scope roots are distinct (point 6).
- No answer means that no adapter is loaded. The report is today's for a missing adapter (point 2). An answer that the name is taken is reported like a taken name in the file today.
- An old entry of ours in `mcp-adapter.json` goes away in the stage or the sync, before the adapter reads the file (point 4). The entry is the only thing that a user's edit could have changed, so an edited entry is kept, held back, and reported as today.
- At `resources_discover`, one wake call for each such server, all at once, with a wait of 10 seconds at most (point 7). Without it, the model may not know that the server exists. Claude Code connects its servers at the start too.
- Values are escaped with the adapter's encoder, or `env` goes in literally with `literalEnv: true` (point 14). An argument that would start with `~` stays refused, as today.
- `list`, `info`, `disable`, `enable`, `update`, `reinstall`, `uninstall`, and `reset` work from the install record and treat the server as any other. A change reaches a running session at the next `/reload`, as today.
- The document names what stays different: no direct tools, `alwaysLoad` has no effect, no project approval by the adapter, and a secret in `args` is in the machine's process list, as in Claude Code.

#### Names, hooks, and agents (D-PO5-04; OPTSEC-04)

- The server keeps today's key, `plugin_<p>_<s>_`. So `mcp_tool` hooks, an OAuth sign-in, and Claude Code's tool name in the proxy call go on.
- The tool has another name in Pi (`mcp__plugin_p_s___echo`). The hooks bridge gives hooks Claude Code's name for it, as it does for the tools of Pi's built-in MCP, so matchers and `if` rules fire. The rule is chosen for each server, because entries in the file keep today's names. The limits of a skill's `disallowed-tools` follow the same names.
- An agent's grant `mcp:<server>` for such a server makes pi-subagents refuse the whole agent (point 16). An agent that grants the whole server gets the server's own proxy tool, `mcp__<key>`. For an agent that grants single tools of it, no such grant exists, and the proxy tool would give it every tool of the server. So that grant is left out, and the agent's row reports it with a warning.
- The agent grants step at `session_start` keeps the forms right when a server changes its route.
- Names with a hash (point 18) and the setting `freezeDirectTools` (point 19) are documented limits.

#### Pi's built-in MCP (D-PO5-05; OPTSEC-03)

- The secret goes into the registration in memory, in every field, through the encoder that escapes what Pi expands (D-MB-14). Each extension in the same Pi process can read a registration. This is so for each value today.

#### Secrets in tool results (D-PO5-06; OPTST-04)

- An error text of a failed server can hold its secret, and Pi saves tool results in the session file (point 9). A handler of `tool_result` replaces each known secret by `[secret]` in the results of the proxy tools and of the tools of MCP servers, under both MCP implementations.
- Only secrets with 8 or more characters are replaced. A short one, such as a PIN, would damage normal text.
- The results of other tools stay as they are. A model that reads the secrets file with bash gets its text.
- `mcp.log`, npm's own logs, and the adapter's status screen are outside the reach of the extension. The document says so.

### Claude's Discretion

- Whether the hash in the adapter's cache gets a random part (point 11). It is worth it only when it is cheap.
- The wording of rows, notices, and documents.

### Deferred Ideas (OUT OF SCOPE)

- Direct tools for a server that is registered in memory. The adapter gives none.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
|----|-------------|------------------|
| OPTSEC-01 | Under pi-mcp-adapter, a server that names a sensitive option connects with the saved secret, and the model can call its tools: as the plugin's other tools for `env` or `headers`, through the proxy tool for `args` or `url` | "The program", "Registration in memory", "Order of events", probe 2 |
| OPTSEC-02 | The secret is not in Pi's process environment | Secrets stay out of `mcpValues` (Phase 4, A1). The program reads the file itself. Registration uses the event, not a variable |
| OPTSEC-03 | Under Pi's built-in MCP, such a server connects with the saved secret | "Pi's built-in MCP" |
| OPTSEC-04 | `list`, `info`, `disable`, `enable`, `update`, `uninstall` treat a server registered in memory as the others. An agent or a hook that names its tool works or is reported | "Readers of the entry", "Names", "Agents" |
| OPTST-04 | No command output, notification, error, or debug line shows a secret | "Redaction", probe 1. REQUIREMENTS maps this ID to Phase 4. Phase 5 adds the MCP part through D-PO5-06 |
</phase_requirements>

## Summary

Both routes work with the installed releases. For `env` and `headers`, the adapter runs a value that starts with `!` as a shell command at each connect, takes its trimmed output, and never caches or logs that output. For every other field, the event `pi-mcp-adapter:runtime-register:v1` gives the adapter a server without a file. The spike proved both. This research adds the parts around them: the program and its packaging, the names, the order of events, the redaction, and each reader that assumes an entry in the file.

Four findings change the shape of the plans. First, the program does not need Claude Code's expander: the stage can put the field into the argument as a list of finished segments. Second, an old entry of ours can block the registration or win over it, so "keep the edited entry" cannot work. Third, an in-memory server needs a rule of its own in each place that compares tool names, and that rule can only be chosen from a list of the servers registered in this session. Fourth, the redaction must cover `structuredContent` too, and the adapter saves large results in a temporary file before any handler can see them.

`[VERIFIED: codebase]` below means that the file was opened in this research and the behavior was read there. `[ASSUMED]` marks the rest.

**Primary recommendation:** Build one pure judge of the route in `domain/`, one small program that joins segments, and one session step that registers, retries, and wakes the in-memory servers. Give every reader of names the set of registered keys through a port.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
|------------|-------------|----------------|-----------|
| Route of a server | `domain/` (pure) | `bridges/mcp/` | Stage, sync, session step, and agent grants must give one answer |
| Command text of a field | `bridges/mcp/` (adapter encoder) | `domain/` (segments) | The encoder already owns what the adapter expands |
| Printing a secret | New entry file, outside Pi's process | `domain/option-values.ts` | It must load fast and import no Pi package |
| Registration, wake call | `platform/` (event client), `orchestrators/mcp/` (step) | `index.ts` (order) | Same split as `mcp-tool-call.ts` and `builtin-registration-step.ts` |
| Hook, `if`, and limit names | `domain/components/hooks/`, `bridges/hooks/` | `orchestrators/run-settings/` | One identity type serves all three |
| Agent grants | `bridges/agents/` | `orchestrators/mcp/agent-grants-step.ts` | The step decides when, the bridge edits the file |
| Redaction | `edge/` handler over a `shared/` leaf function | `index.ts`, child hooks | A Pi event handler. Hooks must not see the secret first |

## Project Constraints (from CLAUDE.md)

- Trace the callers before a function changes. Use CodeGraph first (`npx --no codegraph explore`).
- Each visible change ships with a cucumber scenario that fails without it. Load the `cucumber`, `typescript-style`, and `typescript-unit-tests` skills.
- Claude Code's behavior is the default (`claude-code-compat-research`). Only a recorded decision or a capability gap of Pi permits a difference. The milestone rules ask each phase to check its upstream points again.
- All writes are atomic (NFR-1). Writes stay inside the listed roots (NFR-10). No handler throws past a Pi event (NFR-2). Everything can be tried again (NFR-3). No Pi restart (NFR-2).
- No network in `list`, `search`, `info`, `uninstall`, `marketplace remove`, and a load without `autoapply` (NFR-5). The wake call starts plugin servers, and a remote server is then contacted. **NFR-5 needs a decision row for it** (see Open Questions, 4).
- Output goes through `shared/notification-dispatch.ts` only. No `process.stdout`, no `console` (IL-2).
- `npm run check` stays green, with 100% direct coverage for each source-test pair and fallow's limits: 20 cyclomatic, 15 cognitive.
- A new process start needs a file in the `child-process-chokepoint` exemptions. This phase starts none itself: the adapter does.
- Every plan summary has `## Threat Flags`. Comments cite decision IDs, never phase or plan numbers.
- A changed constraint of `.planning/PROJECT.md` gets the decision's ID in the constraint and the detail in the decision row.

## Standard Stack

No new package. `[VERIFIED: codebase]`

| Part | Version | Use |
|------|---------|-----|
| pi-mcp-adapter | 7.0.1, the floor (D-CPR-02) | `!<command>` values, `runtime-register:v1`, `runtime-tool-call:v1` |
| `@earendil-works/pi-coding-agent` | 1.11.0 | `session_start`, `resources_discover`, `tool_result`, `registerMcpServer` |
| pi-subagents | 0.91.0 | Agent grants in background children |

**Package Legitimacy Audit:** not needed. The phase installs nothing. Not used: `pi.registerMcpServer` under the adapter (same gaps as the event in the spike, but no `lifecycle`, `approveTools`, or `literalEnv`), and the raw field text in the argument (the program would need the expander, the deny-lists of the field, the plugin paths, and all option values).

## Question 1: The program

### How the adapter starts it

Source: `node_modules/.cache/optional-peers/node_modules/pi-mcp-adapter/utils.ts:230-263`. `[VERIFIED: that file:234-247]`

```ts
if (value.startsWith("!!")) return interpolateEnvVars(value.slice(1));
if (!value.startsWith("!")) return interpolateEnvVars(value);
// …
stdio: ["ignore", "pipe", "ignore"],
windowsHide: true,
// …
? spawnSync(value.slice(1), { ...options, shell: true })
: spawnSync(bash, ["-c", value.slice(1)], { ...options, shell: false });
```

| Point | Linux, macOS | Windows |
|-------|--------------|---------|
| Shell | `/bin/sh -c` | Git Bash with `-c`. It is searched in `%ProgramFiles%` and `%ProgramFiles(x86)%`, then through `where bash.exe`. **Without Git Bash: cmd.exe** |
| Folder, environment | Pi's own folder and all of `process.env`, `NODE_OPTIONS` included | the same |
| Limits | 10 seconds, 1 MiB, UTF-8, then `.trim()` | the same |
| Errors | `Failed to resolve <context>: command returned empty output`, `… command exited with code <N>` | the same |

- `spawnSync` blocks Pi while the command runs. Commands of one server run one after the other. So 10 fields cost 10 starts. `[VERIFIED: codebase]`
- stderr is discarded. The errors name only the server and the key. `[VERIFIED: codebase]`
- `.trim()` removes white space and line ends at both ends. A secret that starts or ends with a space reaches the server changed. This is a limit of the route (see Open Questions, 6).
- The Linux column was run by the spike and by probe 3. The Windows and macOS columns are read from the source and were **not run**. `[ASSUMED]` for their real behavior.

### How to encode it

The field holds `!<node> <program> <argument>`.

- **Argument:** base64url of a JSON text. It has only `[A-Za-z0-9_-]`, so no shell changes it. Probe 3 ran it.
- **Paths on Linux and macOS:** single quotes, with `'` written as `'\''`.
- **Paths on Windows:** double quotes and forward slashes. Git Bash and cmd.exe both accept that form for a path with spaces. `[ASSUMED]`: it needs a check on a Windows machine. A path with `$`, a backquote, or `%` cannot be written safely for both shells. Hold the server back then.
- cmd.exe takes 8,191 characters for one line `[ASSUMED]`. A header with a very long text can pass that limit.
- The adapter does not expand `${NAME}` inside a command text. The shell does, so quote every path.

**Content of the argument.** Use finished segments, not the field's raw text. The stage already turns each field into segments: text, or a reference with a fallback (`domain/claude-mcp-variables.ts`). Add a third kind for a secret. The JSON then holds:

- `file`: the absolute path of the secrets file, and the path of the user scope's `claude-plugins.json`, because D-PO4-02 lets a secret stand there too (A3)
- `plugin`: `<plugin>@<marketplace>`
- `options`: for each secret key in the field, the part of its declaration that `savedSecretText` needs (A2)
- `parts`: `{ text }`, `{ env, fallback }`, or `{ secret }`

The program joins the parts. For `env`, it takes `process.env[name]`, else the fallback, else an empty text. That is right, because the adapter passes all of Pi's environment to the command, the option variables of non-secret options and `CLAUDE_PROJECT_DIR` included. The stage has applied the deny-lists of AVAR-05 already, so a withheld name never becomes an `env` part. And the entry stays the same when a value changes.

**`${NAME}` inside a secret.** Claude Code reads a saved value a second time and fills `${NAME}` in it. `[VERIFIED: 01-UPSTREAM-PROBE.md, section D2]` D-PO1-05 follows that with `fillOptionValue`. Do the same for a secret, in the program, in the registered definition, and in the built-in route. The probe used an option that was not sensitive, so check one sensitive value once more. `fillOptionValue` stands in `domain/claude-mcp-variables.ts`, which reaches typebox through `user-config.ts`. Move it with the deny-list tests into a leaf module that imports only `claude-credential-denylist.ts`.

### Which program runs it

- Pi's released binary is made with `bun build --compile`. There `process.execPath` is `pi` itself, which cannot run a script file. `[VERIFIED: codebase]` (`dist/config.js:18-20` of Pi)
- Use `process.execPath` when `process.versions.bun` is undefined, and else `node`. A test can pass both facts as parameters. A name check of `execPath` is not needed.
- A user of the binary may have no Node on `PATH`. Then the command exits with 127 and the server fails to connect. Say so in the document. Our stage can look for `node` on `PATH` and give a notice, but that is an extra (Open Questions, 5).
- The path of Node changes with a version manager. The sync must write the command again when it differs (see Question 4).

### Path in a checkout and in the package

- Checkout: `extensions/pi-claude-marketplace/<program>.ts`. Node runs it by type stripping. Package: a plain bundle.
- `[VERIFIED: scripts/build-package.mjs:39]` `const entries = ["index", "fork-child", "child-hooks"];`
- The build makes two files for each entry. The `.js` file is a loader for Pi: it imports the packages that Pi provides. The program runs outside Pi, so it must be the self-contained `.cjs` file.
- The build changes `new URL("<path>.ts", import.meta.url)` only for a name in `entries`, and it writes `./<entry>.js`. Any other `import.meta` fails the build.

Work in `build-package.mjs`: add a second list, `programs`, for example `["print-option"]`. Bundle each with the same esbuild settings, write only `<program>.cjs`, and fail when an import is neither a Node module nor bundled. Make `entryUrls` write `./<program>.cjs` for these names, and add their inputs to `licenseNotices`.

Work in `test/e2e/packaged-extension.test.ts`: run the packed `.cjs` with `process.execPath`, a secrets file in the temporary folder, and one argument, and compare the exact output. The list of the package's root files stays the same, because the program is below `extensions/`.

Work in `.fallowrc.json` and `rule-packs/architecture.json`:

- A new zone for the program file with `allow: ["domain", "shared"]`. The zone that names it by URL (`bridges-mcp` or `orchestrators`) needs an edge to it, as `orchestrators` has to `fork-child`.
- `no-stdio` bans `process.stdout.*` in the whole extension and has no `exclude`. `[VERIFIED: rule-packs/architecture.json:7-12]` `"callees": ["process.stdout.*", "process.stderr.*"]`. **Write with `writeSync(1, …)` of `node:fs`.** It needs no exemption, and it is safe before `process.exitCode` ends the process on a pipe. Record it in the decision row, because IL-2 forbids the act and not only the call. A value over the pipe's size needs a loop over the count that `writeSync` returns.

### Smallest set of modules

| Module | Can the program import it? |
|--------|---------------------------|
| `domain/option-values.ts` | Yes. It imports only `shared/option-remedies.ts`, which imports nothing |
| `domain/user-config.ts` | No. It loads typebox: 40 ms and 480 KB instead of 22 ms |
| `persistence/config-io.ts`, `saved-options.ts` | No. typebox |
| `persistence/locations.ts` | No. It reaches `platform/pi-api.ts` and so the Pi package. Pass the path in the argument |
| `persistence/secrets-io.ts` (Phase 4, A2) | Only if it has no typebox. By the plan it uses the config reader's style, so expect No |

So the program has a small reader of its own: `JSON.parse`, own properties only, a string test, then `savedSecretText` and `fillOptionValue`. A missing file, a wrong shape, a missing key, or an empty joined text ends with exit code 1 and no output. Give one code for every failure. The adapter shows the code, and different codes help nobody who cannot read the source.

**Start time** (probe 3, run: Node 24.24.0, median of 15): `node -e 0` 22 ms. Small bundled `.cjs` 22 ms. Bundle with typebox 40 ms. Small `.ts` in a checkout 54 ms. `.ts` with `persistence/` imports 194 ms. So each field costs about 25 ms at each connect on this machine, far below the 10 seconds.

## Question 2: Fields that run a command

| Field | Runs `!` | Source in the adapter |
|-------|----------|----------------------|
| `env` of a stdio server | Yes | `server-manager.ts:2267` |
| `headers` without OAuth | Yes | `server-manager.ts:1704` |
| `headers` with OAuth | Yes, once for each step of the sign-in | `mcp-auth-fetch.ts:12-36` |
| `bearerToken` | Yes, with a 5 minute memory of its own | `server-manager.ts:1712` |
| `oauth.clientSecret` | Yes | `mcp-oauth-provider.ts:421`, `mcp-auth-flow.ts:208` |
| `args`, `command`, `url`, `cwd` | No | the same files |

We write only the first three. Claude Code's plugin servers expand options in `command`, `args`, `env`, `url`, and `headers`, so no other field can hold one. `[VERIFIED: codebase]` (`bridges/mcp/substitute.ts`, `writtenField`)

- **Failure:** the connect fails, and the server goes into a pause of 60 seconds. With OAuth, the text is only "Failed to resolve OAuth HTTP headers".
- **Output kept anywhere:** no. The cache hash covers the command's text (`metadata-cache.ts:143-178`), the spike found no file with the output, and no log line holds it.
- **Side effect:** `literalEnv: true` turns the command off. We never write it into an entry, and `config.ts:1113` lists it as a field that a user can add. Do not carry it over.
- **Approval:** the adapter's approval of a project server is a hash of the whole definition (`project-server-trust.ts:99`). A new Node path or program path in a project entry asks the user again.

## Question 3: Names

Key `plugin_p_s_`, tool `echo`:

| | Entry in the file | Registered in memory |
|---|---|---|
| Name of the tool in Pi | `mcp__plugin_p_s__echo` | `mcp__plugin_p_s___echo` (three underscores) |
| `-` in plugin or server name | kept | folded to `_` |
| Direct tools at the start | yes, by `directTools` | never |
| Loaded through `tool_search` | yes | yes, with the name above |
| Call through `mcp` with Claude Code's name | works | works |
| Server's own proxy | `mcp__plugin_p_s_` | the same |
| Event for a proxy call | proxy first, then the nested tool | the same, with the nested name above |
| `mcp_tool` hook | by key | by key, the same |
| Agent grant `mcp:<key>` | works in a background child | pi-subagents refuses the agent |
| Names over 59 characters | hash | another hash |

`[VERIFIED: pi-mcp-adapter/deferred-tool-surface.ts:28]` ``return `mcp__${formatServerNamespace(serverName)}__${toolName}`.replace(/[^A-Za-z0-9_]/g, "_");``
`[VERIFIED: extensions/pi-claude-marketplace/domain/name.ts:721-723]` ``return `${claudeMcpServerName(plugin, server)}_`;``

`hookMcpServerKey` and `proxyPassesLimit` work by key and stay as they are. **The name alone does not tell the route.** An entry in the file with a tool named `_echo` gives the same Pi name as an in-memory `echo`. So a function that guesses from three underscores is wrong. Keep the **set of keys that this session registered** and pass it as a port.

Each function of ours that must know:

| Function | File | Today with an in-memory server | Change |
|----------|------|-------------------------------|--------|
| `createHookToolView().identify` | `bridges/hooks/mcp-tool-view.ts:175` | No server found | Take the port. Give the identity a new member, for example `runtimeServer: <key>` |
| `McpToolIdentity`, `toolLiteralNames`, `serverPrefixNames`, `claudeFormToolName`, `recoverAdapterToolName` | `domain/components/hooks/builtin-mcp-tool-names.ts` | Exact matcher and `if` do not fire. A prefix fires only by luck | A third arm beside `builtinServer`. For a literal `mcp__<S>__<T>`, compute the adapter's in-memory name and compare. For a prefix, compare `<S>` with the key without its last `_` |
| `isMcpProxyToolName` | the same file, 118 | Says no when the namespace holds `__`, so when a server's name ends in `_` or `.` | Ask the port too |
| `toolEventView`, `adapterResultToolName` | `bridges/hooks/dispatch.ts` (1677, 1936-1992) | The recovered name from `details` is Claude Code's form. That is right | No change of the rule, but a test: `details.server` is the key |
| `HookToolView` users for `if` | `bridges/hooks/if-field/index.ts:642-645` | As the matcher | Follows the identity |
| `findMcpServer`, `adapterServes` | `bridges/hooks/mcp-server-table.ts:90` | Works by its prefix rule unless the key has a `-` | Use the identity's key first |
| `mcpLimitNames`, `directMcpRefusal` | `orchestrators/run-settings/mcp-limits.ts` (92, 285) | **A limit on one tool is passed by a tool that `tool_search` loaded.** A limit on the whole server is passed when the key has a `-` | Follows the identity. This is a safety gap, so it needs its own test |
| `mcpEntry`, `perToolMcpName`, `runsMcpTools` | `bridges/agents/convert.ts` (1105-1116) | See "Agents" | See "Agents" |
| `toolFields` | `domain/fork-agent.ts:157-168` | `mcp:` goes into `mcpDirectTools`, and `mcp__…` stays a tool | None, but a test for a forked skill with such an agent |

**Children.** A background child loads this extension and the adapter, so it registers again, with its own set. A foreground child has no MCP at all, today and after this phase. The fork child judges calls with the limits and gets the port too.

**Agents.** Facts: the grant `mcp:<key>` makes pi-subagents refuse the whole agent. `mcp__<key>` works in a background child when the server was woken there. `[VERIFIED: spike 030]`

- The index stores one frontmatter block for each implementation, and the rewrite looks for the stored block byte for byte.
- **Use one stored adapter form and one pure function** that turns it into the file's block for a given set of in-memory keys. Store that set in the row (a new optional member). A third stored form would need a new schema for a fact that can change at every sync.
- In that function: `mcp:<key>` becomes `mcp__<key>`. `mcp:<key>/<tool>` is left out with a warning.
- `runsMcpTools` tests `name.startsWith("mcp:")`. It must also accept the proxy grant, or the agent loses `async: true` and then runs in the foreground, where it has no MCP. `[VERIFIED: extensions/pi-claude-marketplace/bridges/agents/convert.ts:1116]` `return toolsResult.mapped.some((name) => name.startsWith("mcp:"));`
- **A denied single tool cannot be enforced behind the proxy grant.** `excludeTools` hides a tool by its name in the child, and the proxy reaches all tools of the server. So an agent that grants the server and denies one tool of it must not get `mcp__<key>`. Leave the grant out and warn. The same holds for an agent with no `tools` line and a denied tool, which also has the gateway `mcp`. That case exists today for entries in the file (`agent-grants.feature`), so leave it as it is.
- When no grant is left, keep the rule of today for an agent whose tools map to nothing (GRANTFORMGAP-01). The names in `excludeTools` must follow the in-memory form for such a server.

## Question 4: Order of events

### At the start and at `/reload`

1. `session_shutdown` (only `/reload`, `/new`, resume, fork). Our option sync writes both scopes. The adapter drops all registrations.
2. Factories. Ours waits for the option sync of the **user scope**. The adapter reads both files into its early config, in load order.
3. `session_start`. Ours: variables, then the sync of both scopes, then `materializeMcpSession` (built-in registration, then agent grants). The adapter: reads the files again and builds its state.
4. `resources_discover`. Pi waits for it before the first turn. `loadReconcile`, `refreshMcpServers`, `resyncBuiltinRegistrations`, `PATH`, option values, and last `runLateSessionStart`.

`[VERIFIED: extensions/pi-claude-marketplace/index.ts:535-617, 671-749]` for our part, and `[VERIFIED: codebase]` for Pi and the adapter.

Where the new parts go:

- **Registration:** a step of `materializeMcpSession`, after the built-in step and **before** the agent grants step, so the grants know the keys. It returns at once under Pi's built-in MCP.
- **Second pass:** after `resyncBuiltinRegistrations`, for servers that `autoapply` changed and for a retry.
- **Wake call:** right after the second pass, and **before** `runLateSessionStart`. The MCP tool hooks of `/new` run there and need the server.
- The agent grants step skips a background child. That is right: the file is already in the form that the main session wrote.

### What an old entry does

`[VERIFIED: pi-mcp-adapter/index.ts:1197-1200]`

```ts
const effective = state?.config ?? earlyConfig;
if (runtimeServers.has(name) || Object.hasOwn(effective.mcpServers, name)) {
  throw new Error(`MCP server "${name}" is already registered`);
}
```

- An entry in the **user** file blocks the registration.
- An entry in the **project** file is left out of the early config. Then the answer is `ok`, and the configured entry wins later without a word.
- `disabled: true` does not help. A disabled entry blocks and wins in the same way.
- When the adapter loads first and a user put a value into the secrets file by hand, the early config still has the old entry at a fresh start. The sync removes it from the file, but the early config was read before. So `already registered` can be out of date. **Retry in the second pass**, when the adapter's state holds the file as it is now. `[ASSUMED]` that the retry then works. The conformance test must show it.
- The same plugin in both scopes gives the same key. The user's entry then blocks an in-memory server of the project (see Contradictions, 11).

### Cost of the wake call (probe 2, run: real Pi, empty cache, all calls at once)

| Servers | `resources_discover` waits |
|---------|---------------------------|
| 1 healthy | 357 ms |
| 5 healthy | 403 ms |
| 1 that needs 3 seconds to start | 3,351 ms |
| 1 that exits, 1 with no such command, 1 with nothing listening | about 336 ms each, answer `server_backoff` |
| 1 that never answers | 10,003 ms, our limit. The first turn came at 10.8 seconds |

- The adapter gives up on the silent server after 60 seconds by itself. Our limit does not stop it.
- Make the call with `callMcpTool` in `platform/mcp-tool-call.ts` and a tool name that cannot exist. A healthy server answers `tool_not_found`. Treat each answer as "awake or known".
- Each `/reload`, `/new`, and background child pays the cost again. A child that never uses the server pays too (Open Questions, 7).
- Pi has no abort for the handler. Clear our timer when the calls end.

## Question 5: Redaction of `tool_result`

### Does Pi save the result after the handlers?

Yes. Probe 1 ran real Pi 1.11.0 with the adapter, a dummy secret, and a handler that waited 400 ms and then read the session file:

| | Without the handler | With the handler |
|---|---|---|
| Result in the session file when the handler starts (9 events) | not there | not there |
| Result in the session file after 400 ms in the handler | not there | not there |
| Secret in the session file at the end | **yes** | no, `[secret]` stands there |
| Secret in Pi's JSON output | **yes** | no |
| Secret in `tool_execution_end` or `message_end` | **yes** | no |
| Secret in `<tmp>/pi-mcp-output-*/` | yes, for a large result | **still yes** |

By the source, `finalizeExecutedToolCall` runs the handlers, then sends the event, then the message goes to the session.

### Fields and order

- Text is in **three** fields: `content[].text`, `details` (`mcpResult`, `error`), and `structuredContent`. CONTEXT and the spike name two. A `content` part of type `resource` holds text in `resource.text` and `resource.uri`, so walk every string.
- Pi drops `structuredContent` when a handler returns `content` without it. Return all changed fields together. Pi's own comment says it: "Handlers that redact `content` should also replace this" (`types.d.ts:1044-1048`).
- One proxy call makes two events: the nested tool first, then the outer proxy. The outer one already has the clean text. Handle both, because a gateway error has only the outer one.
- Pi runs handlers in load order and then in order of registration. Each sees the changes of the one before.

**Place:** register the handler **before** `registerHooksBridge`. Then `PostToolUse` hooks, their saved output, and `additionalContext` get the clean text. A hook of the plugin that owns the secret has it in its environment and can print it into the context. Phase 4 keeps command output of hooks as it is (A4), so no second pass is needed for that. Say so in the plan and do not grow the scope.

The adapter's own handler sets only `isError`. Its order does not matter.

**Where it runs:** the main session and a background child, which loads `index.ts`. A foreground child has no MCP, so `child-hooks.ts` needs nothing.

### Which calls

A result counts when the tool is a proxy (`isMcpProxyToolName`, plus the port), when its name starts with `mcp__`, or, under Pi's built-in MCP, when `identify` finds a server. A tool with the adapter's prefix setting `none` or `short` has another name. Use the source test of `isAdapterTool` in `mcp-limits.ts` for it. For Pi's own `tool_search` and code mode under the built-in MCP, the nested call has an event of its own. `[ASSUMED]`

### Speed

- Collect the secrets of all enabled plugins once for each load, and again after `configure`. Keep only texts of 8 or more characters, longest first.
- For each string: test `includes` first. Return `undefined` when nothing changed. Then Pi keeps the result without a copy.
- The adapter cuts text to about 50 KiB (probe: 53,104 bytes for a 400 KB answer), so the walk is small. Results of the built-in MCP can be larger. `includes` over a few MB takes a few milliseconds. `[ASSUMED]`
- Compare three spellings of each secret: as it is, as JSON writes it (`JSON.stringify(s).slice(1, -1)`), and `encodeURIComponent(s)`. The second is for `details` texts that hold JSON, the third for a URL in an error. Remove equal spellings.
- Skip binary parts (`data` of an image).

### What stays outside

The adapter's file for a large result, `mcp.log`, npm's logs, the adapter's status screen and sign-in messages, messages of its background tasks (`task-jobs.ts:384`), and Pi's error output. CONTEXT names three of them. The document must name the large result file and the background tasks too.

## Question 6: Readers of the entry

These are all users of `mcpAdapterJsonPath`: `stage.ts`, `unstage.ts`, `reconcile/option-withhold.ts`, `prune-rollback.ts:436`, and `reset/sweep.ts:411,430`. `[VERIFIED: codebase]` All others work from the record.

| Reader | Today without an entry | What it must do |
|--------|------------------------|-----------------|
| Stage: `prepareStageMcpServers` (`stage.ts:543`) | Writes every server | Split by route. An in-memory server is still checked for a key collision, a taken name, and held-back options, and it is still in `stagedNames` and `recorded`. Its old entry goes, and the user's fields go into `serverChoices` |
| Stage: the no-op at `newKeys.length === 0 && ours is empty` | Correct for a plugin with no servers | Also skip the write when all servers are in memory and nothing of ours is in the file. Else the file is made for nothing |
| `StagedMcpRecord.targetPath` | Always the file | Make it optional or name the route. No reader uses it for more than the record |
| `recorded` to `resources.mcpServers` | Declared names | Keep all servers in it. `info`, `list`, `mcp-verdict.ts:85`, and the hooks' server table read it |
| Unstage: `unstageMcpServers` | No entry, no write, and `removedNames` is empty | Correct for the file. But `droppedMcpServers` (`marketplace/shared.ts`) then leaves the server out of `dropped.mcpServers` |
| `foldUnstageNotices` | Drops notices only for removed entries | A held-back in-memory server keeps a notice that is no longer true. Take the record's in-memory names as dropped too |
| `uninstall`, `disable`, `update`, `reinstall`, `enable` | Through stage and unstage | Nothing more. The registration ends at the next `/reload` |
| `reset` (`sweep.ts`) | Removes marked entries | Nothing. Test that a scope with only in-memory servers and no file sweeps clean |
| `list`, verdicts (`mcp-verdict-read.ts`, `recorded-servers.ts`) | From the record | Nothing |
| `info` status (`info-mcp-status.ts`, `platform/mcp-status.ts`) | The adapter's snapshot lists `state.config.mcpServers`, and a registration goes into that map | Nothing. The states `connected`, `cached`, `not connected`, and `failed` are right. A server that was refused reads `not loaded`. Test it |
| Option sync: `syncScope` (`option-withhold.ts:93-99`) | **Returns when the file does not exist** | Must still run when a server changes its route to the file, or has a command to write again |
| Option sync: `syncWithheldOptionServers` (`bridges/mcp/option-withhold.ts`) | Changes `disabled`, `withheld`, and `auth` of entries that exist | New: remove an entry, create one, and write a command again. Creating needs the full stamp of the stage (`stampServers`). Move the shared part out of `stage.ts` rather than copy it |
| `namesUnusableOption` (`bridges/mcp/option-withhold.ts`) | Looks for the option variable in the entry's text | Judge from the declared config, not from the entry's text. A command holds no variable name |
| `oauthAnswer`, `authLeftOut` (`adapter-entry.ts`) | Looks at the header's text in the entry | Judge from segments. The entry shows only a command, and an empty `Authorization` cannot occur, because an empty output fails |
| `syncPluginOptionServers` (`configure`) | Notices only when the file can be read and `synced` is defined | Give the notice for in-memory servers also when there is no file |
| `optionBlockedNotice` | `file: "mcp-adapter.json"` is fixed | The member must not name a file that has no entry. Make `file` optional, or drop it from the text for this route. It is in the JSON output document, so update that |
| `/claude:plugin apply` | Its MCP step is the sync | As the sync. In the running session, it can also run the second pass of the registration. CONTEXT says `/reload`, so leave it |

`[VERIFIED: extensions/pi-claude-marketplace/bridges/mcp/option-blocked-notice.ts:30]` `file: "mcp-adapter.json",`

## Question 7: What a scenario can prove

The suite runs with two profiles, `adapter` and `builtin`. Stub servers, a scripted model, and pi-subagents are there.

| Behavior | Provable today | With |
|----------|----------------|------|
| A stdio server gets a secret in `env` | Yes | Stub that puts `STUB_TAG` into its answer (`saved-options.feature`) |
| A remote server gets `Bearer <secret>` | Yes | "every request that the http mcp server … receives has these headers" |
| A server gets a secret in `args` or `url` | Yes | "the stub mcp server … starts with these plugin arguments", and the stub's address in the option |
| The entry holds a command, or no entry exists | Mostly | "the mcp-adapter.json entry … is this" compares exact text. It needs a **token for the Node path, the program path, and the decoded argument** |
| No entry after a route change by `update` and by a hand edit | Yes | The same step in its negative form |
| Hook matcher and `if` fire. Limits refuse | Yes | Hook recorder, `mcp-tool-hooks.steps.ts`, skill limits |
| `mcp_tool` hook calls the server | Yes | `features/hook/mcp-tool-hooks.feature` |
| Agent runs with `mcp__<key>` in a background child | Yes | `real-subagent-child.ts`, "pi runs with the scripted model, pi-subagents, and the mcp implementation" |
| The adapter loads first or last | Yes | "loads pi-mcp-adapter first" |
| The secret is not in the environment of bash, a hook, or another server | Yes | Plan 04-08 adds the search of Pi's environment and of all files (A5). `STUB_TAG_FROM` shows another server's view |
| Built-in MCP connects | Yes | `builtin-options.feature`, "pi holds these whole mcp server configs" |
| The model is told of the server in the first turn, with an empty cache | Yes | "the model call 1 is offered the tool" |

**What the harness lacks:**

1. A stub that answers `401` with its own URL, or that fails and prints its environment, for the redaction. `mcp-server-http.ts` and `mcp-stub-server.ts` need one more behavior each.
2. A step that searches the saved session file for a text. `features/lib/saved-sessions.ts` finds the file. Plan 04-08 may add the search (A5).
3. A step that reads the command of an entry in decoded form.
4. A stub that starts slowly or never answers. A scenario with a 10 second wait costs time, so prove the limit in a unit test with a fake clock and one slow stub (1 second) in a scenario.
5. A Pi whose runtime is Bun. Not available. Unit test only.
6. Windows and macOS. CI runs Linux only.

Integration tests, because they run the peer's own code:

- `mcp-runtime-register-conformance.test.ts`, after the model of `mcp-tool-call-conformance.test.ts`: the answer for `ok`, for a taken name, for no adapter, the retry, and the names of the tools.
- One in `mcp-adapter-entry-conformance.test.ts`: the adapter runs our command text and gets the value.
- One in `agents-adapter-grant-conformance.test.ts`: `mcp__<key>` is accepted and `mcp:<key>` is refused.

## Question 8: Contradictions and gaps in 05-CONTEXT.md

| # | CONTEXT says | Finding | Recommendation |
|---|--------------|---------|----------------|
| 1 | An edited entry of an in-memory server "is kept, held back, and reported" | A kept entry blocks the registration (user scope) or wins (project scope). The server then never runs | Always remove our marked entry. Keep the user's fields in the store `_piClaudeMarketplace.serverChoices` (D-08-02), merge the carried fields into the registered definition, `disabled` included, and report only fields that cannot be carried |
| 2 | The argument "holds the field's text with its references", and the program fills them with "the rules and the deny-lists" | The program would need the expander, the paths, and the options | Put finished segments into the argument. The stage applies the rules. The result is the same |
| 3 | The program "reads the secrets file itself" | D-PO4-02: a value of a sensitive option can also stand in `claude-plugins.json` | The program reads both. The secrets file wins |
| 4 | The redaction covers "the results" | Three fields, and a large result is in a temporary file before the handler runs | Cover `content`, `details`, and `structuredContent`. Name the file in the document |
| 5 | "`<node>` … quoted for a POSIX shell and for Git Bash" | Without Git Bash, Windows uses cmd.exe | Use double quotes and forward slashes on Windows |
| 6 | "The program prints nothing but the value" | The rule pack bans `process.stdout` with no exemption, and IL-2 has no exception | `writeSync(1, …)`, and one sentence in the decision row |
| 7 | An empty text is no usable value for a command field | The adapter trims, so white space alone is empty too. And an optional secret that is not set is no secret: Claude Code gives the server an empty text (upstream probe, D2) | A field gets a command only when it names a secret that **has** a value. An optional one with no value stays an empty text, as today, and the entry has no command for it. The program exits with 1 when a secret of its argument is gone or empty |
| 8 | The route is judged at "each option sync" | The sync does nothing in a background child (D-MB-12) and returns when there is no file | Let the child register from the record only, and skip a key that an entry holds. Remove the early return |
| 9 | An agent that grants the whole server gets `mcp__<key>` | With a denied tool of that server, the proxy still reaches it | Leave the grant out and warn |
| 10 | Limits "follow the same names" | Today a loaded in-memory tool passes a one-tool limit | Treat it as a security item with its own test, in the same plan as the registration or before it |
| 11 | Nothing on the same plugin in both scopes | The key is the same. A user entry blocks a project's in-memory server. A project entry wins over a user's registration | The project's record decides, as today. Register only one server for each key. When a user entry blocks a project server, report it as a taken name and document it |
| 12 | "`args`, `url`, or `command`" | ROADMAP and REQUIREMENTS say only `args` and `url` | CONTEXT is right. Correct the two texts in the document plan |
| 13 | "An argument that would start with `~` stays refused" | `leadingHomeFeature` reads the declared text. A secret `~/x` in `args` is seen only by the home path check of `mcpOptionBlock` | Give that check the secrets too. The reason text must not show the value |
| 14 | The entry "stays the same when the value changes" | True, but not when Node or the package moves | The sync writes the command again when it differs. A project entry then needs the adapter's approval again. Document it |
| 15 | `OPTST-04` belongs to this phase | REQUIREMENTS maps it to Phase 4 | List it as a partial requirement in the plans, and leave the table as it is until the phase ends |

## Architecture Patterns

### Data flow

```text
record (state.json) + saved values + secrets file (Phase 4)
   v
mcpOptionBlock -- blocked --> held back / not registered + notice
   v usable
serverRoute (domain, pure)
   |- no secret ------------> entry as today ------------------------+
   |- env/headers only -----> entry with "!node program argument"    |
   |                            at each connect: adapter -> shell ->  |
   |                            program reads the secrets file ------+--> MCP server
   |- any other field ------> no entry, user's fields kept           |       |
        session_start: runtime-register:v1 --> set of keys --> names |       | result
        resources_discover: retry, wake call ------------------------+       v
                                      redaction -> hooks -> skill read -> session file, model
Pi's built-in MCP: record + values + secrets -> registerMcpServer (memory), no route
```

### Recommended files

```text
extensions/pi-claude-marketplace/
  print-option.ts                          # the program (new zone)
  domain/secret-field.ts                   # segments <-> argument, join (no typebox)
  domain/mcp-secret-route.ts               # serverRoute()
  bridges/mcp/secret-command.ts            # quotes, runtime, program path
  bridges/mcp/runtime-definition.ts        # definition for the event
  platform/mcp-runtime-register.ts         # client of the event
  orchestrators/mcp/runtime-registration-step.ts  # register, retry, wake
  shared/redact-secrets.ts                 # pure walk over a result
  edge/secret-results.ts                   # tool_result handler
```

**Patterns to follow:** copy `platform/mcp-tool-call.ts` for the event client (channel and version as literals there only, the answer checked with a schema, a code and never the peer's text leaves the module). Copy `builtin-registration-step.ts` for the session step (user scope first, project scope only when trusted and distinct, one failure stops no other record, nothing throws).

### Anti-patterns

- Setting a process variable for a secret, also for a moment.
- Guessing the route from a tool's name.
- Reading the route from the file. The record and the options decide.
- Telling a user "connected" because the event answered `ok`.
- Putting the text of an adapter error into a notice or a debug line. It can quote the URL.

## Pi's built-in MCP (D-PO5-05)

- `recordRegistrations` in `builtin-registration-step.ts` resolves the options for each session, and `builtinServerConfig` encodes them (D-MB-14). A secret is missing there only because `mcpValues` leaves it out (A1).
- **Do not put secrets into `mcpValues` in general.** The option variables and the adapter's encoder read that map. Make the values for this step from `values` in the registration context only.
- `skipCause` logs keys and reasons, no values. Keep that.
- `withoutLongMcpValues` applies to secrets too.
- The block reason `secret` of Phase 4 must go away for both implementations. It has a notice text, a catalog block, and a scenario (A6).

## Don't Hand-Roll

| Problem | Do not build | Use |
|---------|--------------|-----|
| Expansion of a field | A second expander in the program | `expandClaudeValue` and its segments at the stage |
| Escapes for the adapter | A new escape for the definition | `serializeLiteral` for `args`, `url`, `headers`, and `command`. For `env`, `literalEnv: true`, or the same encoder for all fields. One way for all fields is simpler: use the encoder |
| Rules for a value's type | A new check | `savedSecretText` (A2) |
| Atomic writes and locks | Own code | `atomicWriteJson`, `withLockedStateTransaction` |
| Keeping the user's fields | A new store | `serverChoices` in `adapter-doc.ts` |
| Time limit of the wake call | A bare `setTimeout` race | `withHookDeadline`, or the same shape with a cleared timer |
| Tool call to wake a server | Another event | `callMcpTool` |

## Common Pitfalls

| # | What goes wrong | Why | How to avoid it |
|---|-----------------|-----|-----------------|
| 1 | The event answers `ok`, and the server runs without the secret or never | An old entry of ours blocks or wins, also when it is disabled | Remove it in the stage and the sync. Skip a key that an entry holds. Retry in the second pass |
| 2 | The program runs in the checkout and not in the package | The build changes only known names, and the `.js` stub needs Pi's packages | A list of programs in the build, and an e2e run of the packed `.cjs` with plain Node |
| 3 | The command starts a second `pi`, and its help text becomes the "secret" | Under the released binary, `process.execPath` is `pi` | Test for Bun first, and then use `node` |
| 4 | A server gets `Bearer` and nothing else | The secret was deleted after the last sync | The program prints nothing and exits with 1 when a secret is missing or empty |
| 5 | `disallowed-tools: mcp__plugin_p_s__echo` lets `mcp__plugin_p_s___echo` pass | The limit compares names of the other route | Land the limits before the registration |
| 6 | pi-subagents refuses the whole agent | A stale `mcp:<key>`, for example after a value moved into the secrets file | Run the grants step after the registration, with the keys that the records want, not those that the adapter accepted |
| 7 | A short secret can be guessed from `<agent dir>/mcp-cache.json` | Its SHA-256 covers `args` and `url` | Open Questions, 1 |
| 8 | Each load rewrites `mcp-adapter.json`, and a project asks for approval again | Stage and sync write different bytes | One function makes the entry for both, and a unit test compares the bytes |

## Code Examples

### The join in the program

```ts
// Part = { text } | { env, fallback? } | { secret }. Names are free.
function joined(parts: readonly Part[], secretOf: (key: string) => string | undefined): string | undefined {
  const texts = parts.map((part) => {
    if ("text" in part) return part.text;
    if ("env" in part) return process.env[part.env] ?? part.fallback ?? "";
    return secretOf(part.secret) || undefined; // missing or empty: exit code 1
  });
  return texts.includes(undefined) ? undefined : texts.join("");
}
```

The `??` follows `domain/claude-mcp-variables.ts:605`: a variable that is set and empty does not take the fallback. The call of `fillOptionValue` on the secret is left out here.

## Pieces of work that can be built apart

| Piece | Content | Needs | Files that others touch too |
|-------|---------|-------|-----------------------------|
| A | Segment kind `secret`, `domain/secret-field.ts`, the program, build script, e2e test, fallow zone | Phase 4 | `domain/claude-mcp-variables.ts` |
| B | `serverRoute`, commands in the entry for stage and sync, OAuth rule, conformance of the command | A | `stage.ts`, `option-withhold.ts` (both) |
| C | Client of the register event with its conformance test | none | none |
| D | Names: identity arm, `identify` port, `if`, limits, server table, proxy test | none, a fake set of keys is enough | `mcp-tool-view.ts` |
| E | Session step: definitions, register, retry, wake, reports. Stage and sync drop entries | B, C, **D first** | `index.ts`, `session-materialize.ts`, `stage.ts` |
| F | Agent grants for in-memory keys | the keys' port of D, then E for scenarios | `convert.ts`, agents index |
| G | Secrets under Pi's built-in MCP | Phase 4 | `builtin-registration-step.ts` |
| H | Redaction leaf and handler | Phase 4 for the secrets | `index.ts` |
| I | Notices, `dropped` names, `info` tests, route changes by `update`, `enable`, `reset` | E | `marketplace/shared.ts` |
| J | Documents, output catalog, JSON document, decision rows, `STACK.md`, `ARCHITECTURE.md` | all | |

Suggested waves: (A, C, D, G, H), then (B), then (E), then (F, I), then (J). G alone gives a working feature for one implementation, so it is a good first slice. The notice of Phase 4 changes in G (built-in), B (`env`, `headers`), and E (the rest). Its reason `secret` goes away in E.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | Phase 4 puts a secret in `values` and `sensitive`, never in `mcpValues`, and `isServerSecret(options, key)` tells it (04-01, 04-03) | Route, built-in MCP | The judge needs another source |
| A2 | Phase 4 has `savedSecretText(key, option, value)` in `domain/option-values.ts` without typebox, and `loadSecretsFile` in `persistence/secrets-io.ts` (04-03) | The program | The program needs its own type rule |
| A3 | The file is `<user scope root>/claude-plugins.secrets.json` with `{ "pluginSecrets": { "<plugin>@<marketplace>": { … } } }`, and it wins over `claude-plugins.json` (04-CONTEXT, 04-03) | The program | Wrong reader |
| A4 | Hook output is not redacted in Phase 4 | Redaction | A second pass after the hooks may be wanted |
| A5 | Plan 04-08 adds steps that search Pi's environment, all files, the session file, and the debug log for a text | Question 7 | Phase 5 must add them |
| A6 | Phase 4 adds the block reason `secret`, its notice text, the catalog block `mcp-option-blocked-secret`, a scenario, and sentences in the documents (04-01, 04-09) | Built-in MCP, piece J | Other places to remove |
| A7 | Quotes and Git Bash behavior on Windows, `/bin/sh` on macOS, the 8,191 limit | Question 1 | The server does not connect there |
| A8 | A retry at `resources_discover` works after an out-of-date `already registered` | Question 4 | The user needs a second `/reload` |
| A9 | The nested calls of Pi's built-in tool search have their own `tool_result` events | Question 5 | A secret stays in such a result |
| A10 | A package update by Pi keeps the path of the installed extension | Question 1 | The command is written again, a project approval is asked again |

## Open Questions

1. **A random part in the adapter's cache hash (agent's discretion).** The spike says: add a random name to `excludeTools`. The field is in the hash and does not reach the server. The name must stay the same between sessions, or the cache never hits, and then a server that is slow at the wake call is unknown to the model.
   Recommendation: do it with a random text for each scope that lives in the secrets file's folder only if Phase 4's file can hold it without a new rule. Else use a new random text for each load: one line of code, and the wake call fills the cache again. A secret of 16 or more random characters is safe without it.
2. **Fields that the user set on an entry** (Contradiction 1). Recommendation: carry them from `serverChoices` into the definition. This changes a line of D-PO5-03, so record it.
3. **Retry or a clear report** for `already registered` (A8). Recommendation: retry once in the second pass. If the name is still taken, report it as a taken name.
4. **NFR-5 and the wake call.** A load without `autoapply` must not touch the network, and the wake call contacts a remote server. The adapter connects at the start itself to each server that its cache does not know (`init.ts:396-400`), but that act is not ours. Recommendation: a decision row that permits it for installed, enabled, trusted servers, and the ID in the NFR-5 text. This must be settled before piece E.
5. **No Node on `PATH` under the binary.** Recommendation: a documented limit. The adapter's error says "exited with code 127".
6. **White space at the ends of a secret.** Recommendation: accept the trim, and write it in the document. Refusing such a value would break a server that works in Claude Code. No difference is visible for a header, because HTTP ignores white space at the ends of a header value.
7. **Wake in every background child?** Recommendation: yes, as decided. Measure it in the scenario of piece F, and add the grant test only if a run gets slow.

## Environment Availability

Available: Node 24.24.0, Pi 1.11.0 (`node_modules/@earendil-works`), pi-mcp-adapter 7.0.1 and pi-subagents 0.91.0 (`node_modules/.cache/optional-peers`). Not available: a Windows or macOS machine (use unit tests of the command text and a manual check, and say in the document what was not run), and Pi's Bun binary (use a unit test with a parameter). Nothing missing blocks the phase.

## Validation Architecture

### Test framework

`node:test` and cucumber (profiles `adapter` and `builtin`, `cucumber.json`). One test: `node --test <file>`, with the pair's coverage as `.agents/skills/local-verification/rules/commands.md` gives it. One feature: `npm run test:cucumber:profile` under each profile. Merged tree: `npm run check:merge`. Everything: `npm run check`.

### Requirement to test

| Req | Behavior | Type | Test file | Exists? |
|-----|----------|------|-----------|---------|
| OPTSEC-01 | Secret in `env`, in a header with `Bearer `, new value at the next connect | scenario | `features/mcp-server/secrets.feature` | No |
| OPTSEC-01 | Secret in `args`, `url`, `command`: the first turn knows the server, and the proxy call works | scenario | same | No |
| OPTSEC-01 | The adapter runs our command text | integration | `test/integration/mcp-adapter-entry-conformance.test.ts` | Yes, add a case |
| OPTSEC-01 | Shape of the register event, taken name, retry | integration | `test/integration/mcp-runtime-register-conformance.test.ts` | No |
| OPTSEC-01 | The packed program prints the value with plain Node | e2e | `test/e2e/packaged-extension.test.ts` | Yes, add a part |
| OPTSEC-01 | Quotes for each platform, Bun, empty and failed values print nothing | unit | pairs of `print-option.ts`, `secret-command.ts` | No |
| OPTSEC-02 | bash, another plugin's hook, and another server do not have the secret. No file but the secrets file has it | scenario | `features/mcp-server/secrets.feature` | No |
| OPTSEC-03 | Built-in MCP: all fields | scenario | same, `builtin` profile | No |
| OPTSEC-04 | `list`, `info`, `disable`, `enable`, `update`, `uninstall`, `reinstall`, `reset` | scenario | same | No |
| OPTSEC-04 | Exact matcher, prefix matcher, `if`, `mcp_tool` hook, a name with `-` | scenario | `features/hook/` beside the MCP hook features | No |
| OPTSEC-04 | A one-tool limit and a server limit refuse the loaded tool | scenario and unit | `features/skill/`, pair of `mcp-limits.ts` | No |
| OPTSEC-04 | Agent with a server grant works. A one-tool grant and a denied tool are reported | scenario | `features/mcp-server/agent-grants.feature` | Yes, add |
| OPTSEC-04 | A change of route in both directions, by `update`, `configure`, and by hand | scenario | `features/mcp-server/secrets.feature` | No |
| OPTST-04 | A failed server's text is `[secret]` in the session file and in the model's view, in three fields and three spellings. 7 characters stay | scenario and unit | `features/mcp-server/secrets.feature`, pair of `redact-secrets.ts` | No |

### Sampling

- **Each task:** the pair's test and the scenarios that `focused-scenarios.md` gives, under each profile that selects them.
- **Each wave:** `npm run check:merge`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 gaps

- [ ] Stubs 1 and 4 and steps 2 and 3 of "What the harness lacks" (step 2 only when plan 04-08 does not deliver it)
- [ ] `test/integration/mcp-runtime-register-conformance.test.ts` with a probe extension
- [ ] No framework to install

### What each check must be able to catch

- The scenario for the wake call must start with an **empty** adapter cache. With a full cache it passes without the call.
- The scenario for the matcher must use an exact name and a plugin or server name with `-`.
- The scenario for the session file must first show the secret with the handler turned off, once, by hand, and then be written.

## Security Domain

| ASVS category | Applies | Control |
|---------------|---------|---------|
| V4 Access control | yes | Limits and denied tools hold for in-memory names. Project servers only when Pi trusts the project |
| V5 Input validation | yes | Schema for the event's answer. Strict read of the program's argument and of the secrets file, own properties only |
| V2, V3, V6 | no | Sign-in is the server's own, and the phase encrypts nothing |
| V7 Errors and logging | yes | No value and no peer text in notices and debug lines. Redaction of results |
| V8 Data protection | yes | Secret in no process variable, no entry, no cache in clear text |

| Threat | STRIDE | Mitigation |
|--------|--------|------------|
| Shell injection through a path with quotes or `$` | Tampering | Quote function for each platform with tests. base64url argument. Refuse a path that cannot be quoted |
| Secret in the environment of other processes | Information disclosure | No process variable. The program's output goes through a pipe |
| Secret in `args` in the process list | Information disclosure | As in Claude Code. Document |
| Error text with the secret in the session file | Information disclosure | Redaction in three fields |
| Large result in `<tmp>/pi-mcp-output-*` | Information disclosure | Mode 0600 by the adapter. Document |
| Hash of a short secret in the cache | Information disclosure | Random name in `excludeTools` |
| Another extension reads the definition through the snapshot event | Information disclosure | Accepted: same process. Document, as for D-MB-14 |
| Tool passes a skill's or an agent's limit under another name | Elevation of privilege | Identity by registered key. No proxy grant beside a denied tool |
| A project's file runs our program with another plugin's name | Information disclosure | The adapter asks for approval of project servers, and such a file could run any command. No new risk |
| `NODE_OPTIONS` of the user changes the program | Tampering | The user's own environment. Accepted. A `--require` that prints would add text to the value: name it in the document |

## Sources

- **Run:** three probes of this research (Linux, dummy secrets, throwaway homes, no network): persistence and redaction, wake call, start time. Spike 030, not repeated.
- **Read, pi-mcp-adapter 7.0.1:** `utils.ts`, `index.ts`, `init.ts`, `server-manager.ts`, `metadata-cache.ts`, `mcp-status.ts`, `mcp-output-guard.ts`, `deferred-tool-surface.ts`, `project-server-trust.ts`, `mcp-auth-fetch.ts`, `task-jobs.ts`.
- **Read, Pi 1.11.0:** `dist/config.js`, `dist/core/extensions/runner.js`, `types.d.ts`, `dist/core/agent-session.js`, `agent-loop.js`. **pi-subagents 0.91.0:** `child-tool-plan.js`, `mcp-direct-tool-allowlist.js`.
- **Read, this repository:** the lines named above, `01-UPSTREAM-PROBE.md`, and the plans of Phase 4.

## Metadata

**Confidence breakdown:** Stack HIGH (no new package, both peers were run). Architecture HIGH for names, order, and readers, MEDIUM for the sync that creates entries, because it moves code out of `stage.ts`. Pitfalls HIGH for those that were run or read, LOW for Windows. Everything on Phase 4 is planned only: read its summaries before planning starts.

**Research date:** 2026-12-27
**Valid until:** 2027-01-26, or until the floor of pi-mcp-adapter, pi-subagents, or Pi changes
