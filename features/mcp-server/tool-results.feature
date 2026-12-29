Feature: MCP server tool results

  A server can print the user's secret into an answer or an error text, and Pi saves each tool
  result in the session file. So the extension puts [secret] in the place of each saved secret in
  the result of an MCP tool. Stub servers and a scripted model stand in for the real ones.

  # A stub server prints a fixed text in front of each answer. That text is the user's secret here,
  # so the answer holds the secret although no option of the plugin names a server.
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
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope

  @mcp
  Scenario: The model gets [secret] in the place of a secret in the answer of an MCP tool (OPTST-04, D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "dummy-value-7"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Given pi runs with the scripted model and the mcp implementation, and saves its session
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: [secret]:echo:ping                                                                                                            |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: [secret]:echo:ping                                                                                  |
    Then the saved session holds these mcp tool results under the mcp implementation:
      | profile | tool                          | text               |
      | adapter | mcp                           | [secret]:echo:ping |
      | builtin | mcp__plugin_demo_tagged__echo | [secret]:echo:ping |
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                                |
      | {agent dir}/claude-plugins.secrets.json             |
      | {agent dir}/mcp-adapter.json                        |
      | {agent dir}/pi-claude-marketplace/state.json        |
      | {home}/marketplaces/fixtures/plugins/demo/.mcp.json |

  @mcp
  Scenario: A PostToolUse hook gets the replaced answer of an MCP tool (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "dummy-value-7"}}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher                       |
      | after | PostToolUse | mcp__plugin_demo_tagged__echo |
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the hooks record these runs:
      | event       | session | tool name                     | tool use id  | duration ms    | mcp server                                      | tool input      | tool response                                                                                                                           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PostToolUse | first   | mcp__plugin_demo_tagged__echo | {tool use 1} | {milliseconds} | {"name":"plugin:demo:tagged","source":"plugin"} | {"text":"ping"} | {"content":[{"type":"text","text":"[secret]:echo:ping"}],"structuredContent":{"content":[{"type":"text","text":"[secret]:echo:ping"}]}} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | dummy-value-7              |

  @mcp
  Scenario: An answer with the secret from before a configure is replaced too (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "dummy-value-7"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-8"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: [secret]:echo:ping                                                                                                            |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: [secret]:echo:ping                                                                                  |

  @mcp
  Scenario: A secret of seven characters stays in the answer of an MCP tool (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "core-77"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=core-77"
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: core-77:echo:ping                                                                                                             |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: core-77:echo:ping                                                                                   |

  @mcp
  Scenario: The model gets [secret] in the place of a secret that a server printed as part of an address (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "https://stub.example/?key=dummy%2fvalue-7"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy/value-7"
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: https://stub.example/?key=[secret]:echo:ping                                                                                  |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: https://stub.example/?key=[secret]:echo:ping                                                        |

  # Under pi's built-in mcp, no server of a plugin starts without the installation record.
  @adapter-only
  Scenario: The model gets [secret] also when the installation record cannot be read (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Given the installation record of the user scope is not valid json
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      |         | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: [secret]:echo:ping                                              |

  @adapter-only
  Scenario: A user without a secret gets the whole answer when the installation record cannot be read (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "dummy-value-7"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the installation record of the user scope is not valid json
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      |         | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: dummy-value-7:echo:ping                                         |

  @mcp
  Scenario: The answer of an MCP tool is hidden while the user's secrets file cannot be read (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "dummy-value-7"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {"pluginSecrets":
      """
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                                                                                                       |
      |         | user        | call the stub                                                                                                                                                                                                              |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                              |
      | adapter | tool result | mcp returned: This result is hidden, because it can hold a saved secret and the claude-plugins.secrets.json of the user scope cannot be read. When the file is correct again, results are shown.                           |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                  |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                    |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: This result is hidden, because it can hold a saved secret and the claude-plugins.secrets.json of the user scope cannot be read. When the file is correct again, results are shown. |

  @mcp
  Scenario: The result of the bash tool stays as it is (D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "dummy-value-7"}}}}}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                 |
      |       | bash | {"command": "printf 'dummy-%s' value-7"} |
      | Done. |      |                                           |
    When the user prompts "print the token"
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | print the token                                        |
      | 2    | user        | print the token                                        |
      | 2    | assistant   | tool call bash {"command":"printf 'dummy-%s' value-7"} |
      | 2    | tool result | bash returned: dummy-value-7                           |
