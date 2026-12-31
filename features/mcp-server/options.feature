Feature: MCP server options

  A plugin's MCP servers receive the plugin's options under both MCP implementations (PG-CORE-03,
  D-PG10-11, D-PG10-12). An install writes a reference to each option's variable, and no option
  value, in all five fields of an entry (D-PG10-11, D-PG10-20). A server that names an option with
  no usable value is held back in mcp-adapter.json and reported (D-PO1-05), and so is one that names
  an option of a record whose options do not parse (D-PG10-25). A reload that cannot write the file
  reports it as failed and goes on (NFR-2). A remote server uses OAuth only while the option in its
  header has a text (D-PO1-06). The user's own changes of an entry stay while option values come and
  go (D-PO1-05, D-PO1-06). A stdio stub server and a loopback HTTP server stand in for real servers,
  and a local marketplace for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  @mcp
  Scenario: A server that names a plugin option with no value is held back in mcp-adapter.json, and the install says so (PG-CORE-03, D-PO1-05)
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
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--token", "${user_config.token}"]}, "plain": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                                            | notices                                                                                                                                                           |
      | cascade            | info     | true         | 1                   | 1                      | 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                   |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                                       | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"keyed","marketplace":"fixtures","names":["token"],"reason":"unset"}] |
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
  Scenario: A server of a plugin with no options keeps its option reference as written (D-PG10-21)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--token", "${user_config.token}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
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
              "--token",
              "${user_config.token}"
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
  Scenario: A server whose command a plugin option would turn into a home path is held back, and the install says so (D-PG10-11, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "~/bin/tool" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"homed": {"command": "${user_config.tool}"}, "plain": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                               | notices                                                                                                                                                              |
      | cascade            | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                          | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"homed","marketplace":"fixtures","names":["tool"],"reason":"home-path"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_homed_": {
            "command": "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}",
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
  Scenario: A server whose argument starts with a plugin option that holds a home path is held back, and the install says so (D-PG10-11, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "~/bin/tool" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"homed": {"command": "pi-features-absent-mcp-server", "args": ["--tool", "${user_config.tool}"]}, "plain": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                               | notices                                                                                                                                                              |
      | cascade            | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                          | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"homed","marketplace":"fixtures","names":["tool"],"reason":"home-path"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_homed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--tool",
              "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}"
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
  Scenario: A server whose command starts with an option without text and then one with a home path is held back, and the install says so (D-PG10-11, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "wrap": { "type": "string", "title": "Wrap", "description": "The program that wraps the tool." },
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "~/bin/tool" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"homed": {"command": "${user_config.wrap}${user_config.tool}"}, "plain": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                                | notices                                                                                                                                                              |
      | cascade            | info     | true         | 2                   | 0                      | 2 userConfig options not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                           | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"homed","marketplace":"fixtures","names":["tool"],"reason":"home-path"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  @mcp
  Scenario: A server is held back when only variables without text stand before an option with a home path, and the install says so (D-PG10-11, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "~/bin/tool" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {
        "mcpServers": {
          "defaulted": { "command": "${PI_CM_NOTHING:-}${user_config.tool}" },
          "unset": { "command": "${PI_CM_NOTHING}${user_config.tool}" },
          "withheld": { "command": "pi-features-absent-mcp-server", "args": ["${CLAUDE_CODE_OAUTH_TOKEN:-}${user_config.tool}"] },
          "prefixed": { "command": "${HOME}${user_config.tool}" },
          "named": { "command": "pi-features-absent-mcp-server", "args": ["${PI_CM_NOTHING:-tool=}${user_config.tool}"] }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                               | notices                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
      | cascade            | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                          | [{"kind":"variables-missing","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_unset_","names":["PI_CM_NOTHING"]}]                                                                                                                                                                                                                                                                                                                                                                   |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                          | [{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"defaulted","marketplace":"fixtures","names":["tool"],"reason":"home-path"},{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"unset","marketplace":"fixtures","names":["tool"],"reason":"home-path"},{"kind":"option-blocked","scope":"user","file":"mcp-adapter.json","plugin":"demo","server":"withheld","marketplace":"fixtures","names":["tool"],"reason":"home-path"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  @adapter-only
  Scenario: The entry of a server that names a plugin option holds a reference and no option value (PG-CORE-03, D-PG10-11)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--tool", "${user_config.tool}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | unset options count | unset options required | advisories                                                                               |
      | cascade | info     | true         | 1                   | 0                      | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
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
              "--tool",
              "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}"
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
  Scenario: A plugin option reaches an argument of a stdio server (PG-CORE-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "picker" whose tool name argument is "${user_config.tool}"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "picker" of the plugin "demo"
    When the user lists the mcp tools pi offers
    Then pi offers these plugin mcp tools:
      | tool                             | active |
      | mcp__plugin_demo_picker__reverse | no     |

  @adapter-only
  Scenario: A plugin option reaches the command and the environment of a stdio server (PG-CORE-03)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "node" set to the node executable that runs stub mcp servers:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "node": { "type": "string", "title": "Node", "description": "The node executable." },
          "tag": { "type": "string", "title": "Tag", "description": "The tag.", "default": "opted" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "tagged" with these fields:
      """
      {"command": "${user_config.node}", "env": {"STUB_TAG": "${user_config.tag}"}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "demo"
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
      | 2    | tool result | mcp returned: opted:echo:ping                                                 |

  @adapter-only
  Scenario: A plugin option reaches the url and a header of a remote server (PG-CORE-03)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"web": {"type": "http", "oauth": {"xaa": true}, "url": "${user_config.url}", "headers": {"X-Team": "${user_config.team}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the http mcp server "web"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                        |
      |       | mcp  | {"tool": "mcp__plugin_demo_web__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                  |
    When the user prompts "call the web server"
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | call the web server                                                        |
      | 2    | user        | call the web server                                                        |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_web__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: echo:ping                                                    |
    Then the http mcp server "web" receives these json-rpc requests:
      | request                        | x-team | mcp-protocol-version |
      | POST initialize                | core   | (none)               |
      | POST notifications/initialized | core   | 2025-11-25           |
      | POST tools/list                | core   | 2025-11-25           |
      | POST initialize                | core   | (none)               |
      | POST notifications/initialized | core   | 2025-11-25           |
      | POST tools/list                | core   | 2025-11-25           |
      | POST tools/call                | core   | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | x-team | mcp-protocol-version |
      | GET     | core   | 2025-11-25           |
      | GET     | core   | 2025-11-25           |

  @builtin-only
  Scenario: A plugin option reaches the command and the environment of a stdio server under Pi's built-in MCP (PG-CORE-03, D-PG10-12)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "node" set to the node executable that runs stub mcp servers:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "node": { "type": "string", "title": "Node", "description": "The node executable." },
          "tag": { "type": "string", "title": "Tag", "description": "The tag.", "default": "opted" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "tagged" with these fields:
      """
      {"command": "${user_config.node}", "env": {"STUB_TAG": "${user_config.tag}"}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                          | arguments         |
      |       | tool_search                   | {"query": "echo"} |
      |       | mcp__plugin_demo_tagged__echo | {"text": "ping"}  |
      | Done. |                               |                   |
    When the user prompts "call the stub"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                    |
      | 1    | user        | call the stub                                                                           |
      | 2    | user        | call the stub                                                                           |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                                  |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | 3    | user        | call the stub                                                                           |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                                  |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_tagged__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_tagged__echo returned: opted:echo:ping                                 |

  @builtin-only
  Scenario: A plugin option reaches the url and a header of a remote server under Pi's built-in MCP (PG-CORE-03, D-PG10-12)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"web": {"type": "http", "oauth": {"xaa": true}, "url": "${user_config.url}", "headers": {"X-Team": "${user_config.team}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given pi's built-in mcp has listed the tools of the http mcp server "web" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                       | arguments         |
      |       | tool_search                | {"query": "echo"} |
      |       | mcp__plugin_demo_web__echo | {"text": "ping"}  |
      | Done. |                            |                   |
    When the user prompts "call the web server"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                 |
      | 1    | user        | call the web server                                                                  |
      | 2    | user        | call the web server                                                                  |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                               |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_web__echo: Echoes the text it is given. |
      | 3    | user        | call the web server                                                                  |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                               |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_web__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_web__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_web__echo returned: echo:ping                                       |
    Then the http mcp server "web" receives these json-rpc requests:
      | request                        | x-team | mcp-protocol-version |
      | POST initialize                | core   | (none)               |
      | POST notifications/initialized | core   | 2025-11-25           |
      | POST tools/list                | core   | 2025-11-25           |
      | POST tools/call                | core   | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | x-team | mcp-protocol-version |
      | GET     | core   | 2025-11-25           |

  @adapter-only
  Scenario: A new session starts no server that names a plugin option of a record whose options do not parse (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "picker" whose tool name argument is "${user_config.tool}"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the installation record of the plugin "demo@fixtures" in the user scope holds plugin options that do not parse
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      |       | mcp  | {}        |
      | Done. |      |           |
    When the user prompts "list the mcp servers"
    Then the model receives these calls:
      | call | role        | text                                              |
      | 1    | user        | list the mcp servers                              |
      | 2    | user        | list the mcp servers                              |
      | 2    | assistant   | tool call mcp {}                                  |
      | 2    | tool result | mcp returned: server plugin_demo_picker_ disabled |
    Then no stub mcp server receives a message

  @adapter-only
  Scenario: A reload disables in mcp-adapter.json a server that names a plugin option of a record whose options do not parse (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--tool", "${user_config.tool}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the installation record of the plugin "demo@fixtures" in the user scope holds plugin options that do not parse
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                            | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | The plugin options in the install record of demo@fixtures do not parse (userConfig is not an object). Run /claude:plugin disable demo@fixtures --scope user and then /claude:plugin enable demo@fixtures --scope user to restore them. | false           |       |                  |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_keyed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--tool",
              "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}"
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
  Scenario: A reload that cannot write mcp-adapter.json to hold back a server reports the file as failed beside the plugin's row (D-PG10-25, NFR-2)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--tool", "${user_config.tool}"]}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the installation record of the plugin "demo@fixtures" in the project scope holds plugin options that do not parse
    Given the project scope directory that holds the mcp-adapter.json the install wrote is read-only
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                      | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | Some operations have failed. | Reconcile   | 2              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id                                | name             | status | reasons           | scope   | cause chain                                                                                                                                                                                                                                  | cause truncated | leaks | marketplace reasons | marketplace status | rollback partial |
      | fixtures         | project           | demo@fixtures                     | demo             | failed | unreadable        | project | The plugin options in the install record of demo@fixtures do not parse (userConfig is not an object). Run /claude:plugin disable demo@fixtures --scope project and then /claude:plugin enable demo@fixtures --scope project to restore them. | false           |       |                     |                    |                  |
      | mcp-adapter.json | project           | mcp-adapter.json@mcp-adapter.json | mcp-adapter.json | failed | permission denied | project | {mcp-adapter.json write error}                                                                                                                                                                                                               | false           |       | permission denied   | failed             |                  |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_keyed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--tool",
              "${PI_CLAUDE_MARKETPLACE_OPTION_2d8591b02ab9c08e}"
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
  Scenario: A reinstall enables again in mcp-adapter.json a server the load held back (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--tool", "${user_config.tool}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the installation record of the plugin "demo@fixtures" in the user scope holds plugin options that do not parse
    Given pi runs with the scripted model and the mcp implementation
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_keyed_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "--tool",
              "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}"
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
  Scenario: Disabling and enabling a plugin enables again in mcp-adapter.json a server the load held back (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "tool": { "type": "string", "title": "Tool", "description": "The tool.", "default": "reverse" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keyed": {"command": "pi-features-absent-mcp-server", "args": ["--tool", "${user_config.tool}"]}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the installation record of the plugin "demo@fixtures" in the user scope holds plugin options that do not parse
    Given pi runs with the scripted model and the mcp implementation
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    When the user runs "/claude:plugin enable demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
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
              "--tool",
              "${PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0}"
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
  Scenario: A project install writes a reference to each option's variable in all five fields and no option value (D-PG10-11, D-PG10-20)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "bin": { "type": "string", "title": "Bin", "description": "The server.", "default": "/opt/sentinel-bin" },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "sentinel-mode" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "default": "!echo sentinel" },
          "base": { "type": "string", "title": "Base", "description": "The base.", "default": "https://sentinel.test" },
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "sentinel-team" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"srv": {"command": "${user_config.bin}", "args": ["--mode=${user_config.mode}"], "env": {"TOKEN": "${user_config.token}"}}, "web": {"type": "http", "url": "${user_config.base}/mcp", "headers": {"X-Team": "${user_config.team}"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | unset options count | unset options required | advisories                                                                                |
      | cascade | info     | true         | 5                   | 0                      | 5 userConfig options not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_srv_": {
            "command": "${PI_CLAUDE_MARKETPLACE_OPTION_6a5842ad7e4c0fc9}",
            "args": [
              "--mode=${PI_CLAUDE_MARKETPLACE_OPTION_34f6bcb3de70f47b}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo",
              "TOKEN": "${PI_CLAUDE_MARKETPLACE_OPTION_3a682b5e5419c027}"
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
          "plugin_demo_web_": {
            "url": "${PI_CLAUDE_MARKETPLACE_OPTION_d67d32b4704c49d5}/mcp",
            "headers": {
              "X-Team": "${PI_CLAUDE_MARKETPLACE_OPTION_79e27a896a32f1b0}"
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
        }
      }

      """

  @adapter-only
  Scenario: A remote server keeps its OAuth setting when options stand side by side in its headers (D-08-04, D-PO1-05)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
          "org": { "type": "string", "title": "Org", "description": "The organization.", "default": "acme" },
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "blue" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"web": {"type": "http", "url": "${user_config.url}", "headers": {"X-Name": "${user_config.org}${user_config.team}", "X-Path": "${user_config.org}:${user_config.team}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the result has these fields:
      | kind                   | cascade                                                                                   |
      | severity               | info                                                                                      |
      | needs reload           | true                                                                                      |
      | unset options count    | 3                                                                                         |
      | unset options required | 0                                                                                         |
      | advisories             | 3 userConfig options not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | installed |         | 1.0.0   | user  |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_web_": {
            "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
            "headers": {
              "X-Name": "${PI_CLAUDE_MARKETPLACE_OPTION_8bda1b62c2d2a3ee}${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}",
              "X-Path": "${PI_CLAUDE_MARKETPLACE_OPTION_8bda1b62c2d2a3ee}:${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
        }
      }

      """

  @adapter-only
  Scenario: A remote server has its OAuth setting after an option whose value ended in a dollar sign at the install gets another value (D-08-04, D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
          "org": { "type": "string", "title": "Org", "description": "The organization.", "default": "acme$" },
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "blue" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"web": {"type": "http", "url": "${user_config.url}", "headers": {"X-Name": "${user_config.org}${user_config.team}", "X-Path": "${user_config.org}_${user_config.team}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    When the user runs "/claude:plugin configure demo@fixtures org=acme"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_web_": {
            "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
            "headers": {
              "X-Name": "${PI_CLAUDE_MARKETPLACE_OPTION_8bda1b62c2d2a3ee}${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}",
              "X-Path": "${PI_CLAUDE_MARKETPLACE_OPTION_8bda1b62c2d2a3ee}_${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
        }
      }

      """

  @adapter-only
  Scenario: A remote server's OAuth setting follows the option value in its header after a reload (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"web": {"type": "http", "url": "${user_config.url}", "headers": {"X-Team": "${user_config.team}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_web_": {
            "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
            "headers": {
              "X-Team": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
        }
      }

      """
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_web_": {
            "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
            "headers": {
              "X-Team": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
        }
      }

      """

  @adapter-only
  Scenario: A remote server connects without OAuth after the option value in its header becomes empty and pi reloads (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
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
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the http mcp server "web"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "team": "" }
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                        |
      |       | mcp  | {"tool": "mcp__plugin_demo_web__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                  |
    When the user reloads pi
    When the user prompts "call the web server"
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | call the web server                                                        |
      | 2    | user        | call the web server                                                        |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_web__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: echo:ping                                                    |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_web_": {
            "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
            "headers": {
              "X-Team": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
        }
      }

      """

  @adapter-only
  Scenario: A held-back server that the user enables is held back again, and it runs once its option has a value (D-PO1-05)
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
    Given the user has enabled the mcp server "plugin_demo_tagged_" in the mcp-adapter.json file of the user scope
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                           |
      |       | mcp  | {"tool": "mcp__plugin_demo_tagged__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                     |
    When the user reloads pi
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
  Scenario: A server that the user disabled stays disabled when its option gets a value (D-PO1-05)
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
    Given the user has run "/claude:plugin configure demo@fixtures team=red", which did not fail
    Given the user has reloaded pi
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tagged" of the plugin "red/demo"
    Given the user has disabled the mcp server "plugin_demo_tagged_" in the mcp-adapter.json file of the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      {}
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments |
      |       | mcp  | {}        |
      | Done. |      |           |
    When the user reloads pi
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
        },
        "disabled": true
      }
      """
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    When the user prompts "list the mcp servers"
    Then the model receives these calls:
      | call | role        | text                                              |
      | 1    | user        | list the mcp servers                              |
      | 2    | user        | list the mcp servers                              |
      | 2    | assistant   | tool call mcp {}                                  |
      | 2    | tool result | mcp returned: server plugin_demo_tagged_ disabled |
    Then the stub mcp server "tagged" starts with these plugin arguments, one after the other:
      | plugin argument |
      | red/demo        |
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
        },
        "disabled": true
      }
      """

  @adapter-only
  Scenario: An OAuth setting that the user took out of an entry stays out when the option in its header gets another value (D-PO1-06)
    Given the published plugin "demo" of the marketplace "fixtures" has this manifest, with the default of the option "url" set to the address of the http mcp server "web":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Url", "description": "The server address." },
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
    Given the user has removed the field "auth" from the mcp server "plugin_demo_web_" in the mcp-adapter.json file of the user scope
    Given pi runs with the scripted model and the mcp implementation
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_web_": {
            "url": "${PI_CLAUDE_MARKETPLACE_OPTION_5c01a022ec248688}",
            "headers": {
              "X-Team": "${PI_CLAUDE_MARKETPLACE_OPTION_f6eadac75aea010a}"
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
              }
            }
          }
        }
      }

      """
