Feature: MCP server secrets

  A plugin's MCP server gets the secret that its fields name. Under pi-mcp-adapter, the entry of a
  server with a secret in its env or its headers holds a command that prints the secret when the
  server connects, and no secret. A server with a secret in its command, its arguments, or its address
  has no entry. Stub servers and a scripted model stand in for the real ones, and their answers and
  requests show the values.

  # A secret that the model reads in an answer has six characters, because a longer one would read as
  # [secret] there.
  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  @mcp
  Scenario: A server gets the saved secret that its env names (OPTSEC-01, OPTSEC-03, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: core-7:echo:ping                                                                                                              |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: core-7:echo:ping                                                                                    |

  @mcp
  Scenario: The model gets [secret] in the answer of a server that got the secret in its env (OPTSEC-01, D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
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

  @adapter-only
  Scenario: The entry of a server with a secret in its env holds a command, and only the secrets file holds the secret (OPTSEC-02, D-PO5-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    When the user lists the mcp tools pi offers
    Then pi offers these plugin mcp tools:
      | tool                          | active |
      | mcp__plugin_demo_tagged__echo | no     |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path, and its secret commands decoded:
      """
      {
        "args": [
          "demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": {
            "plugin": "demo@{home}/marketplaces/fixtures",
            "secretsFile": "{agent dir}/claude-plugins.secrets.json",
            "configFile": "{agent dir}/claude-plugins.json",
            "fieldClass": "plain",
            "parts": [
              {
                "kind": "secret",
                "key": "token"
              }
            ]
          }
        },
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 1800000,
        "lifecycle": "lazy-keep-alive",
        "openUi": false,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 1800000,
            "lifecycle": "lazy-keep-alive",
            "openUi": false
          }
        }
      }
      """
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |

  @mcp
  Scenario: A server is held back while the secrets file that its env needs cannot be read (D-PO5-01, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": dummy-value-7 } } } }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | advisories                                                                                                                                                           | unset options count | unset options required | notices                                                                                                                                                                 |
      | cascade            | info     | true         | 1 userConfig option not yet set (1 required) -- correct the user's claude-plugins.secrets.json first, and then run /claude:plugin configure demo@fixtures KEY=VALUE. | 1                   | 1                      |                                                                                                                                                                         |
      | mcp-config-notices | warning  | false        |                                                                                                                                                                      |                     |                        | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["token"],"reason":"unreadable"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_50c4b6a87a6b7b42}"
        },
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 1800000,
        "lifecycle": "lazy-keep-alive",
        "openUi": false,
        "disabled": true,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 1800000,
            "lifecycle": "lazy-keep-alive",
            "openUi": false
          },
          "withheld": {}
        }
      }
      """

  @mcp
  Scenario: A server of a plugin from another source with the same names gets no secret (OPTST-06, D-PO-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "other" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "Someone else" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | advisories                                                                                            | unset options count | unset options required | notices                                                                                                                                                               |
      | cascade            | info     | true         | 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. | 1                   | 1                      |                                                                                                                                                                       |
      | mcp-config-notices | warning  | false        |                                                                                                       |                     |                        | [{"kind":"option-blocked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["token"],"reason":"unset"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the project scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/other/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_3a682b5e5419c027}"
        },
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 1800000,
        "lifecycle": "lazy-keep-alive",
        "openUi": false,
        "disabled": true,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 1800000,
            "lifecycle": "lazy-keep-alive",
            "openUi": false
          },
          "withheld": {}
        }
      }
      """

  @mcp
  Scenario: A server that waits for a required secret starts with it after configure and a reload (D-PO5-01, D-PO1-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | advisories                                                                                            | unset options count | unset options required | notices                                                                                                                                                            |
      | cascade            | info     | true         | 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. | 1                   | 1                      |                                                                                                                                                                    |
      | mcp-config-notices | warning  | false        |                                                                                                       |                     |                        | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["token"],"reason":"unset"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user runs "/claude:plugin configure demo@fixtures token=core-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user reloads pi
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: core-7:echo:ping                                                                                                              |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: core-7:echo:ping                                                                                    |

  @mcp
  Scenario: A changed secret reaches the server at the next reload (D-PO5-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user runs "/claude:plugin configure demo@fixtures token=blue-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user reloads pi
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: blue-7:echo:ping                                                                                                              |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: blue-7:echo:ping                                                                                    |

  @adapter-only
  Scenario: An optional secret gives an empty text until the user saves it (D-PO5-01)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      |         | user        | call the stub                                                                 |
      |         | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      |         | tool result | mcp returned: echo:ping                                                       |
    When the user runs "/claude:plugin configure demo@fixtures token=core-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user reloads pi
    When the user prompts "call it again"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      |         | user        | call the stub                                                                 |
      |         | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      |         | tool result | mcp returned: echo:ping                                                       |
      |         | assistant   | Done.                                                                         |
      |         | user        | call it again                                                                 |
      |         | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      |         | tool result | mcp returned: core-7:echo:ping                                                |

  # An update of Node can move its executable, and the command in the entry then names an old path.
  @adapter-only
  Scenario: An entry whose command names another Node is written again when pi starts (D-PO5-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the secret commands of the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope name the node "/opt/old node/bin/node"
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: core-7:echo:ping                                                                                                              |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: core-7:echo:ping                                                                                    |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path, and its secret commands decoded:
      """
      {
        "args": [
          "demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": {
            "plugin": "demo@{home}/marketplaces/fixtures",
            "secretsFile": "{agent dir}/claude-plugins.secrets.json",
            "configFile": "{agent dir}/claude-plugins.json",
            "fieldClass": "plain",
            "parts": [
              {
                "kind": "secret",
                "key": "token"
              }
            ]
          }
        },
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 1800000,
        "lifecycle": "lazy-keep-alive",
        "openUi": false,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 1800000,
            "lifecycle": "lazy-keep-alive",
            "openUi": false
          }
        }
      }
      """

  @mcp
  Scenario: A remote server gets the saved secret that its header names (OPTSEC-01, OPTSEC-03, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header        | value                       |
      | Authorization | Bearer ${user_config.token} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the http mcp server "web" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "web" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the web server"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                     |
      |         | user        | call the web server                                                                                                                      |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_web__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                  |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_web__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_web__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_web__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_web__echo returned: echo:ping                                                                                           |
    Then every request that the http mcp server "web" receives has these headers:
      | authorization        |
      | Bearer dummy-value-7 |

  @adapter-only
  Scenario: A remote server uses OAuth only while the optional secret in its header is saved (D-PO5-01, D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"web": {"type": "http", "url": "${user_config.url}", "headers": {"X-Team": "${user_config.token}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Then the mcp-adapter.json entry "plugin_demo_web_" of the user scope is this, with its secret commands decoded:
      """
      {
        "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
        "headers": {
          "X-Team": "${PI_CLAUDE_MARKETPLACE_OPTION_50c4b6a87a6b7b42}"
        },
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 300000,
        "openUi": false,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 300000,
            "openUi": false
          },
          "authLeftOut": true
        }
      }
      """
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user reloads pi
    Then the mcp-adapter.json entry "plugin_demo_web_" of the user scope is this, with its secret commands decoded:
      """
      {
        "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
        "headers": {
          "X-Team": {
            "plugin": "demo@{home}/marketplaces/fixtures",
            "secretsFile": "{agent dir}/claude-plugins.secrets.json",
            "configFile": "{agent dir}/claude-plugins.json",
            "fieldClass": "remote",
            "parts": [
              {
                "kind": "secret",
                "key": "token"
              }
            ]
          }
        },
        "auth": "oauth",
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 300000,
        "openUi": false,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 300000,
            "openUi": false
          }
        }
      }
      """
    When the user rewrites the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": {} } } }
      """
    When the user reloads pi
    Then the mcp-adapter.json entry "plugin_demo_web_" of the user scope is this, with its secret commands decoded:
      """
      {
        "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
        "headers": {
          "X-Team": "${PI_CLAUDE_MARKETPLACE_OPTION_50c4b6a87a6b7b42}"
        },
        "directTools": "search",
        "toolPrefix": "mcp",
        "requestTimeoutMs": 300000,
        "openUi": false,
        "_piClaudeMarketplace": {
          "plugin": "demo",
          "marketplace": "fixtures",
          "defaultFields": {
            "requestTimeoutMs": 300000,
            "openUi": false
          },
          "authLeftOut": true
        }
      }
      """

  # The model's command names the secret by a pattern, so its own text is no hit of the search.
  @mcp
  Scenario: While a server uses a secret, no other process has it in its environment (OPTSEC-02)
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | other | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header        | value                       |
      | Authorization | Bearer ${user_config.token} |
    Given the published plugin "other" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"witness": {"stub": {"env": {"STUB_ENVIRONMENT_FILE": "server-environment.txt"}}}}}
      """
    Given the published plugin "other" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "env > \"$HOME/harness/hook-environment.txt\"" }
      ] }] } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install other@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the http mcp server "web" of the plugin "demo"
    Given the mcp implementation has listed the tools of the stub mcp server "witness" of the plugin "other"
    Given the scripted model calls the tool "echo" of these mcp servers through the mcp implementation, then calls bash with "awk 'BEGIN { for (name in ENVIRON) count += ENVIRON[name] ~ /dummy-value-[0-9]/; print count + 0 }'", and replies "Done.":
      | plugin | server  | arguments       |
      | demo   | web     | {"text":"ping"} |
      | other  | witness | {"text":"pong"} |
    When the user prompts "call both servers"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                          |
      |         | user        | call both servers                                                                                                                             |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_web__echo","args":{"text":"ping"}}                                                                    |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                       |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_other_witness__echo","args":{"text":"pong"}}                                                               |
      | adapter | tool result | mcp returned: echo:pong                                                                                                                       |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_web__echo","limit":1}                                                                        |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_web__echo: Echoes the text it is given.      |
      | builtin | assistant   | tool call mcp__plugin_demo_web__echo {"text":"ping"}                                                                                          |
      | builtin | tool result | mcp__plugin_demo_web__echo returned: echo:ping                                                                                                |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_other_witness__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_other_witness__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_other_witness__echo {"text":"pong"}                                                                                     |
      | builtin | tool result | mcp__plugin_other_witness__echo returned: echo:pong                                                                                           |
      |         | assistant   | tool call bash {"command":"awk 'BEGIN { for (name in ENVIRON) count += ENVIRON[name] ~ /dummy-value-[0-9]/; print count + 0 }'"}              |
      |         | tool result | bash returned: 0\n                                                                                                                            |
    Then every request that the http mcp server "web" receives has these headers:
      | authorization        |
      | Bearer dummy-value-7 |
    Then these files of the harness folder each hold the environment of a process in the scenario's home:
      | file                   |
      | server-environment.txt |
      | hook-environment.txt   |
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                          |
      | {agent dir}/claude-plugins.secrets.json       |
      | {home}/harness/mcp-server-http-requests.jsonl |

  @adapter-only
  Scenario: A server that prints its secret and stops reaches the model without it (OPTST-04, D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_REFUSAL": "cannot use ${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation, and saves its session
    Given the scripted model plays these steps:
      | reply | tool | arguments                          |
      |       | mcp  | {"connect": "plugin_demo_tagged_"} |
      | Done. |      |                                    |
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                              |
      | adapter | user        | call the stub                                                                                     |
      | adapter | assistant   | tool call mcp {"connect":"plugin_demo_tagged_"}                                                   |
      | adapter | tool result | mcp returned: Failed to connect to "plugin_demo_tagged_": Connection closed (cannot use [secret]) |
    Then the saved session holds these mcp tool results under the mcp implementation:
      | profile | tool | text                                                                                |
      | adapter | mcp  | Failed to connect to "plugin_demo_tagged_": Connection closed (cannot use [secret]) |
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |

  @mcp
  Scenario: A variable name inside a secret is filled from Pi's environment (D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "a-${PI_CM_SECRET_PART}" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "PI_CM_SECRET_PART" set to "blue"
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: a-blue:echo:ping                                                                                                              |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: a-blue:echo:ping                                                                                    |

  @mcp
  Scenario: A server gets the saved secret that its argument names (OPTSEC-01, OPTSEC-03, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user runs "/claude:plugin install demo@fixtures --scope user --config token=core-7"
    Then the command reports these results:
      | kind    | severity | needs reload | advisories           |
      | cascade | info     | true         | Configuration saved. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user reloads pi
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |

  @adapter-only
  Scenario: The model gets [secret] in the error text of a server that got the secret in an argument (OPTST-04, D-PO5-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with this text:
      """
      {
        "mcpServers": {
          "tagged": {
            "command": "node",
            "args": ["-e", "process.stderr.write('cannot use ' + process.argv[1]); process.exit(1)", "${user_config.token}"]
          }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-value-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation, and saves its session
    Given the scripted model plays these steps:
      | reply | tool | arguments                          |
      |       | mcp  | {"connect": "plugin_demo_tagged_"} |
      | Done. |      |                                    |
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                              |
      | adapter | user        | call the stub                                                                                     |
      | adapter | assistant   | tool call mcp {"connect":"plugin_demo_tagged_"}                                                   |
      | adapter | tool result | mcp returned: Failed to connect to "plugin_demo_tagged_": Connection closed (cannot use [secret]) |
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |

  @adapter-only
  Scenario: Saving a secret keeps the user's choices for its server and names the fields that no longer apply (D-PO5-03, D-08-02)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written these fields on the mcp server "plugin_demo_tagged_" in the mcp-adapter.json file of the user scope:
      """
      {"disabled": true, "directTools": true}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      |       | mcp  | {}                                                                  |
      | Done. |      |                                                                     |
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                            |
      | cascade            | info     | true         |                                                                                                                                                    |
      | mcp-config-notices | warning  | false        | [{"kind":"entry-fields-dropped","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_tagged_","fields":["directTools"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_tagged_": {
            "disabled": true
          }
        }
      }

      """
    When the user reloads pi
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: no tool mcp__plugin_demo_tagged__echo                           |
      | adapter | assistant   | tool call mcp {}                                                              |
      | adapter | tool result | mcp returned: server plugin_demo_tagged_ disabled                             |
    Then no stub mcp server receives a message

  @adapter-only
  Scenario: A reload names the fields that no longer apply after the user wrote a secret by hand (D-PO5-03, D-PO1-06)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written these fields on the mcp server "plugin_demo_tagged_" in the mcp-adapter.json file of the user scope:
      """
      {"directTools": true}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user rewrites the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                            |
      | mcp-config-notices | warning  | false        | [{"kind":"entry-fields-dropped","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_tagged_","fields":["directTools"]}] |
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |

  @mcp
  Scenario: A remote server gets the saved secret that its address names (OPTSEC-01, OPTSEC-03, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" whose address ends with "?key=${user_config.token}"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the http mcp server "web" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "web" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the web server"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                     |
      |         | user        | call the web server                                                                                                                      |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_web__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                  |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_web__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_web__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_web__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_web__echo returned: echo:ping                                                                                           |
    Then every request that the http mcp server "web" receives has the path and query "/mcp?key=core-7"

  @mcp
  Scenario: A server gets the saved secret that its command names (OPTSEC-01, OPTSEC-03, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "tagged" with these fields:
      """
      {"command": "${user_config.token}"}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=node", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {}
      }

      """

  @mcp
  Scenario: A server that waits for a required secret in its arguments starts with it after configure and a reload (D-PO5-01, D-PO1-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | advisories                                                                                            | unset options count | unset options required | notices                                                                                                                                                            |
      | cascade            | info     | true         | 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. | 1                   | 1                      |                                                                                                                                                                    |
      | mcp-config-notices | warning  | false        |                                                                                                       |                     |                        | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["token"],"reason":"unset"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user runs "/claude:plugin configure demo@fixtures token=core-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    When the user reloads pi
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |

  @adapter-only
  Scenario: Only the secrets file holds the secret of a server that runs without an entry (OPTSEC-02, D-PO5-01)
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | other | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "other" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"witness": {"stub": {"env": {"STUB_ENVIRONMENT_FILE": "server-environment.txt"}}}}}
      """
    Given the published plugin "other" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [
        { "type": "command", "command": "env > \"$HOME/harness/hook-environment.txt\"" }
      ] }] } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-value-7", which did not fail
    Given the user has run "/claude:plugin install other@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, the mcp implementation, and its debug log on, and saves its session
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "dummy-value-7/demo"
    Given the mcp implementation has listed the tools of the stub mcp server "witness" of the plugin "other"
    Given the scripted model calls the tool "echo" of these mcp servers through the mcp implementation, then calls bash with "awk 'BEGIN { for (name in ENVIRON) count += ENVIRON[name] ~ /dummy-value-[0-9]/; print count + 0 }'", and replies "Done.":
      | plugin | server  | arguments       |
      | demo   | tagged  | {"text":"ping"} |
      | other  | witness | {"text":"pong"} |
    When the user prompts "call both servers"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                             |
      | adapter | user        | call both servers                                                                                                                |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                    |
      | adapter | tool result | mcp returned: echo:ping                                                                                                          |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_other_witness__echo","args":{"text":"pong"}}                                                  |
      | adapter | tool result | mcp returned: echo:pong                                                                                                          |
      | adapter | assistant   | tool call bash {"command":"awk 'BEGIN { for (name in ENVIRON) count += ENVIRON[name] ~ /dummy-value-[0-9]/; print count + 0 }'"} |
      | adapter | tool result | bash returned: 0\n                                                                                                               |
    Then these files of the harness folder each hold the environment of a process in the scenario's home:
      | file                   |
      | server-environment.txt |
      | hook-environment.txt   |
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |
      | {home}/harness/mcp-stub-requests.jsonl  |

  @mcp
  Scenario: A server is held back while a secret would turn its argument into a home path (D-PG10-11, D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "tagged" with these fields:
      """
      {"env": {"STUB_TAG": "v1"}, "args": ["${user_config.token}"]}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the scripted model and the mcp implementation
    When the user runs "/claude:plugin install demo@fixtures --scope user --config token=~/x"
    Then the command reports these results:
      | kind               | severity | needs reload | advisories           | notices                                                                                                                                                                |
      | cascade            | info     | true         | Configuration saved. |                                                                                                                                                                        |
      | mcp-config-notices | warning  | false        |                      | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["token"],"reason":"home-path"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user reloads pi
    Then no stub mcp server receives a message

  @adapter-only
  Scenario: A load names the server that an entry of the user keeps from starting (D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the user has written these fields on the mcp server "plugin_demo_tagged_" in the mcp-adapter.json file of the user scope:
      """
      {"requestTimeoutMs": 5000}
      """
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                         |
      | mcp-config-notices | warning  | false        | [{"kind":"server-name-taken","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_tagged_","holder":"user-file"}] |
    Then no stub mcp server receives a message
    When the user removes the mcp server "plugin_demo_tagged_" from the mcp-adapter.json file of the user scope
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |

  @adapter-only
  Scenario: Of two servers whose names fold to one, the first one starts with its own secret, and a load names the other one (D-PO5-03, ANAME-03, OPTST-06)
    Given the marketplace "fixtures" offers these plugins:
      | name   | version |
      | demo   | 1.0.0   |
      | demo-a | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"a_b": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo-a" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo-a",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo-a" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"b": {"stub": {"plugin": "${user_config.token}/demo-a"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the user has run "/claude:plugin install demo-a@fixtures --scope user --config token=blue-8", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                     |
      | mcp-config-notices | warning  | false        | [{"kind":"server-name-taken","scope":"user","plugin":"demo-a","server":"plugin_demo-a_b_","holder":"installation"}] |
    Then the mcp implementation has listed the tools of the stub mcp server "a_b" of the plugin "core-7/demo"
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | a_b    | core-7/demo     |
      | a_b    | core-7/demo     |

  # No step waits for the listing of the tools, because a user can type at once.
  @adapter-only
  Scenario: The first prompt after a start has the tools of a server that runs without an entry (D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher                       |
      | before | PreToolUse | mcp__plugin_demo_tagged__echo |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model call 1 is offered the tool "mcp__plugin_demo_tagged_"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then the hooks record these runs:
      | event      | session | tool name                     | tool use id  | mcp server                                      | tool input      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | CLAUDE_PLUGIN_OPTION_TOKEN |
      | PreToolUse | first   | mcp__plugin_demo_tagged__echo | {tool use 1} | {"name":"plugin:demo:tagged","source":"plugin"} | {"text":"ping"} | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | core-7                     |

  @adapter-only
  Scenario: A server that lost its entry between two starts runs when pi-mcp-adapter loads first (D-PO5-03, D-PO1-06)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given pi runs with the scripted model and loads pi-mcp-adapter first
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: A server with a secret in its env gets it at a start of Pi that loads pi-mcp-adapter first (D-PO5-02, D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and loads pi-mcp-adapter first
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: core-7:echo:ping                                                |

  @mcp
  Scenario: A plugin that autoapply installs during a load has its server with the saved secret in the same session (D-PO5-03, D-MB-10)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given a config in scope user and layer local, with this text:
      """
      { "autoapply": true }
      """
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @mcp
  Scenario: A project that Pi does not trust starts no server without an entry (D-PO5-03)
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | other | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "other" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "other",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "other" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/other"}}}}
      """
    Given the mcp implementation allows the project's plugin mcp servers
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the user has run "/claude:plugin install other@fixtures --scope project --config token=blue-8", which did not fail
    Given the project holds a pi settings file
    Given pi runs with the scripted model and the mcp implementation in an untrusted project
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: A server that the user turned off in pi-mcp-adapter stays off, and it runs again after the user turned it on (D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user turns the mcp server "plugin_demo_tagged_" off with the command of pi-mcp-adapter
    When the user reloads pi
    Then the session reports no results
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |
    Then pi-mcp-adapter has reported the mcp servers of the plugin "demo@fixtures" of the user scope
    When the user runs "/claude:plugin info demo@fixtures --scope user"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                |
      | marketplace details autoupdate | false                                                                                      |
      | marketplace name               | fixtures                                                                                   |
      | marketplace scope              | user                                                                                       |
      | needs reload                   | false                                                                                      |
      | plugin components mcp          | [{"name":"plugin:demo:tagged","registeredName":"plugin_demo_tagged_","status":"disabled"}] |
      | plugin components resolved     | true                                                                                       |
      | plugin components skills       | demo-skill                                                                                 |
      | plugin id                      | demo@fixtures                                                                              |
      | plugin name                    | demo                                                                                       |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":true,"state":"set"}]           |
      | plugin reasons                 |                                                                                            |
      | plugin requires                | [{"companion":"mcp","missing":false}]                                                      |
      | plugin scope                   | user                                                                                       |
      | plugin status                  | installed                                                                                  |
      | plugin version                 | 1.0.0                                                                                      |
      | severity                       | info                                                                                       |
    When the user turns the mcp server "plugin_demo_tagged_" on with the command of pi-mcp-adapter
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: A server of a project that the user turned off stays off once its secret is saved, and it runs after the user turned it on (D-PO5-03)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user turns the mcp server "plugin_demo_tagged_" off with the command of pi-mcp-adapter
    When the user runs "/claude:plugin configure demo@fixtures token=core-7"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | configured |         | project | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    Then no stub mcp server receives a message
    When the user turns the mcp server "plugin_demo_tagged_" on with the command of pi-mcp-adapter
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: A server that the user turned off before an uninstall is off after an install with a secret, and it runs after the user turned it on (D-PO5-03, D-08-02)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user turns the mcp server "plugin_demo_tagged_" off with the command of pi-mcp-adapter
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=core-7"
    Then the command reports these results:
      | kind    | severity | needs reload | advisories           |
      | cascade | info     | true         | Configuration saved. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    Then no stub mcp server receives a message
    When the user turns the mcp server "plugin_demo_tagged_" on with the command of pi-mcp-adapter
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  # The user's file keeps the name of the server after the command, which writes only into the project's file.
  @adapter-only
  Scenario: A load names the user's own entry that keeps a server off after the user turned the server on in a project (D-PO5-03)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has disabled the mcp server "plugin_demo_tagged_" in the mcp-adapter.json file of the user scope
    Given the user has run "/claude:plugin configure demo@fixtures token=core-7", which did not fail
    Given the project holds a pi settings file
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user turns the mcp server "plugin_demo_tagged_" on with the command of pi-mcp-adapter
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                     |
      | mcp-config-notices | warning  | false        | [{"kind":"server-name-taken","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_tagged_","holder":"user-file"}] |
    When the user removes the mcp server "plugin_demo_tagged_" from the mcp-adapter.json file of the user scope
    When the user removes the mcp server "plugin_demo_tagged_" from the mcp-adapter.json file of the project scope
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: A load names the user's own entry that keeps the server of a project's plugin off after the user turned the server on (D-PO5-03)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --config token=core-7", which did not fail
    Given the user has written the mcp-adapter.json file of the user scope with this text:
      """
      {"mcpServers": {"plugin_demo_tagged_": {"disabled": true}}}
      """
    Given the project holds a pi settings file
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user turns the mcp server "plugin_demo_tagged_" on with the command of pi-mcp-adapter
    When the user reloads pi
    Then the session reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                        |
      | mcp-config-notices | warning  | false        | [{"kind":"server-name-taken","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_tagged_","holder":"user-file"}] |
    When the user removes the mcp server "plugin_demo_tagged_" from the mcp-adapter.json file of the user scope
    When the user removes the mcp server "plugin_demo_tagged_" from the mcp-adapter.json file of the project scope
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: Info shows the state of a server that runs without an entry as it does for one with an entry (OPTSEC-04, D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}, "plain": {"stub": {"plugin": "demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the mcp implementation has listed the tools of the stub mcp server "plain" of the plugin "demo"
    Given pi-mcp-adapter has reported the mcp servers of the plugin "demo@fixtures" of the user scope
    When the user runs "/claude:plugin info demo@fixtures --scope user"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                         |
      | marketplace details autoupdate | false                                                                                                                                                                               |
      | marketplace name               | fixtures                                                                                                                                                                            |
      | marketplace scope              | user                                                                                                                                                                                |
      | needs reload                   | false                                                                                                                                                                               |
      | plugin components mcp          | [{"name":"plugin:demo:plain","registeredName":"plugin_demo_plain_","status":"connected"},{"name":"plugin:demo:tagged","registeredName":"plugin_demo_tagged_","status":"connected"}] |
      | plugin components resolved     | true                                                                                                                                                                                |
      | plugin components skills       | demo-skill                                                                                                                                                                          |
      | plugin id                      | demo@fixtures                                                                                                                                                                       |
      | plugin name                    | demo                                                                                                                                                                                |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":true,"state":"set"}]                                                                                                    |
      | plugin reasons                 |                                                                                                                                                                                     |
      | plugin requires                | [{"companion":"mcp","missing":false}]                                                                                                                                               |
      | plugin scope                   | user                                                                                                                                                                                |
      | plugin status                  | installed                                                                                                                                                                           |
      | plugin version                 | 1.0.0                                                                                                                                                                               |
      | severity                       | info                                                                                                                                                                                |
    When the user runs "/claude:plugin list --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  @adapter-only
  Scenario: A plugin whose only server runs without an entry has no mcp-adapter.json (OPTSEC-04, D-PO5-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "core-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then the mcp configuration file "mcp-adapter.json" of the user scope does not exist

  @mcp
  Scenario: A server that runs without an entry has its secret in a new session too (OPTSEC-04, D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the user has started a new pi session
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |
      | tagged | core-7/demo     |

  @mcp
  Scenario: A server starts with its saved secret again after the user disabled and enabled its plugin (OPTSEC-04)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin enable demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @mcp
  Scenario: An install after an uninstall starts the server with the secret of the earlier installation (OPTSEC-04, D-PO-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                     |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                           |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  # Under pi's built-in mcp, a reset starts the servers in the pi it runs in (D-MB-10), so these
  # commands run in the pi of the scenario.
  @mcp
  Scenario Outline: A server has its saved secret after the user has run <command> (OPTSEC-04, D-PO-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/v2/demo", "env": {"STUB_TAG": "v2"}}}}}
      """
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    Given the user has run "/claude:plugin <command> --scope user", which did not fail
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/v2/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                        |
      |         | user        | call the stub                                                                                                                               |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | tool result | mcp returned: v2:echo:ping                                                                                                                  |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: v2:echo:ping                                                                                        |

    Examples:
      | command                 |
      | reinstall demo@fixtures |
      | update demo@fixtures    |
      | apply                   |
      | reset                   |

  @adapter-only
  Scenario: After a background update, a server that runs without an entry starts in its new version and has no entry, and only the secrets file holds its secret (D-PO5-01, D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given pi runs with the background update delay "0"
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-value-7", which did not fail
    Given the user has run "/claude:plugin marketplace autoupdate fixtures --scope user"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/v2/demo"}}}}
      """
    When the user sends the message "hello" in the tui session
    Then the tui session reports the notice "Plugin updated: demo · Run /reload to apply"
    Then the mcp-adapter.json file of the user scope names no mcp server
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |
    When pi runs with the scripted model and the mcp implementation
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "dummy-value-7/v2/demo"
    Then the mcp-adapter.json file of the user scope names no mcp server

  @adapter-only
  Scenario Outline: A server that ran without an entry is gone after the user has run <command> and reloaded pi (OPTSEC-04, D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      |       | mcp  | {}        |
      | Done. |      |           |
    Given the user has run "/claude:plugin <command> --scope user", which did not fail
    When the user reloads pi
    Then the session reports no results
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                     |
      | adapter | user        | call the stub            |
      | adapter | assistant   | tool call mcp {}         |
      | adapter | tool result | mcp returned: no servers |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

    Examples:
      | command                     |
      | disable demo@fixtures       |
      | uninstall demo@fixtures     |
      | marketplace remove fixtures |

  @adapter-only
  Scenario: An update that marks an option as sensitive takes the entry of its server away, and the server keeps the saved value (D-PO5-01, D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the mcp-adapter.json file of the user scope names these mcp servers:
      | name                |
      | plugin_demo_tagged_ |
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | updated |         | user  | 1.0.0 | 1.1.0 |
    Then the mcp-adapter.json file of the user scope names no mcp server
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: An update that moves a secret from an argument to env gives its server an entry again (D-PO5-01, D-PO5-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the mcp-adapter.json file of the user scope names no mcp server
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | updated |         | user  | 1.0.0 | 1.1.0 |
    Then the mcp-adapter.json file of the user scope names these mcp servers:
      | name                |
      | plugin_demo_tagged_ |
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: core-7:echo:ping                                                |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |
      | tagged | demo            |

  @adapter-only
  Scenario: An update that moves a secret from env to an argument takes the entry of its server away (D-PO5-01, D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.token}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the mcp-adapter.json file of the user scope names these mcp servers:
      | name                |
      | plugin_demo_tagged_ |
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | updated |         | user  | 1.0.0 | 1.1.0 |
    Then the mcp-adapter.json file of the user scope names no mcp server
    When the user reloads pi
    Then the session reports no results
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | demo            |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: A server of a trusted project that runs without an entry starts with no approval of pi-mcp-adapter (D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}, "plain": {"stub": {"plugin": "demo"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --config token=core-7", which did not fail
    Given the project holds a pi settings file
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core-7/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    Given pi-mcp-adapter has reported the mcp servers of the plugin "demo@fixtures" of the project scope
    When the user runs "/claude:plugin info demo@fixtures --scope project"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                |
      | marketplace details autoupdate | false                                                                                                                                                                                      |
      | marketplace name               | fixtures                                                                                                                                                                                   |
      | marketplace scope              | project                                                                                                                                                                                    |
      | needs reload                   | false                                                                                                                                                                                      |
      | plugin components mcp          | [{"name":"plugin:demo:plain","registeredName":"plugin_demo_plain_","status":"pending approval"},{"name":"plugin:demo:tagged","registeredName":"plugin_demo_tagged_","status":"connected"}] |
      | plugin components resolved     | true                                                                                                                                                                                       |
      | plugin components skills       | demo-skill                                                                                                                                                                                 |
      | plugin id                      | demo@fixtures                                                                                                                                                                              |
      | plugin name                    | demo                                                                                                                                                                                       |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":true,"state":"set"}]                                                                                                           |
      | plugin reasons                 |                                                                                                                                                                                            |
      | plugin requires                | [{"companion":"mcp","missing":false}]                                                                                                                                                      |
      | plugin scope                   | project                                                                                                                                                                                    |
      | plugin status                  | installed                                                                                                                                                                                  |
      | plugin version                 | 1.0.0                                                                                                                                                                                      |
      | severity                       | info                                                                                                                                                                                       |
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: echo:ping                                                       |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
      | tagged | core-7/demo     |

  @adapter-only
  Scenario: The user's server does not run in a project whose own server of the same name waits for an option (D-PO5-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=core-7", which did not fail
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true },
          "region": { "type": "string", "title": "Region", "description": "The region.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.token}/${user_config.region}"}}}}
      """
    Given the user has run "/claude:plugin update demo@fixtures --scope project", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures region=eu", which did not fail
    Given the mcp-adapter.json file of the project scope names no mcp server
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      {}
      """
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                          |
      | adapter | user        | call the stub                                                                 |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | adapter | tool result | mcp returned: no tool mcp__plugin_demo_tagged__echo                           |
    Then of all stub mcp servers these start, one after the other:
      | server | plugin argument |
