# Monitor and channel trials

## Consent and triggers

The installed Claude Code 2.1.358 binary declares `--channels <servers...>`. The [channel guide](https://code.claude.com/docs/en/channels) shows `--channels plugin:telegram@claude-plugins-official`. Confidence is high that users select plugins at launch. Pi 1.11.0 accepts a single string or boolean per extension flag. The CLI parser stores one value per name in a map. Repeated flags overwrite earlier values.

The same binary describes `always` as arming on startup and plugin reload. It describes `on-skill-invoke:<skill>` as arming on the first slash command or Skill tool dispatch. See the [manifest reference](https://code.claude.com/docs/en/plugins/manifest-reference#monitors). These triggers do not establish whether idle output should start a turn.

## Offline trials on 2027-01-01

Node 26.15.1 on Linux, Pi 1.11.0, pi-mcp-adapter 7.0.1. Each RPC run used a fresh home and the scripted provider from [.planning/spikes/030-adapter-runtime-registration](../../spikes/030-adapter-runtime-registration/pi.ts). No channel content was forwarded by the test extension. No external service was involved.

### Monitor

On session start, a temporary extension ran `sh -c 'echo sample-monitor; exec sleep 60'`. It sent the line to `pi.sendMessage` as a hidden custom message with `deliverAs: "nextTurn"`. The scripted provider received zero requests while idle and saw the line on the first explicit prompt. On RPC stdin close, the shutdown handler sent SIGTERM and awaited the child exit. The child reported SIGTERM and a signal-zero check after Pi exited returned ESRCH. An earlier run without the await lacked an exit record.

This establishes delivery and cleanup for one direct child. Process trees, reload, disable, uninstall, print mode and skill dispatch still need lifecycle tests.

### Channels

A local stdio server returned the requested protocol version and advertised tools and the experimental `claude/channel` capability. It returned an empty tools list. It sent one unsolicited `notifications/claude/channel` with content `local-only` and meta `{"key":"sample"}` 350 ms after initialization.

| Path | Procedure and result |
| --- | --- |
| Adapter | Configure the server in the isolated user's mcp-adapter.json. Emit `pi-mcp-adapter:protocol:v1` at session start with version 1, namespace `claude`, empty requests and streams, and the notification method. Connect by server name and call `watchNotifications`. The observer received the method, content and meta. Dispose the registration at shutdown. |
| Built-in | Load Pi without the adapter and call `pi.registerMcpServer` during extension load. The server recorded initialization, tool discovery and the outgoing notification. After 1.4 seconds the provider had zero requests. The next explicit prompt contained no channel content. |
| Standalone | Connect a separate test instance with `McpClient` and `StdioTransport` from @earendil-works/pi-mcp 1.11.0. Register `onNotification` before connecting. It received content and meta. Close the client. |

Pi's built-in runtime subscribes to log and tool-list notifications in `dist/extensions/mcp/runtime.js`. The extension API exposes server registrations but no observer on the active client. The standalone trial proves only that a separately owned connection can receive messages. Running a second copy beside the built-in server could duplicate a bot or split its state from reply tools. No such workaround was enabled. PMCP-03 remains deferred.
