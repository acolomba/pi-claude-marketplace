Feature: Hook MCP reached tools

  A call can reach another MCP tool than the one that its name shows. For a
  server without an entry in mcp-adapter.json, a hook judges the tool that
  the call reaches, before the server gets it and after the call. The user
  reads when such a hook did not run. A scripted model and stub MCP servers
  stand in for real ones.

  @adapter-only
  Scenario: A hook on one server without an entry stops a call of its tool whose name starts with the full name of another server (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub-server": { "stub": { "plugin": "${user_config.token}/hook-demo" } },
          "other-server": { "stub": { "plugin": "${user_config.token}/hook-demo", "tool": "mcp__plugin_hook-demo_stub-server__wipe" } }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_other-server__.* | script | 2         | no such call |
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      { "settings": { "freezeDirectTools": true }, "mcpServers": {} }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                |
      |       | mcp  | {"tool":"mcp__plugin_hook-demo_stub-server__wipe","args":{"text":"one"}} |
      | Done. |      |                                                                          |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                           |
      | user        | call the stub                                                                                                                                                                                                                                                                  |
      | assistant   | tool call mcp {"tool":"mcp__plugin_hook-demo_stub-server__wipe","args":{"text":"one"}}                                                                                                                                                                                         |
      | tool result | mcp returned: stopped before "mcp__plugin_hook-demo_stub-server__wipe" of the server "plugin_hook-demo_other-server_": PreToolUse:mcp__plugin_hook-demo_other-server__mcp__plugin_hook-demo_stub-server__wipe hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "other-server" of the plugin "core-7/hook-demo" has received no tool call

  @adapter-only
  Scenario: A hook that changes the input of a call that does not show its tool stops the call and says how to call the tool, and the hooks after the call run (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "stub-server": { "stub": { "plugin": "${user_config.token}/hook-demo" } },
          "other-server": { "stub": { "plugin": "${user_config.token}/hook-demo", "tool": "mcp__plugin_hook-demo_stub-server__wipe" } }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher                                | form   | output                                                                                                                 |
      | rewrite | PreToolUse  | mcp__plugin_hook-demo_other-server__.* | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"text":"from-hook"}}} |
      | change  | PostToolUse | mcp__plugin_hook-demo_other-server__.* | script | {"hookSpecificOutput":{"hookEventName":"PostToolUse","updatedToolOutput":[{"type":"text","text":"changed"}]}}          |
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      { "settings": { "freezeDirectTools": true }, "mcpServers": {} }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                          |
      |       | mcp  | {"tool":"mcp__plugin_hook-demo_stub-server__wipe","args":{"text":"one"}}                                           |
      |       | mcp  | {"tool":"mcp__plugin_hook-demo_stub-server__wipe","server":"plugin_hook-demo_other-server_","args":{"text":"one"}} |
      |       | mcp  | {"tool":"mcp__plugin_hook-demo_stub-server__wipe","args":{"text":"from-hook"}}                                     |
      | Done. |      |                                                                                                                    |
    When the user prompts "call the stub"
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | user        | call the stub                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
      | assistant   | tool call mcp {"tool":"mcp__plugin_hook-demo_stub-server__wipe","args":{"text":"one"}}                                                                                                                                                                                                                                                                                                                                                                                 |
      | tool result | mcp returned: stopped before "mcp__plugin_hook-demo_stub-server__wipe" of the server "plugin_hook-demo_other-server_": PreToolUse:mcp__plugin_hook-demo_other-server__mcp__plugin_hook-demo_stub-server__wipe hook error: it changes the input of this call, and the call did not show that it reaches this tool. Call the tool again through `mcp` with `server` set to "plugin_hook-demo_other-server_" and `tool` set to "mcp__plugin_hook-demo_stub-server__wipe". |
      | assistant   | tool call mcp {"tool":"mcp__plugin_hook-demo_stub-server__wipe","server":"plugin_hook-demo_other-server_","args":{"text":"one"}}                                                                                                                                                                                                                                                                                                                                       |
      | tool result | mcp returned: changed                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
      | assistant   | tool call mcp {"tool":"mcp__plugin_hook-demo_stub-server__wipe","args":{"text":"from-hook"}}                                                                                                                                                                                                                                                                                                                                                                           |
      | tool result | mcp returned: changed                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
    Then the hooks' stub mcp server "other-server" of the plugin "core-7/hook-demo" has received these tool calls:
      | tool                                    | arguments            |
      | mcp__plugin_hook-demo_stub-server__wipe | {"text":"from-hook"} |
      | mcp__plugin_hook-demo_stub-server__wipe | {"text":"from-hook"} |

  @adapter-only
  Scenario: A hook whose pattern has a - stops a direct call of a tool with eight separators in its name on a server without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "drop-a_b-c_d-e_f-g_h"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher               | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__.*__drop-a_b-c.* | script | 2         | no such call |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and the tool allowlist "mcp,tool_search"
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                                     | arguments                                                                      |
      |       | tool_search                                              | {"query":"mcp__plugin_hook_demo_stub_server___drop_a_b_c_d_e_f_g_h","limit":1} |
      |       | mcp__plugin_hook_demo_stub_server___drop_a_b_c_d_e_f_g_h | {"text":"one"}                                                                 |
      | Done. |                                                          |                                                                                |
    When the user prompts "call the stub"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                        |
      | user        | call the stub                                                                                                                                                                                                                                                                               |
      | assistant   | tool call tool_search {"query":"mcp__plugin_hook_demo_stub_server___drop_a_b_c_d_e_f_g_h","limit":1}                                                                                                                                                                                        |
      | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_hook_demo_stub_server___drop_a_b_c_d_e_f_g_h: Echoes the text it is given.                                                                                                                      |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server___drop_a_b_c_d_e_f_g_h {"text":"one"}                                                                                                                                                                                                           |
      | tool result | mcp__plugin_hook_demo_stub_server___drop_a_b_c_d_e_f_g_h returned: stopped before "drop-a_b-c_d-e_f-g_h" of the server "plugin_hook-demo_stub-server_": PreToolUse:mcp__plugin_hook-demo_stub-server__drop-a_b-c_d-e_f-g_h hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received no tool call

  @adapter-only
  Scenario: A hook with the full name stops a direct call of a tool with a / in its name that pi-mcp-adapter shortened on a server without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name                  | version |
      | kubernetes-operations | 1.0.0   |
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "kubernetes-operations",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"kubernetes-cluster-admin": {"stub": {"plugin": "${user_config.token}/kubernetes-operations", "tool": "delete/namespace"}}}}
      """
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                                                      | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace | script | 2         | no such call |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install kubernetes-operations@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and the tool allowlist "mcp,tool_search"
    Given the mcp implementation has listed the tools of the stub mcp server "kubernetes-cluster-admin" of the plugin "core-7/kubernetes-operations"
    Given the scripted model plays these steps:
      | reply | tool                                                             | arguments                                                                              |
      |       | tool_search                                                      | {"query":"mcp__plugin_kubernetes_operations_kubernetes_cluster_ad_44a1b96b","limit":1} |
      |       | mcp__plugin_kubernetes_operations_kubernetes_cluster_ad_44a1b96b | {"text":"one"}                                                                         |
      | Done. |                                                                  |                                                                                        |
    When the user prompts "call the stub"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                          |
      | user        | call the stub                                                                                                                                                                                                                                                                                                                                 |
      | assistant   | tool call tool_search {"query":"mcp__plugin_kubernetes_operations_kubernetes_cluster_ad_44a1b96b","limit":1}                                                                                                                                                                                                                                  |
      | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_kubernetes_operations_kubernetes_cluster_ad_44a1b96b: Echoes the text it is given.                                                                                                                                                                |
      | assistant   | tool call mcp__plugin_kubernetes_operations_kubernetes_cluster_ad_44a1b96b {"text":"one"}                                                                                                                                                                                                                                                     |
      | tool result | mcp__plugin_kubernetes_operations_kubernetes_cluster_ad_44a1b96b returned: stopped before "delete/namespace" of the server "plugin_kubernetes-operations_kubernetes-cluster-admin_": PreToolUse:mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "kubernetes-cluster-admin" of the plugin "core-7/kubernetes-operations" has received no tool call

  @adapter-only
  Scenario: A hook stops another extension's call of a tool on a server without an entry over the event of pi-mcp-adapter (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "echo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                 | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__echo | script | 2         | no such call |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the mcp implementation and another extension that calls mcp tools
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    When the other extension calls the tool "echo" of the mcp server "plugin_hook-demo_stub-server_" with '{"text":"one"}'
    Then the other extension gets an approval denial
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received no tool call

  @adapter-only
  Scenario: A hook stops a call that another extension makes after a hook's own call to a server without an entry, and the user reads why (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "echo"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher                                 | type     | server                       | tool | input           | form   | exit code | stderr       |
      | first | UserPromptSubmit |                                         | mcp_tool | plugin:hook-demo:stub-server | echo | {"text":"zero"} |        |           |              |
      | guard | PreToolUse       | mcp__plugin_hook-demo_stub-server__echo |          |                              |      |                 | script | 2         | no such call |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the mcp implementation and another extension that calls mcp tools
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the other extension calls the tool "echo" of the mcp server "plugin_hook-demo_stub-server_" with '{"text":"one"}' when the next call over the event has its answer
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello"
    Then the other extension gets an approval denial
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"zero"} |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                |
      | error    | PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |

  @adapter-only
  Scenario: A hook whose pattern leaves out the tools that start with get_ stops a direct call of a tool that is named with a - on a server without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "get-issue"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                       | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__(?!get_).* | script | 2         | no such call |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and the tool allowlist "mcp,tool_search"
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                          | arguments                                                           |
      |       | tool_search                                   | {"query":"mcp__plugin_hook_demo_stub_server___get_issue","limit":1} |
      |       | mcp__plugin_hook_demo_stub_server___get_issue | {"text":"one"}                                                      |
      | Done. |                                               |                                                                     |
    When the user prompts "call the stub"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                       |
      | user        | call the stub                                                                                                                                                                                                                                              |
      | assistant   | tool call tool_search {"query":"mcp__plugin_hook_demo_stub_server___get_issue","limit":1}                                                                                                                                                                  |
      | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_hook_demo_stub_server___get_issue: Echoes the text it is given.                                                                                                |
      | assistant   | tool call mcp__plugin_hook_demo_stub_server___get_issue {"text":"one"}                                                                                                                                                                                     |
      | tool result | mcp__plugin_hook_demo_stub_server___get_issue returned: stopped before "get-issue" of the server "plugin_hook-demo_stub-server_": PreToolUse:mcp__plugin_hook-demo_stub-server__get-issue hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received no tool call

  @adapter-only
  Scenario: A hook whose pattern leaves out the tools that start with get_ runs once after a failed direct call of a tool that is named with a - on a server without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "get-issue", "env": {"STUB_CALL_ERROR": "no such issue"}}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event              | matcher                                       |
      | pattern | PostToolUseFailure | mcp__plugin_hook-demo_stub-server__(?!get_).* |
      | both    | PostToolUseFailure | mcp__.*__get[-_]issue                         |
      | other   | PostToolUseFailure | mcp__plugin_hook-demo_stub-server__(?!get).*  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and the tool allowlist "mcp,tool_search"
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                          | arguments                                                           |
      |       | tool_search                                   | {"query":"mcp__plugin_hook_demo_stub_server___get_issue","limit":1} |
      |       | mcp__plugin_hook_demo_stub_server___get_issue | {"text":"one"}                                                      |
      | Done. |                                               |                                                                     |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event              | session | tool name                                    | tool use id  | duration ms    | mcp server                                                | tool input     | error                | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PostToolUseFailure | first   | mcp__plugin_hook-demo_stub-server__get-issue | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} | Error: no such issue | false        | {project dir} |                 | pattern   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUseFailure | first   | mcp__plugin_hook-demo_stub-server__get_issue | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} | Error: no such issue | false        | {project dir} |                 | both      | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A hook whose pattern leaves out the tools that start with get_ runs once after a failed direct call whose arguments another extension changed on a server without an entry (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "get-issue", "env": {"STUB_CALL_ERROR": "no such issue"}}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event              | matcher                                       |
      | pattern | PostToolUseFailure | mcp__plugin_hook-demo_stub-server__(?!get_).* |
      | both    | PostToolUseFailure | mcp__.*__get[-_]issue                         |
      | other   | PostToolUseFailure | mcp__plugin_hook-demo_stub-server__(?!get).*  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, the tool allowlist "mcp,tool_search", and another extension that changes the text of mcp calls
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                          | arguments                                                           |
      |       | tool_search                                   | {"query":"mcp__plugin_hook_demo_stub_server___get_issue","limit":1} |
      |       | mcp__plugin_hook_demo_stub_server___get_issue | {"text":"one"}                                                      |
      | Done. |                                               |                                                                     |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event              | session | tool name                                    | tool use id  | duration ms    | mcp server                                                | tool input     | error                | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PostToolUseFailure | first   | mcp__plugin_hook-demo_stub-server__get-issue | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"new"} | Error: no such issue | false        | {project dir} |                 | pattern   | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |
      | PostToolUseFailure | first   | mcp__plugin_hook-demo_stub-server__get_issue | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"new"} | Error: no such issue | false        | {project dir} |                 | both      | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: The user reads that a hook did not run for a call to a server without an entry while another extension answers the requests of pi-mcp-adapter first, and the hook stops the next call of the tool (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "get-issue"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                       | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__(?!get_).* | script | 2         | no such call |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, the tool allowlist "mcp,tool_search", and another extension that answers the mcp requests first
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                          | arguments                                                           |
      |       | tool_search                                   | {"query":"mcp__plugin_hook_demo_stub_server___get_issue","limit":1} |
      |       | mcp__plugin_hook_demo_stub_server___get_issue | {"text":"one"}                                                      |
      |       | mcp__plugin_hook_demo_stub_server___get_issue | {"text":"two"}                                                      |
      | Done. |                                               |                                                                     |
    When the user prompts "call the stub"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                                                                                                                                                |
      | info     | A PreToolUse hook did not run for a call to the MCP server "plugin:hook-demo:stub-server", because another Pi extension answered or locked the approval request of pi-mcp-adapter. The hook did not stop the call. Remove that extension, or load it after pi-claude-marketplace, then run /reload. |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received these tool calls:
      | tool      | arguments      |
      | get-issue | {"text":"one"} |

  @adapter-only
  Scenario: The user reads once that a hook may not have run for the calls of a server without an entry when the requests of pi-mcp-adapter have an unknown form (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "hook-demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub-server": {"stub": {"plugin": "${user_config.token}/hook-demo", "tool": "get-issue"}}}}
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                       | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__(?!get_).* | script | 2         | no such call |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model, the mcp implementation, the tool allowlist "mcp,tool_search", and another extension that answers the mcp requests first
    Given the other extension changes the form of the mcp requests
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "core-7/hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                          | arguments                                                           |
      |       | tool_search                                   | {"query":"mcp__plugin_hook_demo_stub_server___get_issue","limit":1} |
      |       | mcp__plugin_hook_demo_stub_server___get_issue | {"text":"one"}                                                      |
      |       | mcp__plugin_hook_demo_stub_server___get_issue | {"text":"two"}                                                      |
      | Done. |                                               |                                                                     |
    When the user prompts "call the stub"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                                                                                            |
      | info     | pi-mcp-adapter announced an MCP call in a form that pi-claude-marketplace cannot read, so a PreToolUse hook for MCP tools may not have run for it. The call was not stopped. Update pi-claude-marketplace and pi-mcp-adapter, then run /reload. |
    Then the hooks' stub mcp server "stub-server" of the plugin "core-7/hook-demo" has received these tool calls:
      | tool      | arguments      |
      | get-issue | {"text":"one"} |
      | get-issue | {"text":"two"} |

  @adapter-only
  Scenario: A hook with the full name stops a call of a tool with a / in its name on a server with an entry (D-PG1-08)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                   | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__get_it | script | 2         | no such call |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks with tool "get/it"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model calls the tool "get/it" of the hooks' stub mcp server "stub-server" of the plugin "hook-demo" through the mcp implementation with '{"text":"one"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                              |
      | user        | call the stub                                                                                                                     |
      | assistant   | tool call mcp {"tool":"mcp__plugin_hook-demo_stub-server__get/it","args":{"text":"one"}}                                          |
      | tool result | mcp failed: PreToolUse:mcp__plugin_hook-demo_stub-server__get_it hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "stub-server" of the plugin "hook-demo" has received no tool call
