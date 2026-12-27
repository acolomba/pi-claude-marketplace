Feature: MCP server saved options

  A plugin's MCP server gets the option values that stand in the user's claude-plugins.json, from
  the next reload on. A server whose option has no usable value is held back until the option gets
  one. Stub servers and a scripted model stand in for a plugin's real servers and a real model, and
  the servers' answers show the values.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  @mcp
  Scenario: A stdio server gets a changed option value after one reload (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                        |
      | adapter | 1    | user        | call the stub                                                                                                                               |
      | adapter | 2    | user        | call the stub                                                                                                                               |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: blue:echo:ping                                                                                                                |
      | builtin | 1    | user        | call the stub                                                                                                                               |
      | builtin | 2    | user        | call the stub                                                                                                                               |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                               |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: blue:echo:ping                                                                                      |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | core/demo       |
      | blue/demo       |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
  Scenario: A remote server gets the saved option values in its address and a header (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address.", "default": "http://127.0.0.1:9/mcp" },
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"web": {"type": "http", "url": "${user_config.url}", "headers": {"X-Team": "${user_config.team}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has saved the address of the http mcp server "web" as the option "url" of the plugin "demo@fixtures"
    Given the user has run "/claude:plugin configure demo@fixtures team=blue", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the http mcp server "web" of the plugin "demo"
    When the user lists the mcp tools pi offers
    Then pi offers these plugin mcp tools:
      | tool                       | active |
      | mcp__plugin_demo_web__echo | no     |
    Then every request that the http mcp server "web" receives has these headers:
      | x-team |
      | blue   |

  @mcp
  Scenario: A server of a project plugin gets the value that the user saved (D-PO1-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given the mcp implementation allows the project's plugin mcp servers
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    When the user reloads pi
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                        |
      | adapter | 1    | user        | call the stub                                                                                                                               |
      | adapter | 2    | user        | call the stub                                                                                                                               |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: blue:echo:ping                                                                                                                |
      | builtin | 1    | user        | call the stub                                                                                                                               |
      | builtin | 2    | user        | call the stub                                                                                                                               |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                               |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: blue:echo:ping                                                                                      |

  @mcp
  Scenario: A server gets the value of a hand edit after one reload (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "team": "blue" }
      """
    When the user reloads pi
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                        |
      | adapter | 1    | user        | call the stub                                                                                                                               |
      | adapter | 2    | user        | call the stub                                                                                                                               |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: blue:echo:ping                                                                                                                |
      | builtin | 1    | user        | call the stub                                                                                                                               |
      | builtin | 2    | user        | call the stub                                                                                                                               |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                               |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: blue:echo:ping                                                                                      |

  @mcp
  Scenario: An install whose required option has a saved value writes the server (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "picker" whose tool name argument is "${user_config.tool}"
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "tool": "reverse" } } } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "picker" of the plugin "demo"
    When the user lists the mcp tools pi offers
    Then pi offers these plugin mcp tools:
      | tool                             | active |
      | mcp__plugin_demo_picker__reverse | no     |

  @mcp
  Scenario: A variable name inside an option value is filled from Pi's environment (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "address": { "type": "string", "title": "Address", "description": "The address.", "default": "none" },
          "region": { "type": "string", "title": "Region", "description": "The region.", "default": "${PI_CM_NOT_SET:-eu}" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "${user_config.address} ${user_config.region}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "address": "https://${PI_CM_HOST}/${PI_CM_NOT_SET}" }
      """
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "PI_CM_HOST" set to "example.org"
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                        |
      | adapter | 1    | user        | call the stub                                                                                                                               |
      | adapter | 2    | user        | call the stub                                                                                                                               |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: https://example.org/${PI_CM_NOT_SET} eu:echo:ping                                                                             |
      | builtin | 1    | user        | call the stub                                                                                                                               |
      | builtin | 2    | user        | call the stub                                                                                                                               |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                               |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: https://example.org/${PI_CM_NOT_SET} eu:echo:ping                                                   |

  @mcp
  Scenario: An option value cannot read a credential or the option of another plugin (D-PO1-05, AVAR-05)
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name  | version |
      | other | 1.0.0   |
    Given the published plugin "other" of the marketplace "extras" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "other",
        "version": "1.0.0",
        "userConfig": {
          "word": { "type": "string", "title": "Word", "description": "The word.", "default": "of-other" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "The note.", "default": "none" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "${user_config.note}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install other@extras --scope user", which did not fail
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "note": "[${MCP_CLIENT_SECRET}][${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}]" }
      """
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "MCP_CLIENT_SECRET" set to "dummy-credential"
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                        |
      | adapter | 1    | user        | call the stub                                                                                                                               |
      | adapter | 2    | user        | call the stub                                                                                                                               |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: [][${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}]:echo:ping                                                                |
      | builtin | 1    | user        | call the stub                                                                                                                               |
      | builtin | 2    | user        | call the stub                                                                                                                               |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                               |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: [][${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}]:echo:ping                                      |

  @mcp
  Scenario: A server field cannot read the option of another plugin (D-PO1-05)
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name  | version |
      | other | 1.0.0   |
    Given the published plugin "other" of the marketplace "extras" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "other",
        "version": "1.0.0",
        "userConfig": {
          "word": { "type": "string", "title": "Word", "description": "The word.", "default": "of-other" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "[${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}][${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152:-none}][$env:PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152][{env:PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}]"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install other@extras --scope user", which did not fail
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                                                                                                                                                  |
      | adapter | 1    | user        | call the stub                                                                                                                                                                                                                                                         |
      | adapter | 2    | user        | call the stub                                                                                                                                                                                                                                                         |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                                                                         |
      | adapter | 2    | tool result | mcp returned: [${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}][${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152:-none}][$env:PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152][{env:PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}]:echo:ping                           |
      | builtin | 1    | user        | call the stub                                                                                                                                                                                                                                                         |
      | builtin | 2    | user        | call the stub                                                                                                                                                                                                                                                         |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                                             |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                                           |
      | builtin | 3    | user        | call the stub                                                                                                                                                                                                                                                         |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                                             |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                                           |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                                                               |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: [${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}][${PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152:-none}][$env:PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152][{env:PI_CLAUDE_MARKETPLACE_OPTION_dfe5a3203c6b2152}]:echo:ping |

  @mcp
  Scenario: Option values that stand side by side reach a server as the joined text (D-PO1-05, AVAR-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "host": { "type": "string", "title": "Host", "description": "The host.", "default": "none" },
          "path": { "type": "string", "title": "Path", "description": "The path.", "default": "none" },
          "start": { "type": "string", "title": "Start", "description": "The start.", "default": "none" },
          "end": { "type": "string", "title": "End", "description": "The end.", "default": "none" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "${user_config.host}${user_config.path} ${user_config.start}${user_config.end} ${user_config.start}${PI_CM_NOTHING:-}${user_config.end}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "host": "example.org", "path": "/api", "start": "{env", "end": ":MCP_CLIENT_SECRET}" }
      """
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "MCP_CLIENT_SECRET" set to "dummy-credential"
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                        |
      | adapter | 1    | user        | call the stub                                                                                                                               |
      | adapter | 2    | user        | call the stub                                                                                                                               |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: example.org/api {env:MCP_CLIENT_SECRET} {env:MCP_CLIENT_SECRET}:echo:ping                                                     |
      | builtin | 1    | user        | call the stub                                                                                                                               |
      | builtin | 2    | user        | call the stub                                                                                                                               |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                               |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: example.org/api {env:MCP_CLIENT_SECRET} {env:MCP_CLIENT_SECRET}:echo:ping                           |

  @mcp
  Scenario: Values with a withheld variable between them reach a server as the joined text (D-PO1-05, AVAR-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "end": { "type": "string", "title": "End", "description": "The end.", "default": "none" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "${PI_CM_NOTHING:-$env}${CLAUDE_CODE_OAUTH_TOKEN:-}${PI_CM_NOTHING:-:MCP_CLIENT_SECRET} ${PI_CM_NOTHING:-{env}${CLAUDE_CODE_OAUTH_TOKEN:-}${user_config.end}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "end": ":MCP_CLIENT_SECRET}" }
      """
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "MCP_CLIENT_SECRET" set to "dummy-credential"
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                        |
      | adapter | 1    | user        | call the stub                                                                                                                               |
      | adapter | 2    | user        | call the stub                                                                                                                               |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: $env:MCP_CLIENT_SECRET {env:MCP_CLIENT_SECRET}:echo:ping                                                                      |
      | builtin | 1    | user        | call the stub                                                                                                                               |
      | builtin | 2    | user        | call the stub                                                                                                                               |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                               |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_tagged__echo returned: $env:MCP_CLIENT_SECRET {env:MCP_CLIENT_SECRET}:echo:ping                                            |

  @adapter-only
  Scenario: A server keeps the old option value until the reload when the new one does not fit (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 3 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "count-${user_config.count}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures count=5", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the user has reloaded pi
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "count": "many" }
      """
    Given the user has run "/claude:plugin marketplace list", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: count-5:echo:ping                                               |

  @adapter-only
  Scenario: A server keeps the old option value until the reload when the plugin does not declare the option and the value is gone (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 3 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "count-${user_config.extra}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "extra": 5 }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the user has reloaded pi
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "count": 4 }
      """
    Given the user has run "/claude:plugin marketplace list", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: count-5:echo:ping                                               |

  @adapter-only
  Scenario: A held-back server runs after its option gets a value and pi reloads (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    When pi-mcp-adapter lists the tools of the stub mcp server "tagged" of the plugin "blue/demo"
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: blue:echo:ping                                                  |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | blue/demo       |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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

  @adapter-only
  Scenario: A reload holds back a server whose saved option value no longer fits, and the plugin's other server runs (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 3 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.count}/demo", "env": {"STUB_TAG": "${user_config.count}"}}}, "plain": {"stub": {}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "3/demo"
    Given pi-mcp-adapter has listed the tools of the stub mcp server "plain" of the plugin "demo"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "count": "many" }
      """
    Given the config bytes of the user scope are remembered
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      |       | mcp  | {"tool": "mcp__plugin_demo_plain__echo", "args": {"text": "ping"}}  |
      | Done. |      |                                                                     |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | count: It takes a number., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: no tool mcp__plugin_demo_tagged__echo                           |
      | 3    | user        | call the stub                                                                 |
      | 3    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 3    | tool result | mcp returned: no tool mcp__plugin_demo_tagged__echo                           |
      | 3    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_plain__echo","args":{"text":"ping"}}  |
      | 3    | tool result | mcp returned: echo:ping                                                       |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | 3/demo          |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_c2095dd3b50dcda7}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_c2095dd3b50dcda7}"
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
    Then the config bytes of the user scope are unchanged

  @adapter-only
  Scenario: A reload holds back each server that names an option while the saved options cannot be read (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}, "plain": {"stub": {}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given pi-mcp-adapter has listed the tools of the stub mcp server "plain" of the plugin "demo"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      ["demo@fixtures"]
      """
    Given the config bytes of the user scope are remembered
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      |       | mcp  | {"tool": "mcp__plugin_demo_plain__echo", "args": {"text": "ping"}}  |
      | Done. |      |                                                                     |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                              | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | The saved values of team cannot be read, because "pluginConfigs" in claude-plugins.json is not an object., Correct the user's claude-plugins.json, and then run /reload. | false           |       |                  |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: no tool mcp__plugin_demo_tagged__echo                           |
      | 3    | user        | call the stub                                                                 |
      | 3    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 3    | tool result | mcp returned: no tool mcp__plugin_demo_tagged__echo                           |
      | 3    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_plain__echo","args":{"text":"ping"}}  |
      | 3    | tool result | mcp returned: echo:ping                                                       |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | core/demo       |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
    Then the config bytes of the user scope are unchanged

  @adapter-only
  Scenario: A reload holds back a server whose option got a home path after the install (D-PG10-11, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given the user has run "/claude:plugin configure demo@fixtures team=~/tools", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user reloads pi
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: no tool mcp__plugin_demo_tagged__echo                           |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | core/demo       |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the user scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
  Scenario: An install whose saved option value does not fit holds the server back and names the option (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 3 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--count", "${user_config.count}"]}, "plain": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "count": "many" }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                               | notices                                                                                                                                                             |
      | cascade            | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                     |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                          | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"keyed","marketplace":"fixtures","names":["count"],"reason":"refused"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_keyed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--count",
              "${PI_CLAUDE_MARKETPLACE_OPTION_c2095dd3b50dcda7}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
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
          },
          "plugin_demo_plain_": {
            "command": "pi-features-absent-mcp-server",
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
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
        }
      }

      """

  @mcp
  Scenario: The notices of an install name a secret that a server cannot get and an option that the plugin does not declare (D-PO4-04, D-PO1-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 3 },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.count}", "${user_config.token}"]}, "tagged": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.region}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "count": "many", "token": "dummy" }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                               | notices                                                                                                                                                                                                                                                                                                                                                      |
      | cascade            | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                                                                                                                                                                                                              |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                          | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"keyed","marketplace":"fixtures","names":["token"],"reason":"secret"},{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["region"],"reason":"unset","undeclared":["region"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  @mcp
  Scenario: A saved value that is too long for a variable is reported for an option that the plugin does not declare, with the file to correct (D-PO1-05, D-PO1-08)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.region}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to save "漢", 50000 times in a row, as the option "region" of the plugin "demo@fixtures"
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                               | notices                                                                                                                                                                                        |
      | cascade            | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                                                |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                          | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["region"],"reason":"too-long","undeclared":["region"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | region is too long for an environment variable (over 128 KB)., /claude:plugin configure cannot save region, because the plugin does not declare it. Change or remove the value by hand in the entry of demo@fixtures in "pluginConfigs" in the user's claude-plugins.json, and then run /reload. | false           |       |                  |

  @mcp
  Scenario: An install whose filled option value is too long for a variable holds the server back and says so (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "The note.", "default": "short" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "${user_config.note}"}}}, "plain": {"stub": {}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to save "${PI_CM_WORD}", 5000 times in a row, as the option "note" of the plugin "demo@fixtures"
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "PI_CM_WORD" set to "a word of thirty characters ok"
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                              |
      | cascade            | info     | true         |                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["note"],"reason":"too-long"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  @mcp
  Scenario: The other server of a plugin runs while an option value is too long for a variable (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "The note.", "default": "short" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"env": {"STUB_TAG": "${user_config.note}"}}}, "plain": {"stub": {}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to save "${PI_CM_WORD}", 5000 times in a row, as the option "note" of the plugin "demo@fixtures"
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "PI_CM_WORD" set to "a word of thirty characters ok"
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the mcp implementation has listed the tools of the stub mcp server "plain" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "plain" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                       |
      | adapter | 1    | user        | call the stub                                                                                                                              |
      | adapter | 2    | user        | call the stub                                                                                                                              |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_plain__echo","args":{"text":"ping"}}                                                               |
      | adapter | 2    | tool result | mcp returned: echo:ping                                                                                                                    |
      | builtin | 1    | user        | call the stub                                                                                                                              |
      | builtin | 2    | user        | call the stub                                                                                                                              |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_plain__echo","limit":1}                                                                   |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_plain__echo: Echoes the text it is given. |
      | builtin | 3    | user        | call the stub                                                                                                                              |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_plain__echo","limit":1}                                                                   |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_plain__echo: Echoes the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_plain__echo {"text":"ping"}                                                                                     |
      | builtin | 3    | tool result | mcp__plugin_demo_plain__echo returned: echo:ping                                                                                           |

  @mcp
  Scenario: An install while the saved options cannot be read holds the server back and says so (D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--team", "${user_config.team}"]}, "plain": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      ["demo@fixtures"]
      """
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                                                                                      | notices                                                                                                                                                               |
      | cascade            | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- correct the user's claude-plugins.json first, and then run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                       |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                                                                                 | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"keyed","marketplace":"fixtures","names":["team"],"reason":"unreadable"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_keyed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--team",
              "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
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
          },
          "plugin_demo_plain_": {
            "command": "pi-features-absent-mcp-server",
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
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
        }
      }

      """

  @adapter-only
  Scenario: A project plugin's server gets the saved value at a fresh start of pi (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures team=blue", which did not fail
    Given the project holds a pi settings file
    Given pi-mcp-adapter allows project mcp servers for the user
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: blue:echo:ping                                                  |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | blue/demo       |

  @adapter-only
  Scenario: A held-back server of a project plugin runs after a hand edit and one reload when pi-mcp-adapter loads first (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given pi-mcp-adapter allows project mcp servers for the user
    Given pi runs with the scripted model and loads pi-mcp-adapter first
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "team": "blue" } } } }
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user reloads pi
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: blue:echo:ping                                                  |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | blue/demo       |

  @adapter-only
  Scenario: A reload changes no server entry of a project that Pi does not trust (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true },
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 3 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"held": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.team}"]}, "live": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.count}"]}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given pi runs with the scripted model and these companions in an untrusted project:
      | companion      |
      | pi-mcp-adapter |
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "team": "blue", "count": "many" } } } }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid options | project | count: It takes a number., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_held_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "${PI_CLAUDE_MARKETPLACE_OPTION_79e27a896a32f1b0}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"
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
          },
          "plugin_demo_live_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "${PI_CLAUDE_MARKETPLACE_OPTION_3cfdc519a53a59e4}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"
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
        }
      }

      """

  @adapter-only
  Scenario: A server keeps the old option value until the reload when the new one is a home path (D-PG10-11, D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given the user has reloaded pi
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "team": "~/tools" }
      """
    Given the user has run "/claude:plugin marketplace list", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: core:echo:ping                                                  |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | core/demo       |

  @adapter-only
  Scenario: Configure releases a held-back server of a project plugin, and it runs after one reload (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds a pi settings file
    Given pi-mcp-adapter allows project mcp servers for the user
    Given pi runs with the scripted model and loads pi-mcp-adapter first
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | configured |         | project | 1.0.0   |
    Then the mcp-adapter.json entry "plugin_demo_tagged_" of the project scope is this, apart from the stub's command and path:
      """
      {
        "args": [
          "${PI_CLAUDE_MARKETPLACE_OPTION_79e27a896a32f1b0}/demo",
          "tagged"
        ],
        "env": {
          "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
          "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo",
          "STUB_TAG": "${PI_CLAUDE_MARKETPLACE_OPTION_79e27a896a32f1b0}"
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
    When the user reloads pi
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub                                                                 |
      | 2    | user        | call the stub                                                                 |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: blue:echo:ping                                                  |

  @adapter-only
  Scenario: Configure names each server that is still held back (D-PO1-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true },
          "region": { "type": "string", "title": "Region", "description": "The region.", "required": true },
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"team": {"command": "pi-features-absent-mcp-server", "args": ["--team", "${user_config.team}"]}, "region": {"command": "pi-features-absent-mcp-server", "args": ["--region", "${user_config.region}"]}, "homed": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.tool}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    When the user runs "/claude:plugin configure demo@fixtures team=blue tool=~/tools"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                                                                                                                                                                |
      | cascade            | info     | true         |                                                                                                                                                                                                                                                                                                                                        |
      | mcp-config-notices | warning  | false        | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"region","marketplace":"fixtures","names":["region"],"reason":"unset"},{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"homed","marketplace":"fixtures","names":["tool"],"reason":"home-path"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |

  @adapter-only
  Scenario: Configure keeps the saved value when mcp-adapter.json cannot be written, and warns (D-PO1-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--team", "${user_config.team}"]}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project scope directory that holds the mcp-adapter.json the install wrote is read-only
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons           | scope   | version | cause chain                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | configured | permission denied | project | 1.0.0   | The option values are saved, but the project-scope mcp-adapter.json could not be brought up to date. Run /reload to try again., {mcp-adapter.json write error} | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "team": "blue"
            }
          }
        }
      }

      """

  @mcp
  Scenario: An install holds a server back when the value of its option comes from the secrets file (D-PO4-04)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "region": { "type": "string", "title": "Region", "description": "The region.", "default": "north" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--region", "${user_config.region}"]}, "plain": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "dummy-value-7" } } } }

      """
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                             |
      | cascade            | info     | true         |                                                                                                                                                                     |
      | mcp-config-notices | warning  | false        | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"keyed","marketplace":"fixtures","names":["region"],"reason":"secret","resavable":["region"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_keyed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--region",
              "${PI_CLAUDE_MARKETPLACE_OPTION_e1f47d52a515b0b8}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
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
          },
          "plugin_demo_plain_": {
            "command": "pi-features-absent-mcp-server",
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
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
        }
      }

      """

  @adapter-only
  Scenario: Saving a secret holds back the server that names it (D-PO4-04)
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
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--token", "${user_config.token}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                            |
      | cascade            | info     | true         |                                                                                                                                                                    |
      | mcp-config-notices | warning  | false        | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"keyed","marketplace":"fixtures","names":["token"],"reason":"secret"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_keyed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--token",
              "${PI_CLAUDE_MARKETPLACE_OPTION_50c4b6a87a6b7b42}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{agent dir}/pi-claude-marketplace/data/fixtures/demo"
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
        }
      }

      """

  @adapter-only
  Scenario: A value saved before Pi trusted the project reaches the project's server once Pi trusts the project (D-PO-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "title": { "type": "string", "title": "Title", "description": "The title.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"titled": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.title}"]}}}
      """
    Given the project holds a pi settings file
    Given pi runs with the scripted model in an untrusted project
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --config title=dummy-value-7", which did not fail
    Given the user has chosen to trust the project
    When the user restarts pi with pi-mcp-adapter
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_titled_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "${PI_CLAUDE_MARKETPLACE_OPTION_57bf2e90940ce177}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"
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
        }
      }

      """

  @adapter-only
  Scenario: A server that waits for a value in the secrets file that the plugin does not mark gets it once the user saves it again (D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "title": { "type": "string", "title": "Title", "description": "The title." },
          "mode": { "type": "string", "title": "Mode", "description": "The mode." },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"titled": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.title}"]}, "both": {"command": "pi-features-absent-mcp-server", "args": ["${user_config.title}", "${user_config.token}"]}}}
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "title": "dummy-value-7", "token": "dummy-value-8" } } } }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                                                                                                                                                                                                                                       |
      | cascade            | info     | true         |                                                                                                                                                                                                                                                                                                                                                                                               |
      | mcp-config-notices | warning  | false        | [{"kind":"option-blocked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"titled","marketplace":"fixtures","names":["title"],"reason":"secret","resavable":["title"]},{"kind":"option-blocked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"both","marketplace":"fixtures","names":["title","token"],"reason":"secret","resavable":["title"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | configured |         | project | 1.0.0   |
    When the user runs "/claude:plugin configure demo@fixtures title=dummy-value-7"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                              |
      | cascade            | info     | true         |                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        | [{"kind":"option-blocked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"both","marketplace":"fixtures","names":["token"],"reason":"secret"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | configured |         | project | 1.0.0   |
    When the user reloads pi
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "mode": "slow",
              "title": "dummy-value-7"
            }
          }
        }
      }

      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "options": {
              "token": "dummy-value-8"
            },
            "marketplace": "fixtures"
          }
        }
      }

      """
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_titled_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "${PI_CLAUDE_MARKETPLACE_OPTION_57bf2e90940ce177}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"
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
          },
          "plugin_demo_both_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "${PI_CLAUDE_MARKETPLACE_OPTION_57bf2e90940ce177}",
              "${PI_CLAUDE_MARKETPLACE_OPTION_3a682b5e5419c027}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"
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
        }
      }

      """

  @mcp
  Scenario Outline: A server of a plugin from another source with the same names gets no saved value (OPTST-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"mine": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.mode}"}}}}}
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
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"theirs": {"stub": {"plugin": "demo", "env": {"STUB_TAG": "${user_config.mode}"}}}}}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the project holds a pi settings file
    Given the mcp implementation allows the project's plugin mcp servers
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "<server>" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "<server>" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the stub"
    Then the model receives these complete mcp calls:
      | profile | call | role | text |
      | adapter | 1 | user | call the stub |
      | adapter | 2 | user | call the stub |
      | adapter | 2 | assistant | tool call mcp {"tool":"mcp__plugin_demo_<server>__echo","args":{"text":"ping"}} |
      | adapter | 2 | tool result | mcp returned: <value>:echo:ping |
      | builtin | 1 | user | call the stub |
      | builtin | 2 | user | call the stub |
      | builtin | 2 | assistant | tool call tool_search {"query":"mcp__plugin_demo_<server>__echo","limit":1} |
      | builtin | 2 | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_<server>__echo: Echoes the text it is given. |
      | builtin | 3 | user | call the stub |
      | builtin | 3 | assistant | tool call tool_search {"query":"mcp__plugin_demo_<server>__echo","limit":1} |
      | builtin | 3 | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_<server>__echo: Echoes the text it is given. |
      | builtin | 3 | assistant | tool call mcp__plugin_demo_<server>__echo {"text":"ping"} |
      | builtin | 3 | tool result | mcp__plugin_demo_<server>__echo returned: <value>:echo:ping |

    Examples:
      | server | value |
      | mine | slow |
      | theirs | fast |
