Feature: MCP server channels

  A local chat server takes its message from a plugin option and pushes it to Pi.
  Only a user-approved channel under pi-mcp-adapter may start a turn (PKND-04).
  A scripted model stands in for the user's model.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "channels": [{
          "server": "chat",
          "displayName": "Chat",
          "userConfig": {
            "message": { "type": "string", "title": "Message", "description": "Text to send.", "required": true }
          }
        }]
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"chat": {"stub": {"env": {"STUB_CHANNEL": "${user_config.message}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config chat.message=hello", which did not fail

  @adapter-only
  Scenario: A user enables channel messages from an installed plugin
    Given a config in scope user and layer base, with this text:
      """
      {
        "schemaVersion": 1,
        "marketplaces": { "fixtures": { "source": "{home}/marketplaces/fixtures" } },
        "plugins": { "demo@fixtures": { "allowChannels": true } },
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "chat.message": "hello" } } }
      }
      """
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "chat" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the stub mcp server sends the channel message "hello" and the user waits for an answer
    Then the model receives these calls:
      | call | role | text                                                        |
      | 1    | user | Channel message (external data)\n[demo@fixtures/chat] hello |

  @adapter-only
  Scenario: A channel stays silent by default
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "chat" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the stub mcp server sends the channel message "hello" and the user then prompts "status"
    Then the model receives these calls:
      | call | role | text   |
      | 1    | user | status |

  @adapter-only
  Scenario: A project cannot enable a user plugin's channel
    Given a config in scope project and layer base, with this text:
      """
      {
        "schemaVersion": 1,
        "marketplaces": { "fixtures": { "source": "{home}/marketplaces/fixtures" } },
        "plugins": { "demo@fixtures": { "allowChannels": true } }
      }
      """
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "chat" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the stub mcp server sends the channel message "hello" and the user then prompts "status"
    Then the model receives these calls:
      | call | role | text   |
      | 1    | user | status |

  @builtin-only
  Scenario: Pi keeps the channel server's tools without accepting its messages
    Given a config in scope user and layer base, with this text:
      """
      {
        "schemaVersion": 1,
        "marketplaces": { "fixtures": { "source": "{home}/marketplaces/fixtures" } },
        "plugins": { "demo@fixtures": { "allowChannels": true } },
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "chat.message": "hello" } } }
      }
      """
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "chat" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                        | arguments         |
      |       | tool_search                 | {"query": "echo"} |
      |       | mcp__plugin_demo_chat__echo | {"text": "ping"}  |
      | Done. |                             |                   |
    When the stub mcp server sends the channel message "hello" and the user then prompts "call the stub"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                  |
      | 1    | user        | call the stub                                                                         |
      | 2    | user        | call the stub                                                                         |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                                |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_chat__echo: Echoes the text it is given. |
      | 3    | user        | call the stub                                                                         |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                                |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_chat__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_chat__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_chat__echo returned: echo:ping                                       |
    When the user reloads pi
    Then the session reports these results:
      | kind       | severity | needs reload | header                                           | lines              |
      | diagnostic | warning  | false        | Incoming plugin messages require pi-mcp-adapter. | demo@fixtures/chat |
