# Plugin MCP server trials

## Tool permissions on 2026-12-31

Claude Code 2.1.358, Linux. The binary contains both field names. The test below distinguishes parsing a field from enforcing it. Confidence is high for plugin HTTP servers under the tested flags. It does not establish how client-hosted servers, managed policy or another transport behave.

Each run used a fresh temporary directory, a scrubbed environment with a dummy key, separate HOME, config and plugin cache paths, and a new network namespace with only loopback up. A local Anthropic API stub requested each advertised trial tool once with empty arguments and ended the next turn. The plugin had name trial and version 1.0.0. Its .mcp.json declared trial with type http and the URL of a loopback JSON-RPC server. That server offered baseline, blockedtest and denytest with empty object schemas and logged every tools/call. The two rows below give the extra fields of the server in separate runs.

```sh
timeout 35 claude --plugin-dir ./plugin --allowedTools mcp__plugin_trial_trial --permission-mode dontAsk -p 'call tools' --output-format json --debug-file "$HOME/log"
```

ENABLE_TOOL_SEARCH was false. Both commands exited 0.

| Extra fields | Model saw | Server received | permission_denials |
| --- | --- | --- | --- |
| `{"toolPermissions":{"blockedtest":"blocked","denytest":"ask"}}` | baseline, denytest | baseline | denytest |
| `{"tools":[{"name":"denytest","permission_policy":"always_deny"}]}` | baseline, blockedtest, denytest | baseline, blockedtest, denytest | empty |

The server allow rule did not override ask. The tools list alone did not enforce always_deny. Keep these cases separate when amending ANAME-07. The [MCP reference](https://code.claude.com/docs/en/mcp#require-approval-for-a-specific-tool) also requires confirmation on each call for a Boolean true in `_meta["anthropic/requiresUserInteraction"]` (read 2026-12-31).

## WebSocket and elicitation trial on 2026-12-31

Node 26.15.1, pi-mcp-adapter 7.0.1 McpServerManager.connect and Pi's @earendil-works/pi-mcp McpClient.connect with StdioTransport. Ran `timeout 25 node --import "$PWD/scripts/isolated-pi-home.mjs" tmp/relay-trial.mjs` in this worktree. Exit 0. The scratch script is local. The steps to reproduce are below.

1. Start a loopback WebSocket server on a dynamic port. Answer initialize with protocol 2025-11-25 and tools capability. Return echo from tools/list.
2. Have each client start a Node stdio child with one base64 JSON argument holding the address and the string `~/literal`. Use no secrets. The child decodes the argument, verifies the literal and opens a WebSocket with subprotocol mcp. Send each stdin line as a frame and each ordinary incoming frame as a stdout line.
3. On tools/call hold the request open and send an elicitation/create request with a different ID. Have the child intercept it and accept with the literal in content.arg. Return that value as the pending tool's text result. Assert the exact text at each client and close both connections.

Both clients returned `~/literal`. This demonstrates bidirectional routing and literal argument preservation through the clients. The trial used a fixed answer. It did not test Pi dialogs, hook dispatch, permission checks, remote authentication, timeouts, or spawning a command with a tilde in its name. Arguments are visible to process inspection. Encoded arguments cannot carry secrets.

## Bundle startup on 2026-12-31

The [component reference](https://code.claude.com/docs/en/plugins/components#include-a-packaged-mcpb-server) specifies local and HTTPS references and the bundle name. Repeated the isolated command above with plugin trial declaring ./server.mcpb, then ./server.dxt. Both ZIPs contained manifest.json (manifest_version 0.3, name db, server type node, entry_point server.js) and a script recording argv and exiting. The server.mcp_config args were `${__dirname}/server.js` and `${user_config.color}`. All runs exited 0. High confidence for startup, no protocol handshake in this trial.

Claude Code 2.1.358 started plugin:trial:db with an absolute extracted script path and green for the optional string field color with default green. With required true and no saved value it reported “requires user configuration” and did not start the script, with or without a default. A bare server.dxt did not start.

## HTTP headers without a relay on 2026-12-31

Claude Code 2.1.358, isolated HOME and network namespace, loopback HTTP MCP and model endpoints. Set the trial plugin server's static X-Trial to from-server and its `headersHelper` to `python3 ${CLAUDE_PLUGIN_ROOT}/helper.py`. The script recorded the environment names below and printed `{"X-Trial":"from-helper"}`. Run a discovery, initialization, tools listing and three model calls. One helper invocation replaced the static value on all seven requests. Repeating with exit status 1 kept the static value on all seven requests. Both sessions exited 0. The script received CLAUDE_PLUGIN_ROOT, CLAUDE_CODE_MCP_SERVER_NAME (plugin:trial:trial) and CLAUDE_CODE_MCP_SERVER_URL. CLAUDE_PLUGIN_DATA was absent.

In an isolated Pi home, run a helper once and merge its headers by case-insensitive name into an in-memory map. Connect twice to a loopback Streamable HTTP endpoint with that map, list tools and call echo twice per connection. pi-mcp-adapter 7.0.1 McpServerManager and Pi 1.11.0 createDefaultTransport with McpClient each sent the replacement header, a new header and an unrelated static header on all ten POSTs. A scan found no synthetic credential in the temporary home. This tested the clients directly. Extension registration, logging and persistence still need integration coverage.

The adapter's requestHeadersCommand ran twelve times over the same two connections. Each invocation received a request envelope with bodyBase64 on stdin. Pi's built-in transport accepts a map with known names. Neither registration API exposes a shared pre-connect callback for arbitrary keys. Registration-time execution could run before first use and leave stale credentials on reconnect. Escape returned values as literals for each client.

In the same isolated setup a URL query value equal to the synthetic ANTHROPIC_API_KEY reached the helper as REDACTED under both team and token. Changing only the key's value in the environment preserved the original query value. The command received BUILD_COLOR, while ANTHROPIC_API_KEY, OPENAI_API_KEY, WEB_TOKEN and GITHUB_TOKEN were absent.

## User MCP policy on 2026-12-31

Claude Code 2.1.358 in the isolated setup above. Put one rule at a time in the temporary CLAUDE_CONFIG_DIR/settings.json and use an HTTP plugin with a header script that records every run. For these trials the model stub ends the turn if the tool list is empty. All seven trials exited 0. The name of the server in the plugin was trial. The plugin name was trial.

| User rule | Helper ran and server initialized |
| --- | --- |
| None | Yes |
| Empty allowedMcpServers | No |
| Deny serverName trial | Yes |
| Deny serverName plugin:trial:trial | No |
| Allow serverName trial | No |
| Allow serverUrl matching the loopback origin plus /* | Yes |
| Deny serverUrl matching the loopback origin plus /* | No |

The [policy reference](https://code.claude.com/docs/en/managed-mcp#how-a-server-is-evaluated) gives a deny rule priority. It also gives a transport-specific allow rule priority over a name in the same list. High confidence for the tested plugin URL rules. These trials did not test command arguments, environment expansion, or administrator policy.

## Hook call API review on 2026-12-31

In Pi 1.11.0, dist/core/extensions/types.d.ts exposes executeTool on ExtensionToolContext. Ordinary hook listeners receive ExtensionContext. In pi-mcp-adapter 7.0.1, index.ts defines McpRuntimeToolCallRequest without a cancellation signal. Its event listener passes undefined as the signal to executeCall and turns a failed tool result into an error with the failure code. The existing hook deadline can stop waiting locally.

Additional trials used the same settings file and binary. A URL allow entry with the exact origin and no path matched /mcp. A pattern for the same host without a port did not match the ephemeral port. An explicit wildcard port matched. Uppercase /MCP did not match /mcp. A single star matched. An allow entry with serverName plugin:trial:trial did not admit the plugin server, in line with the documented allow-name grammar.

For stdio, set the command to python3 and the arguments to `${CLAUDE_PLUGIN_ROOT}/helper.py`, one and two. The script recorded each launch and exited without a handshake. With a user serverCommand entry containing the full expanded path and all arguments in order, the allowlist admitted the launch and the denylist prevented it. A command alone or a command with a literal plugin-root placeholder did not match either list. A deny entry missing the last argument did not match. All eight runs exited 0.

## Duplicate servers on 2026-12-31

Ran Claude Code 2.1.358 with an isolated home, a local plugin, a scripted loopback model and no external network. Two HTTP declarations with the same URL and different headers produced just the first server's requests and tools. The second headersHelper never ran. With a personal server at that URL in --mcp-config, only the personal server connected.

For stdio, used python3 with a script that logged its arguments before exiting. Compared three declarations. The first two shared the same arguments and the third had a different last argument. The first pair launched as often as the third alone, including when one declared type stdio and a timeout, or reversed the order of the same two environment keys. Different environment values gave three distinct launches. These observations cover declaration identity, not successful stdio handshakes.
