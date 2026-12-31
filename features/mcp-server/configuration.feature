Feature: MCP server configuration

  A plugin's MCP server receives its configuration as Claude Code gives it, through either MCP
  implementation: pi-mcp-adapter, through its mcp tool and its own OAuth entry (D-CF6-05, D-08-04),
  and Pi's built-in MCP, through the servers the extension registers and Pi's tool search (BLT-02,
  AVAR-02, MENV-01, MENV-02). An install refuses a stdio server whose argument starts with a home
  path unless --partial leaves it out (AVAR-03), writes a remote server without its tool permission
  rules and warns that they are not enforced (ANAME-07), and withholds a credential that Claude Code
  never sends to a remote server (AVAR-05). Install, update, reinstall, and enable report an unset
  variable and a withheld credential after their result rows (AVAR-04). A stdio stub server and a
  loopback HTTP server stand in for real servers, a scripted model for a real model, a local
  marketplace for a published one, and a registry probe for the configuration Pi holds.

  @mcp
  Scenario: A server that declares no timeout is written to mcp-adapter.json with the idle window of Claude Code, 30 minutes for stdio and 5 minutes for a remote server (PG-MCP-01, D-PG1-11)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub": {"command": "pi-features-absent-mcp-server"}, "remote": {"type": "http", "url": "http://127.0.0.1:9/mcp"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_stub_": {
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
          },
          "plugin_demo_remote_": {
            "url": "http://127.0.0.1:9/mcp",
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
  Scenario: An install writes the lifecycle that keeps a stdio plugin server for the session, and no lifecycle for a remote server (PG-MCP-06, D-PG9-01, D-PG9-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"plain": {"command": "pi-features-absent-mcp-server"}, "typed": {"type": "stdio", "command": "pi-features-absent-typed-server"}, "events": {"type": "sse", "url": "https://example.invalid/sse"}, "stream": {"type": "streamable-http", "url": "https://example.invalid/mcp"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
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
          },
          "plugin_demo_typed_": {
            "command": "pi-features-absent-typed-server",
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
          },
          "plugin_demo_events_": {
            "url": "https://example.invalid/sse",
            "httpTransport": "sse",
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
          },
          "plugin_demo_stream_": {
            "url": "https://example.invalid/mcp",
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

  @builtin-only
  Scenario: A server that declares no timeout is registered with the idle window of Claude Code, 30 minutes for stdio and 5 minutes for a remote server (PG-MCP-01, D-PG1-11)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"stub": {"stub": {}}, "remote": {"type": "http", "url": "http://127.0.0.1:9/mcp"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and a probe of the mcp servers registered with pi's built-in mcp
    When the user asks pi for the configs of the mcp servers registered with it
    Then pi holds these mcp server configs, apart from each stdio server's command and arguments:
      | name               | config                                                                                                                                                                                     |
      | plugin_demo_stub   | {"env":{"CLAUDE_PLUGIN_ROOT":"{home}/marketplaces/fixtures/plugins/demo","CLAUDE_PLUGIN_DATA":"{agent dir}/pi-claude-marketplace/data/fixtures/demo"},"timeout":1800,"exposure":"deferred"} |
      | plugin_demo_remote | {"type":"http","url":"http://127.0.0.1:9/mcp","timeout":300,"exposure":"deferred"}                                                                                                          |

  @adapter-only
  Scenario: A loopback remote server receives the plugin's headers, a variable among them expanded when it connects
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header        | value         |
      | Authorization | Bearer t0k3n  |
      | X-Team        | ${PI_CM_TEAM} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned that the mcp server "web" of the plugin "demo" reads the unset variable "PI_CM_TEAM"
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "PI_CM_TEAM" set to "core"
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
      | request                        | authorization | x-team | mcp-protocol-version |
      | POST initialize                | Bearer t0k3n  | core   | (none)               |
      | POST notifications/initialized | Bearer t0k3n  | core   | 2025-11-25           |
      | POST tools/list                | Bearer t0k3n  | core   | 2025-11-25           |
      | POST initialize                | Bearer t0k3n  | core   | (none)               |
      | POST notifications/initialized | Bearer t0k3n  | core   | 2025-11-25           |
      | POST tools/list                | Bearer t0k3n  | core   | 2025-11-25           |
      | POST tools/call                | Bearer t0k3n  | core   | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | authorization | x-team | mcp-protocol-version |
      | GET     | Bearer t0k3n  | core   | 2025-11-25           |
      | GET     | Bearer t0k3n  | core   | 2025-11-25           |

  @builtin-only
  Scenario: A remote server receives the plugin's headers, a variable among them expanded at registration (BLT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header        | value         |
      | Authorization | Bearer t0k3n  |
      | X-Team        | ${PI_CM_TEAM} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi's built-in mcp, and the environment variable "PI_CM_TEAM" set to "core"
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
      | request                        | authorization | x-team | mcp-protocol-version |
      | POST initialize                | Bearer t0k3n  | core   | (none)               |
      | POST notifications/initialized | Bearer t0k3n  | core   | 2025-11-25           |
      | POST tools/list                | Bearer t0k3n  | core   | 2025-11-25           |
      | POST tools/call                | Bearer t0k3n  | core   | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | authorization | x-team | mcp-protocol-version |
      | GET     | Bearer t0k3n  | core   | 2025-11-25           |

  @adapter-only
  Scenario: Under the OAuth entry of D-08-04, a remote server whose headers hold no Authorization key connects with no sign-in
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header | value |
      | X-Team | core  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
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
      | request                        | authorization | x-team | mcp-protocol-version |
      | POST initialize                | (none)        | core   | (none)               |
      | POST notifications/initialized | (none)        | core   | 2025-11-25           |
      | POST tools/list                | (none)        | core   | 2025-11-25           |
      | POST initialize                | (none)        | core   | (none)               |
      | POST notifications/initialized | (none)        | core   | 2025-11-25           |
      | POST tools/list                | (none)        | core   | 2025-11-25           |
      | POST tools/call                | (none)        | core   | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | authorization | x-team | mcp-protocol-version |
      | GET     | (none)        | core   | 2025-11-25           |
      | GET     | (none)        | core   | 2025-11-25           |

  @builtin-only
  Scenario: A remote server whose headers hold no Authorization key connects with no sign-in (BLT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header | value |
      | X-Team | core  |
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
      | request                        | authorization | x-team | mcp-protocol-version |
      | POST initialize                | (none)        | core   | (none)               |
      | POST notifications/initialized | (none)        | core   | 2025-11-25           |
      | POST tools/list                | (none)        | core   | 2025-11-25           |
      | POST tools/call                | (none)        | core   | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | authorization | x-team | mcp-protocol-version |
      | GET     | (none)        | core   | 2025-11-25           |

  @adapter-only
  Scenario: A header whose variable is unset when the server connects reaches it empty, where Claude Code keeps the literal (PMCP-11)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header        | value               |
      | Authorization | Bearer t0k3n        |
      | X-Team        | ${PI_CM_UNSET_TEAM} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned that the mcp server "web" of the plugin "demo" reads the unset variable "PI_CM_UNSET_TEAM"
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
      | request                        | authorization | x-team | mcp-protocol-version |
      | POST initialize                | Bearer t0k3n  |        | (none)               |
      | POST notifications/initialized | Bearer t0k3n  |        | 2025-11-25           |
      | POST tools/list                | Bearer t0k3n  |        | 2025-11-25           |
      | POST initialize                | Bearer t0k3n  |        | (none)               |
      | POST notifications/initialized | Bearer t0k3n  |        | 2025-11-25           |
      | POST tools/list                | Bearer t0k3n  |        | 2025-11-25           |
      | POST tools/call                | Bearer t0k3n  |        | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | authorization | x-team | mcp-protocol-version |
      | GET     | Bearer t0k3n  |        | 2025-11-25           |
      | GET     | Bearer t0k3n  |        | 2025-11-25           |

  @builtin-only
  Scenario: A header whose variable is unset reaches the server as Claude Code's literal reference (BLT-02, AVAR-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the http mcp server "web" with these headers:
      | header        | value               |
      | Authorization | Bearer t0k3n        |
      | X-Team        | ${PI_CM_UNSET_TEAM} |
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
      | request                        | authorization | x-team              | mcp-protocol-version |
      | POST initialize                | Bearer t0k3n  | ${PI_CM_UNSET_TEAM} | (none)               |
      | POST notifications/initialized | Bearer t0k3n  | ${PI_CM_UNSET_TEAM} | 2025-11-25           |
      | POST tools/list                | Bearer t0k3n  | ${PI_CM_UNSET_TEAM} | 2025-11-25           |
      | POST tools/call                | Bearer t0k3n  | ${PI_CM_UNSET_TEAM} | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | authorization | x-team              | mcp-protocol-version |
      | GET     | Bearer t0k3n  | ${PI_CM_UNSET_TEAM} | 2025-11-25           |

  @adapter-only
  Scenario Outline: A server's env value reaches it as Claude Code expands it
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tag": {"stub": {"env": {"STUB_TAG": "<env value>"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tag" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                        |
      |       | mcp  | {"tool": "mcp__plugin_demo_tag__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                  |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | call the stub                                                              |
      | 2    | user        | call the stub                                                              |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tag__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: <echo>                                                       |

    Examples:
      | env value                          | echo                                                           |
      | literal                            | literal:echo:ping                                              |
      | ${CLAUDE_PLUGIN_DATA}              | {agent dir}/pi-claude-marketplace/data/fixtures/demo:echo:ping |
      | ${CLAUDE_PLUGIN_ROOT}              | {home}/marketplaces/fixtures/plugins/demo:echo:ping            |
      | ${PI_CM_STUB_TAG:-install-default} | install-default:echo:ping                                      |
      | ${CLAUDE_PROJECT_DIR}              | {project dir}:echo:ping                                        |
      | !echo pwned                        | !echo pwned:echo:ping                                          |

  @adapter-only
  Scenario Outline: A project directory whose name ends in the start of a pi-mcp-adapter marker reaches the server as CLAUDE_PROJECT_DIR (AVAR-01, AVAR-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tag": {"stub": {"env": {"STUB_TAG": "${CLAUDE_PROJECT_DIR}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs in the project subdirectory "p<tail>" with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tag" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                        |
      |       | mcp  | {"tool": "mcp__plugin_demo_tag__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                  |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | call the stub                                                              |
      | 2    | user        | call the stub                                                              |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tag__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: {project dir}/p<tail>:echo:ping                              |

    Examples:
      | tail |
      | q    |
      | $    |
      | $en  |
      | {    |
      | {env |

  @builtin-only
  Scenario Outline: A server's env value reaches it as Claude Code expands it, with nothing Pi reinterprets (BLT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tag": {"stub": {"env": {"STUB_TAG": "<env value>"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tag" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                       | arguments         |
      |       | tool_search                | {"query": "echo"} |
      |       | mcp__plugin_demo_tag__echo | {"text": "ping"}  |
      | Done. |                            |                   |
    When the user prompts "call the stub"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                 |
      | 1    | user        | call the stub                                                                        |
      | 2    | user        | call the stub                                                                        |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                               |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_tag__echo: Echoes the text it is given. |
      | 3    | user        | call the stub                                                                        |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                               |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_tag__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_tag__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_tag__echo returned: <echo>                                          |

    Examples:
      | env value                          | echo                                                           |
      | literal                            | literal:echo:ping                                              |
      | ${CLAUDE_PLUGIN_DATA}              | {agent dir}/pi-claude-marketplace/data/fixtures/demo:echo:ping |
      | ${CLAUDE_PLUGIN_ROOT}              | {home}/marketplaces/fixtures/plugins/demo:echo:ping            |
      | ${PI_CM_STUB_TAG:-install-default} | install-default:echo:ping                                      |
      | cost $5 and $HOME                  | cost $5 and $HOME:echo:ping                                    |
      | !echo pwned                        | !echo pwned:echo:ping                                          |
      | ${CLAUDE_PROJECT_DIR}              | {project dir}:echo:ping                                        |

  @adapter-only
  Scenario: A variable reference in env reaches the server with the value Pi starts with
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tag": {"stub": {"env": {"STUB_TAG": "${PI_CM_STUB_TAG}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned that the mcp server "tag" of the plugin "demo" reads the unset variable "PI_CM_STUB_TAG"
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "PI_CM_STUB_TAG" set to "late"
    Given pi-mcp-adapter has listed the tools of the stub mcp server "tag" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                        |
      |       | mcp  | {"tool": "mcp__plugin_demo_tag__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                  |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | call the stub                                                              |
      | 2    | user        | call the stub                                                              |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tag__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: late:echo:ping                                               |

  @builtin-only
  Scenario: A variable set when Pi starts reaches the server's env (BLT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tag": {"stub": {"env": {"STUB_TAG": "${PI_CM_STUB_TAG}"}}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi's built-in mcp, and the environment variable "PI_CM_STUB_TAG" set to "late"
    Given the mcp implementation has listed the tools of the stub mcp server "tag" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                       | arguments         |
      |       | tool_search                | {"query": "echo"} |
      |       | mcp__plugin_demo_tag__echo | {"text": "ping"}  |
      | Done. |                            |                   |
    When the user prompts "call the stub"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                 |
      | 1    | user        | call the stub                                                                        |
      | 2    | user        | call the stub                                                                        |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                               |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_tag__echo: Echoes the text it is given. |
      | 3    | user        | call the stub                                                                        |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                               |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_tag__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_tag__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_tag__echo returned: late:echo:ping                                  |

  @adapter-only
  Scenario: The plugin root variable in args reaches the server as the plugin's directory
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"root": {"stub": {"plugin": "${CLAUDE_PLUGIN_ROOT}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "root" of the plugin "{home}/marketplaces/fixtures/plugins/demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                         |
      |       | mcp  | {"tool": "mcp__plugin_demo_root__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                   |
    When the user prompts "call the stub"
    Then the stub mcp server "root" of the plugin "{home}/marketplaces/fixtures/plugins/demo" receives these messages:
      | kind         | method                    | params                                                                                                                                                                  |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"sampling":{},"roots":{},"elicitation":{"form":{}}},"clientInfo":{"name":"pi-mcp-plugin_demo_root_","version":"1.0.0"}} |
      | notification | notifications/initialized |                                                                                                                                                                         |
      | request      | tools/list                |                                                                                                                                                                         |
      | request      | tools/call                | {"name":"echo","arguments":{"text":"ping"},"_meta":{"pi-mcp-adapter/toolCallId":"{tool call 1}","progressToken":2}}                                                     |
    Then the model receives these calls:
      | call | role        | text                                                                        |
      | 1    | user        | call the stub                                                               |
      | 2    | user        | call the stub                                                               |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_root__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: echo:ping                                                     |

  @builtin-only
  Scenario: The plugin root variable in args reaches the server as the plugin's directory (BLT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"root": {"stub": {"plugin": "${CLAUDE_PLUGIN_ROOT}"}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "root" of the plugin "{home}/marketplaces/fixtures/plugins/demo"
    Given the scripted model plays these steps:
      | reply | tool                        | arguments         |
      |       | tool_search                 | {"query": "echo"} |
      |       | mcp__plugin_demo_root__echo | {"text": "ping"}  |
      | Done. |                             |                   |
    When the user prompts "call the stub"
    Then the stub mcp server "root" of the plugin "{home}/marketplaces/fixtures/plugins/demo" receives these messages:
      | kind         | method                    | params                                                                                                           |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"roots":{}},"clientInfo":{"name":"pi","version":"{pi version}"}} |
      | notification | notifications/initialized |                                                                                                                  |
      | request      | tools/list                |                                                                                                                  |
      | request      | tools/call                | {"name":"echo","arguments":{"text":"ping"},"_meta":{"progressToken":3}}                                          |
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                  |
      | 1    | user        | call the stub                                                                         |
      | 2    | user        | call the stub                                                                         |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                                |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_root__echo: Echoes the text it is given. |
      | 3    | user        | call the stub                                                                         |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                                |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_root__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_root__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_root__echo returned: echo:ping                                       |

  @adapter-only
  Scenario: A stdio server's environment holds the plugin's root and data directories as Claude Code sets them
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" that echoes its "CLAUDE_PLUGIN_ROOT" and "CLAUDE_PLUGIN_DATA" environment variables
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                         |
      |       | mcp  | {"tool": "mcp__plugin_demo_stub__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                   |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                                                                   |
      | 1    | user        | call the stub                                                                                                          |
      | 2    | user        | call the stub                                                                                                          |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_stub__echo","args":{"text":"ping"}}                                            |
      | 2    | tool result | mcp returned: {home}/marketplaces/fixtures/plugins/demo,{agent dir}/pi-claude-marketplace/data/fixtures/demo:echo:ping |

  @builtin-only
  Scenario: A stdio server's environment holds the plugin's root and data directories as Claude Code sets them (MENV-01, MENV-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" that echoes its "CLAUDE_PLUGIN_ROOT" and "CLAUDE_PLUGIN_DATA" environment variables
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                        | arguments         |
      |       | tool_search                 | {"query": "echo"} |
      |       | mcp__plugin_demo_stub__echo | {"text": "ping"}  |
      | Done. |                             |                   |
    When the user prompts "call the stub"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                                                                           |
      | 1    | user        | call the stub                                                                                                                                  |
      | 2    | user        | call the stub                                                                                                                                  |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                                                                                         |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given.                                                          |
      | 3    | user        | call the stub                                                                                                                                  |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                                                                                         |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given.                                                          |
      | 3    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"ping"}                                                                                          |
      | 3    | tool result | mcp__plugin_demo_stub__echo returned: {home}/marketplaces/fixtures/plugins/demo,{agent dir}/pi-claude-marketplace/data/fixtures/demo:echo:ping |

  @mcp
  Scenario: A normal install of a plugin whose stdio server argument starts with a home path refuses with the --partial hint and writes nothing (AVAR-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"home": {"command": "pi-features-absent-mcp-server", "args": ["~/bin/server.js"]}, "local": {"command": "pi-features-absent-mcp-server", "args": ["server.js"]}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons         | hint            |
      | fixtures         | project           | demo@fixtures | demo | partially-available | unsupported mcp | partial-install |
    Then the files of the project scope are unchanged

  @mcp
  Scenario: An install with --partial leaves out the stdio server whose argument starts with a home path (AVAR-03)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"home": {"command": "pi-features-absent-mcp-server", "args": ["~/bin/server.js"]}, "local": {"command": "pi-features-absent-mcp-server", "args": ["server.js"]}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --partial"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported mcp | project | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_local_": {
            "command": "pi-features-absent-mcp-server",
            "args": [
              "server.js"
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

  @mcp
  Scenario: An install of a remote server with tool permission rules writes it without them and warns that they are not enforced (ANAME-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"srv": {"type": "http", "url": "https://127.0.0.1:9/mcp", "tools": [{"name": "rule-tool-a7", "permission_policy": "always_deny"}], "toolPermissions": {"rule-tool-b7": "blocked"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                                                  |
      | cascade            | info     | true         |                                                                                                                                                                          |
      | mcp-config-notices | warning  | false        | [{"kind":"tool-rules-unenforced","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_srv_","fields":["tools[].permission_policy","toolPermissions"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_srv_": {
            "url": "https://127.0.0.1:9/mcp",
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

  @mcp
  Scenario: A project install writes the plugin and project directories, escapes a leading !, and keeps the user's variables as references, warning about the unset one (AVAR-02, AVAR-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"srv": {"command": "${CLAUDE_PLUGIN_ROOT}/bin/server", "args": ["--project", "${CLAUDE_PROJECT_DIR}", "--site", "${PI_CM_AVAR_SITE}", "--level", "${PI_CM_AVAR_LEVEL:-info}", "--token", "${PI_CM_AVAR_TOKEN}"], "env": {"MODE": "!fast"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "PI_CM_AVAR_TOKEN" set to "avar-sentinel-04-02"
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                              |
      | cascade            | info     | true         |                                                                                                                                      |
      | mcp-config-notices | warning  | false        | [{"kind":"variables-missing","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_srv_","names":["PI_CM_AVAR_SITE"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_srv_": {
            "command": "{home}/marketplaces/fixtures/plugins/demo/bin/server",
            "args": [
              "--project",
              "{project dir}",
              "--site",
              "${PI_CM_AVAR_SITE}",
              "--level",
              "${PI_CM_AVAR_LEVEL:-info}",
              "--token",
              "${PI_CM_AVAR_TOKEN}"
            ],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo",
              "MODE": "!!fast"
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
  Scenario: A remote server's url and headers never hold a set credential that Claude Code keeps from remote servers, and the install says so (AVAR-05)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"srv": {"type": "http", "url": "https://127.0.0.1:9/mcp?key=${ANTHROPIC_API_KEY}", "headers": {"Authorization": "Bearer ${ANTHROPIC_API_KEY}", "X-Fallback": "${ANTHROPIC_API_KEY:-unused}"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "ANTHROPIC_API_KEY" set to "avar-sentinel-04-03"
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                  |
      | cascade            | info     | true         |                                                                                                                                          |
      | mcp-config-notices | warning  | false        | [{"kind":"credentials-blanked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_srv_","names":["ANTHROPIC_API_KEY"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_srv_": {
            "url": "https://127.0.0.1:9/mcp?key=",
            "headers": {
              "Authorization": "Bearer ",
              "X-Fallback": ""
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

  @mcp
  Scenario: An update reports the unset variable and the withheld credential after its rows (AVAR-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"local": {"command": "pi-features-absent-mcp-server", "args": ["--site", "${PI_CM_AVAR_SITE}"]}, "api": {"type": "http", "url": "https://127.0.0.1:9/mcp", "headers": {"Authorization": "Bearer ${ANTHROPIC_API_KEY}"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "ANTHROPIC_API_KEY" set to "avar-sentinel-04-09"
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                    |
      | cascade            | info     | true         |                                                                                                                                            |
      | mcp-config-notices | warning  | false        | [{"kind":"variables-missing","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_local_","names":["PI_CM_AVAR_SITE"]}] |
      | mcp-config-notices | warning  | false        | [{"kind":"credentials-blanked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_api_","names":["ANTHROPIC_API_KEY"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.1.0 |

  @mcp
  Scenario: A reinstall reports the unset variable and the withheld credential after its rows (AVAR-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"local": {"command": "pi-features-absent-mcp-server", "args": ["--site", "${PI_CM_AVAR_SITE}"]}, "api": {"type": "http", "url": "https://127.0.0.1:9/mcp", "headers": {"Authorization": "Bearer ${ANTHROPIC_API_KEY}"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "ANTHROPIC_API_KEY" set to "avar-sentinel-04-09"
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    When the user runs "/claude:plugin reinstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                    |
      | cascade            | info     | true         |                                                                                                                                            |
      | mcp-config-notices | warning  | false        | [{"kind":"variables-missing","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_local_","names":["PI_CM_AVAR_SITE"]}] |
      | mcp-config-notices | warning  | false        | [{"kind":"credentials-blanked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_api_","names":["ANTHROPIC_API_KEY"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | reinstalled |         | project | 1.0.0   |

  @mcp
  Scenario: Enabling a disabled plugin reports the unset variable and the withheld credential after its rows (AVAR-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"local": {"command": "pi-features-absent-mcp-server", "args": ["--site", "${PI_CM_AVAR_SITE}"]}, "api": {"type": "http", "url": "https://127.0.0.1:9/mcp", "headers": {"Authorization": "Bearer ${ANTHROPIC_API_KEY}"}}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given pi runs with the scripted model, the mcp implementation, and the environment variable "ANTHROPIC_API_KEY" set to "avar-sentinel-04-09"
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | notices                                                                                                                                    |
      | cascade            | info     | true         |                                                                                                                                            |
      | mcp-config-notices | warning  | false        | [{"kind":"variables-missing","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_local_","names":["PI_CM_AVAR_SITE"]}] |
      | mcp-config-notices | warning  | false        | [{"kind":"credentials-blanked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"plugin_demo_api_","names":["ANTHROPIC_API_KEY"]}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  @mcp
  Scenario: A remote server's request_timeout_ms is written to mcp-adapter.json as its time limit, and a timeout beside it wins (ANAME-07)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"own": {"type": "http", "url": "http://127.0.0.1:9/mcp", "request_timeout_ms": 45000}, "both": {"type": "http", "url": "http://127.0.0.1:9/alt", "timeout": 60000, "request_timeout_ms": 45000}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_own_": {
            "url": "http://127.0.0.1:9/mcp",
            "requestTimeoutMs": 45000,
            "directTools": "search",
            "toolPrefix": "mcp",
            "openUi": false,
            "_piClaudeMarketplace": {
              "plugin": "demo",
              "marketplace": "fixtures",
              "pluginSetFields": [
                "requestTimeoutMs"
              ],
              "defaultFields": {
                "openUi": false
              }
            }
          },
          "plugin_demo_both_": {
            "url": "http://127.0.0.1:9/alt",
            "requestTimeoutMs": 60000,
            "directTools": "search",
            "toolPrefix": "mcp",
            "openUi": false,
            "_piClaudeMarketplace": {
              "plugin": "demo",
              "marketplace": "fixtures",
              "pluginSetFields": [
                "requestTimeoutMs"
              ],
              "defaultFields": {
                "openUi": false
              }
            }
          }
        }
      }

      """

  @mcp
  Scenario: A remote server's OAuth fields are written to mcp-adapter.json, and a field that Claude Code does not read is left out (D-MB-11)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with this text:
      """
      {
        "mcpServers": {
          "remote": {
            "type": "http",
            "url": "https://127.0.0.1:9/mcp",
            "oauth": {
              "clientId": "client",
              "callbackPort": 8765,
              "scopes": "read write",
              "authServerMetadataUrl": "https://127.0.0.1:9/.well-known/oauth-authorization-server",
              "clientSecret": "secret",
              "clientName": "Demo client"
            },
            "cwd": "/pi-claude-marketplace-no-such-directory",
            "role": "reviewer",
            "madeUp": true
          }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the user scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_remote_": {
            "url": "https://127.0.0.1:9/mcp",
            "oauth": {
              "clientId": "client",
              "redirectUri": "http://localhost:8765/callback",
              "authServerMetadataUrl": "https://127.0.0.1:9/.well-known/oauth-authorization-server",
              "scope": "read write"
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
