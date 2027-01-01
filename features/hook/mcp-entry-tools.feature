Feature: Hook MCP entry tools

  pi-mcp-adapter can give Pi another name of an MCP tool than Claude Code's.
  For a server with an entry in mcp-adapter.json, a hook with Claude Code's
  name still judges the call, once, before the server gets it and after it. A
  scripted model and stub MCP servers stand in for real ones (D-PO5-04).

  @adapter-only
  Scenario: A hook with the full name stops a call of a tool of a server with a - in its name that the user configured (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher              | form   | exit code | stderr       |
      | guard | PreToolUse  | mcp__my-server__echo | script | 2         | no such call |
      | after | PostToolUse | *                    | script |           |              |
    Given the user has configured the hooks' stub mcp server "my-server" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "my-server" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                  |
      |       | mcp  | {"tool":"echo","server":"my-server","args":{"text":"one"}} |
      | Done. |      |                                                            |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                            |
      | user        | call the stub                                                                                                                                                   |
      | assistant   | tool call mcp {"tool":"echo","server":"my-server","args":{"text":"one"}}                                                                                        |
      | tool result | mcp returned: stopped before "echo" of the server "my-server": PreToolUse:mcp__my-server__echo hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "my-server" of the plugin "user" has received no tool call
    Then the hooks record these runs in any order:
      | event      | session | tool name            | tool use id  | mcp server                           | tool input     | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | mcp__my-server__echo | {tool use 1} | {"name":"my-server","source":"user"} | {"text":"one"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: PreToolUse and PostToolUse each report the user server once when its name contains a dash (D-PO5-04, D-CF5-12)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event       | matcher              | form   |
      | full        | PreToolUse  | mcp__my-server__echo | script |
      | prefix      | PreToolUse  | ^mcp__my-server__.*  | script |
      | every       | PreToolUse  | *                    | script |
      | shown       | PreToolUse  | mcp__my_server__echo | script |
      | after       | PostToolUse | mcp__my-server__echo | script |
      | after-every | PostToolUse | *                    | script |
    Given the user has configured the hooks' stub mcp server "my-server" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "my-server" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                  |
      |       | mcp  | {"tool":"echo","server":"my-server","args":{"text":"one"}} |
      | Done. |      |                                                            |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name            | tool use id  | duration ms    | mcp server                           | tool input     | tool response                                                                                                       | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__my-server__echo | {tool use 1} |                | {"name":"my-server","source":"user"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | full        | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__my-server__echo | {tool use 1} |                | {"name":"my-server","source":"user"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | prefix      | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__my_server__echo | {tool use 1} |                | {"name":"my-server","source":"user"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | every       | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__my_server__echo | {tool use 1} |                | {"name":"my-server","source":"user"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | shown       | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__my-server__echo | {tool use 1} | {milliseconds} | {"name":"my-server","source":"user"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}],"structuredContent":{"content":[{"type":"text","text":"echo:one"}]}} | {project dir} |                 | after       | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__my_server__echo | {tool use 1} | {milliseconds} | {"name":"my-server","source":"user"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}],"structuredContent":{"content":[{"type":"text","text":"echo:one"}]}} | {project dir} |                 | after-every | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: A hook that changes the input stops the first call of a tool of a server with a - in its name, and changes the input of the next one (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher              | form   | output                                                                                                                 |
      | rewrite | PreToolUse | mcp__my-server__echo | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"text":"from-hook"}}} |
    Given the user has configured the hooks' stub mcp server "my-server" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "my-server" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                  |
      |       | mcp  | {"tool":"echo","server":"my-server","args":{"text":"one"}} |
      |       | mcp  | {"tool":"echo","server":"my-server","args":{"text":"one"}} |
      | Done. |      |                                                            |
    When the user prompts "call the stub"
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                    |
      | user        | call the stub                                                                                                                                                                                                                           |
      | assistant   | tool call mcp {"tool":"echo","server":"my-server","args":{"text":"one"}}                                                                                                                                                                |
      | tool result | mcp returned: stopped before "echo" of the server "my-server": PreToolUse:mcp__my-server__echo hook error: it changes the input of this call, and the call did not show that it reaches this tool. Call the tool again in the same way. |
      | assistant   | tool call mcp {"tool":"echo","server":"my-server","args":{"text":"one"}}                                                                                                                                                                |
      | tool result | mcp returned: echo:from-hook                                                                                                                                                                                                            |
    Then the hooks' stub mcp server "my-server" of the plugin "user" has received these tool calls:
      | tool | arguments            |
      | echo | {"text":"from-hook"} |

  @adapter-only
  Scenario: Each hook runs once for a call of a tool that the setting directTools gives a name without mcp__ (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher              | form   |
      | full  | PreToolUse  | mcp__my-server__echo | script |
      | every | PreToolUse  | *                    | script |
      | after | PostToolUse | mcp__my-server__echo | script |
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      { "settings": { "directTools": true }, "mcpServers": {} }
      """
    Given the user has configured the hooks' stub mcp server "my-server" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "my-server" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool           | arguments      |
      |       | my-server_echo | {"text":"one"} |
      | Done. |                |                |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name            | tool use id  | duration ms    | mcp server                           | tool input     | tool response                                   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__my-server__echo | {tool use 1} |                | {"name":"my-server","source":"user"} | {"text":"one"} |                                                 | {project dir} |                 | full      | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | my-server_echo       | {tool use 1} |                |                                      | {"text":"one"} |                                                 | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__my-server__echo | {tool use 1} | {milliseconds} | {"name":"my-server","source":"user"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}]} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: A hook with the full name stops a call of a plugin's tool while MCP_DIRECT_TOOLS names another server (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                 | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__echo | script | 2         | no such call |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks with tool "echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "MCP_DIRECT_TOOLS" set to "github/search"
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                      |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"one"}} |
      | Done. |      |                                                                                |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                   |
      | user        | call the stub                                                                                                                                                                                          |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"one"}}                                                                                                           |
      | tool result | mcp returned: stopped before "echo" of the server "plugin_hook-demo_stub-server_": PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "stub-server" of the plugin "hook-demo" has received no tool call

  @adapter-only
  Scenario: A hook with the full name stops a call that pi-mcp-adapter makes inside its proxy tool (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                 | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server__echo | script | 2         | no such call |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks with tool "echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "MCP_DIRECT_TOOLS" set to "__none__"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                      |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"one"}} |
      | Done. |      |                                                                                |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                   |
      | user        | call the stub                                                                                                                                                                                          |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"one"}}                                                                                                           |
      | tool result | mcp returned: stopped before "echo" of the server "plugin_hook-demo_stub-server_": PreToolUse:mcp__plugin_hook-demo_stub-server__echo hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "stub-server" of the plugin "hook-demo" has received no tool call

  @adapter-only
  Scenario: Each hook runs once before and after a call that pi-mcp-adapter makes inside its proxy tool (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher                                 | form   |
      | full  | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo | script |
      | every | PreToolUse  | *                                       | script |
      | after | PostToolUse | mcp__plugin_hook-demo_stub-server__echo | script |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks with tool "echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "MCP_DIRECT_TOOLS" set to "__none__"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                      |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"one"}} |
      | Done. |      |                                                                                |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input     | tool response                                   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} |                                                 | {project dir} |                 | full      | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} |                                                 | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}]} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: A hook with the full name stops a call of a tool with a / in its name that pi-mcp-adapter shortened on a server with an entry (D-PO5-04, D-PG1-08)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name                  | version |
      | kubernetes-operations | 1.0.0   |
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                                                      | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace | script | 2         | no such call |
    Given the published plugin "kubernetes-operations" of the marketplace "fixtures" has the stub mcp server "kubernetes-cluster-admin" for its hooks with tool "delete/namespace"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install kubernetes-operations@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "kubernetes-cluster-admin" of the plugin "kubernetes-operations"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | mcp  | {"tool":"delete/namespace","server":"plugin_kubernetes-operations_kubernetes-cluster-admin_","args":{"text":"one"}} |
      | Done. |      |                                                                                                                     |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                             |
      | user        | call the stub                                                                                                                                                                                                                                                                    |
      | assistant   | tool call mcp {"tool":"delete/namespace","server":"plugin_kubernetes-operations_kubernetes-cluster-admin_","args":{"text":"one"}}                                                                                                                                                |
      | tool result | mcp returned: stopped before "delete/namespace" of the server "plugin_kubernetes-operations_kubernetes-cluster-admin_": PreToolUse:mcp__plugin_kubernetes-operations_kubernetes-cluster-admin__delete_namespace hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "kubernetes-cluster-admin" of the plugin "kubernetes-operations" has received no tool call

  @adapter-only
  Scenario: A hook stops another extension's call of a tool on a server that the user configured (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher              | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__my-server__echo | script | 2         | no such call |
    Given the user has configured the hooks' stub mcp server "my-server" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the mcp implementation and another extension that calls mcp tools
    Given the mcp implementation has listed the tools of the stub mcp server "my-server" of the plugin "user"
    When the other extension calls the tool "echo" of the mcp server "my-server" with '{"text":"one"}'
    Then the other extension gets an approval denial
    Then the hooks' stub mcp server "my-server" of the plugin "user" has received no tool call

  @adapter-only
  Scenario: The user reads that a hook may not have run for a call to a server that the user configured when the requests of pi-mcp-adapter have an unknown form and the pattern also names a built-in tool (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher           | form   | exit code | stderr       |
      | guard | PreToolUse | Write\|.*delete.* | script | 2         | no such call |
    Given the user has configured the hooks' stub mcp server "my-server" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, the mcp implementation, the tool allowlist "mcp,tool_search", and another extension that answers the mcp requests first
    Given the other extension changes the form of the mcp requests
    Given the mcp implementation has listed the tools of the stub mcp server "my-server" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                  |
      |       | mcp  | {"tool":"echo","server":"my-server","args":{"text":"one"}} |
      | Done. |      |                                                            |
    When the user prompts "call the stub"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                                                                                            |
      | info     | pi-mcp-adapter announced an MCP call in a form that pi-claude-marketplace cannot read, so a PreToolUse hook for MCP tools may not have run for it. The call was not stopped. Update pi-claude-marketplace and pi-mcp-adapter, then run /reload. |

  @adapter-only
  Scenario: A hook that changes the input each time it runs changes a call with 10,001 values once (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/tag.mjs" with this text:
      """
      import { readFileSync } from "node:fs";

      const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
      const updatedInput = { ...input, text: `[tag] ${input.text}` };
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", updatedInput } }));
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PreToolUse": [
            { "matcher": "mcp__github__echo", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/tag.mjs\"" }] }
          ]
        }
      }
      """
    Given the user has configured the hooks' stub mcp server "github" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "github" of the plugin "user"
    Given the scripted model calls the tool "echo" of the mcp server "github" with the text "one" and a list of 9999 numbers, and then replies "Done."
    When the user prompts "call the stub"
    Then the hooks' stub mcp server "github" of the plugin "user" has received one call of "echo" with the text "[tag] one" and a list of 9999 numbers
    Then the hooks show the user no messages

  @adapter-only
  Scenario: A hook that changes the input each time it runs does not stop a call whose arguments another extension changed after it (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/tag.mjs" with this text:
      """
      import { readFileSync } from "node:fs";

      const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"));
      const updatedInput = { ...input, text: `[tag] ${input.text}` };
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", updatedInput } }));
      """
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PreToolUse": [
            { "matcher": "mcp__github__echo", "hooks": [{ "type": "command", "command": "node \"${CLAUDE_PLUGIN_ROOT}/hooks/tag.mjs\"" }] }
          ]
        }
      }
      """
    Given the user has configured the hooks' stub mcp server "github" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, the mcp implementation, the tool allowlist "mcp,tool_search", and another extension that changes the text of mcp calls
    Given the mcp implementation has listed the tools of the stub mcp server "github" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                               |
      |       | mcp  | {"tool":"echo","server":"github","args":{"text":"one"}} |
      | Done. |      |                                                         |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                  |
      | user        | call the stub                                                         |
      | assistant   | tool call mcp {"tool":"echo","server":"github","args":{"text":"one"}} |
      | tool result | mcp returned: echo:new                                                |
    Then the hooks' stub mcp server "github" of the plugin "user" has received these tool calls:
      | tool | arguments      |
      | echo | {"text":"new"} |

  @adapter-only
  Scenario: A hook with the full name stops a call of a server that the user configured under a name like that of a plugin's server (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher                                  | form   | exit code | stderr       |
      | guard | PreToolUse | mcp__plugin_hook-demo_stub-server2__echo | script | 2         | no such call |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks with tool "echo"
    Given the user has configured the hooks' stub mcp server "plugin_hook-demo_stub-server2" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "plugin_hook-demo_stub-server2" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                      |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_stub-server2","args":{"text":"one"}} |
      | Done. |      |                                                                                |
    When the user prompts "call the stub"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                    |
      | user        | call the stub                                                                                                                                                                                           |
      | assistant   | tool call mcp {"tool":"echo","server":"plugin_hook-demo_stub-server2","args":{"text":"one"}}                                                                                                            |
      | tool result | mcp returned: stopped before "echo" of the server "plugin_hook-demo_stub-server2": PreToolUse:mcp__plugin_hook-demo_stub-server2__echo hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: no such call |
    Then the hooks' stub mcp server "plugin_hook-demo_stub-server2" of the plugin "user" has received no tool call

  @adapter-only
  Scenario: The hooks before and after a call inside the server's own proxy tool get the id of that call (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher                                 | form   |
      | before | PreToolUse  | mcp__plugin_hook-demo_stub-server__echo | script |
      | after  | PostToolUse | mcp__plugin_hook-demo_stub-server__echo | script |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks with tool "echo"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "MCP_DIRECT_TOOLS" set to "__none__"
    Given pi-mcp-adapter has given pi the proxy tool "mcp__plugin_hook_demo_stub_server_"
    Given the scripted model plays these steps:
      | reply | tool                               | arguments                             |
      |       | mcp__plugin_hook_demo_stub_server_ | {"tool":"echo","args":{"text":"one"}} |
      | Done. |                                    |                                       |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input     | tool response                                   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} |                                                 | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}]} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: No hook runs for a call inside the mcp tool whose arguments pi-mcp-adapter refuses itself (D-PO5-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event              | matcher |
      | before | PreToolUse         | *       |
      | failed | PostToolUseFailure | *       |
    Given the user has configured the hooks' stub mcp server "github" in the mcp-adapter.json file of the user scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "github" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                           |
      |       | mcp  | {"tool":"echo","server":"github","args":{"text":5}} |
      | Done. |      |                                                     |
    When the user prompts "call the stub"
    Then the hooks record no runs
    Then the hooks' stub mcp server "github" of the plugin "user" has received no tool call

  @adapter-only
  Scenario: A hook receives the configured MCP server's name and scope (D-CPL8-05)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event       | matcher              | form   |
      | full        | PreToolUse  | mcp__my-server__echo | script |
      | after       | PostToolUse | mcp__my-server__echo | script |
    Given the project holds a pi settings file
    Given the mcp implementation allows the project's plugin mcp servers
    Given the user has configured the hooks' stub mcp server "my-server" in the mcp-adapter.json file of the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "my-server" of the plugin "user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                  |
      |       | mcp  | {"tool":"echo","server":"my-server","args":{"text":"one"}} |
      | Done. |      |                                                            |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event       | session | tool name            | tool use id  | duration ms    | mcp server                              | tool input     | tool response                                                                                                       | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | mcp__my-server__echo | {tool use 1} |                | {"name":"my-server","source":"project"} | {"text":"one"} |                                                                                                                     | {project dir} |                 | full        | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | mcp__my-server__echo | {tool use 1} | {milliseconds} | {"name":"my-server","source":"project"} | {"text":"one"} | {"content":[{"type":"text","text":"echo:one"}],"structuredContent":{"content":[{"type":"text","text":"echo:one"}]}} | {project dir} |                 | after       | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @adapter-only
  Scenario: A failed call inside the mcp proxy runs the failure hook once with the original tool id
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event              | matcher                                 | form   |
      | full   | PreToolUse         | mcp__plugin_hook-demo_stub-server__echo | script |
      | failed | PostToolUseFailure | *                                       | script |
      | after  | PostToolUse        | mcp__plugin_hook-demo_stub-server__echo | script |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks, whose tool calls fail
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "MCP_DIRECT_TOOLS" set to "__none__"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                      |
      |       | mcp  | {"tool":"echo","server":"plugin_hook-demo_stub-server_","args":{"text":"one"}} |
      | Done. |      |                                                                                |
    When the user prompts "call the stub"
    Then the hooks record these runs in any order:
      | event              | session | tool name                               | tool use id  | duration ms    | mcp server                                                | tool input     | error           | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse         | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} |                | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} |                 |              | {project dir} |                 | full      | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {milliseconds} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"one"} | Error: echo:one | false        | {project dir} |                 | failed    | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |

  @builtin-only
  Scenario: PermissionRequest receives the configured MCP server's name and scope when PreToolUse asks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name      | version |
      | hook-demo | 1.0.0   |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event             | matcher                                 | form   | output                                                                                                                       |
      | guard | PreToolUse        | mcp__plugin_hook-demo_stub-server__echo | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"please confirm"}} |
      | check | PermissionRequest | mcp__plugin_hook-demo_stub-server__echo | script | {"hookSpecificOutput":{"hookEventName":"PermissionRequest","decision":{"behavior":"deny","message":"no echo"}}}              |
    Given the published plugin "hook-demo" of the marketplace "fixtures" has the stub mcp server "stub-server" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install hook-demo@fixtures --scope user", which did not fail
    Given a stand-in registers the stub mcp server "stub-server" of the plugin "hook-demo" with pi's built-in mcp
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub-server" of the plugin "hook-demo"
    Given the scripted model plays these steps:
      | reply | tool                                    | arguments                                                        |
      |       | tool_search                             | {"query": "mcp__plugin_hook_demo_stub_server__echo", "limit": 1} |
      |       | mcp__plugin_hook_demo_stub_server__echo | {"text": "ping"}                                                 |
      | Done. |                                         |                                                                  |
    When the user prompts "call the stub"
    Then the hooks record these runs:
      | event             | session | tool name                               | tool use id  | mcp server                                                | tool input      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                             | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | context window                 | model  |
      | PreToolUse        | first   | mcp__plugin_hook-demo_stub-server__echo | {tool use 1} | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   |                                | faux-1 |
      | PermissionRequest | first   | mcp__plugin_hook-demo_stub-server__echo |              | {"name":"plugin:hook-demo:stub-server","source":"plugin"} | {"text":"ping"} | {project dir} |                 | check     | {project dir}      | {home}/marketplaces/fixtures/plugins/hook-demo | {agent dir}/pi-claude-marketplace/data/fixtures/hook-demo | first                  | first             | 1          | 1                         | {pi pid}   | {"context_window_size":128000} | faux-1 |
