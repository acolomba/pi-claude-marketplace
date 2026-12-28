Feature: MCP server invocation

  A plugin's MCP server is reached through the active MCP implementation, and the model receives
  what the server returns: through pi-mcp-adapter's mcp tool (D-CF6-05), or through Pi's tool
  search and a direct call to the tool it loads, under Pi's built-in MCP (BLT-01, BLT-02). A stdio
  stub server stands in for a real one, a scripted model for a real model, and a local marketplace
  for a published one.

  @adapter-only
  Scenario: A scripted call through the mcp tool reaches the plugin's server and returns its result
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                          |
      |       | mcp  | {"tool": "mcp__plugin_demo_stub__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                    |
    When the user prompts "call the stub"
    Then the stub mcp server "stub" of the plugin "demo" receives these messages:
      | kind         | method                    | params                                                                                                                                                                  |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"sampling":{},"roots":{},"elicitation":{"form":{}}},"clientInfo":{"name":"pi-mcp-plugin_demo_stub_","version":"1.0.0"}} |
      | notification | notifications/initialized |                                                                                                                                                                         |
      | request      | tools/list                |                                                                                                                                                                         |
      | request      | tools/call                | {"name":"echo","arguments":{"text":"ping"},"_meta":{"pi-mcp-adapter/toolCallId":"{tool call 1}","progressToken":2}}                                                     |
    Then the model receives these calls:
      | call | role        | text                                                                        |
      | 1    | user        | call the stub                                                               |
      | 2    | user        | call the stub                                                               |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_stub__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: echo:ping                                                     |

  @builtin-only
  Scenario: A tool search and a call to the loaded tool reach the plugin's server and return its result (BLT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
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
    Then the stub mcp server "stub" of the plugin "demo" receives these messages:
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
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given. |
      | 3    | user        | call the stub                                                                         |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                                |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_stub__echo returned: echo:ping                                       |

  @adapter-only
  Scenario: A variable set after install reaches the plugin's server when it connects
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" with "STUB_TAG" set to "${PI_CM_STUB_TAG:-install-default}"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model, pi-mcp-adapter, and the environment variable "PI_CM_STUB_TAG" set to "late"
    Given pi-mcp-adapter has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                          |
      |       | mcp  | {"tool": "mcp__plugin_demo_stub__echo", "args": {"text": "ping"}} |
      | Done. |      |                                                                    |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                                        |
      | 1    | user        | call the stub                                                               |
      | 2    | user        | call the stub                                                               |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_stub__echo","args":{"text":"ping"}} |
      | 2    | tool result | mcp returned: late:echo:ping                                                |

  @builtin-only
  Scenario: A variable set after install reaches the plugin's server when its session starts (BLT-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" with "STUB_TAG" set to "${PI_CM_STUB_TAG:-install-default}"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi's built-in mcp, and the environment variable "PI_CM_STUB_TAG" set to "late"
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                        | arguments         |
      |       | tool_search                 | {"query": "echo"} |
      |       | mcp__plugin_demo_stub__echo | {"text": "ping"}  |
      | Done. |                             |                   |
    When the user prompts "call the stub"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                                                                  |
      | 1    | user        | call the stub                                                                         |
      | 2    | user        | call the stub                                                                         |
      | 2    | assistant   | tool call tool_search {"query":"echo"}                                                |
      | 2    | tool result | tool_search returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given. |
      | 3    | user        | call the stub                                                                         |
      | 3    | assistant   | tool call tool_search {"query":"echo"}                                                |
      | 3    | tool result | tool_search returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"ping"}                                 |
      | 3    | tool result | mcp__plugin_demo_stub__echo returned: late:echo:ping                                  |

  @adapter-only
  Scenario: A direct call to the tool a search activated reaches the plugin's server
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                        | arguments          |
      |       | mcp                         | {"search": "echo"} |
      |       | mcp__plugin_demo_stub__echo | {"text": "direct"} |
      | Done. |                             |                    |
    When the user prompts "call the echo tool directly"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the echo tool directly                                                   |
      | 2    | user        | call the echo tool directly                                                   |
      | 2    | assistant   | tool call mcp {"search":"echo"}                                               |
      | 2    | tool result | mcp returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given. |
      | 3    | user        | call the echo tool directly                                                   |
      | 3    | assistant   | tool call mcp {"search":"echo"}                                               |
      | 3    | tool result | mcp returned: found mcp__plugin_demo_stub__echo: Echoes the text it is given. |
      | 3    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"direct"}                       |
      | 3    | tool result | mcp__plugin_demo_stub__echo returned: echo:direct                             |
    Then the stub mcp server "stub" of the plugin "demo" receives these messages:
      | kind         | method                    | params                                                                                                                                                                  |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"sampling":{},"roots":{},"elicitation":{"form":{}}},"clientInfo":{"name":"pi-mcp-plugin_demo_stub_","version":"1.0.0"}} |
      | notification | notifications/initialized |                                                                                                                                                                         |
      | request      | tools/list                |                                                                                                                                                                         |
      | request      | tools/call                | {"name":"echo","arguments":{"text":"direct"},"_meta":{"pi-mcp-adapter/toolCallId":"{tool call 2}","progressToken":2}}                                                   |

  @adapter-only
  Scenario: A call to a tool the plugin's server does not list is never sent to the server
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                            |
      |       | mcp  | {"tool": "mcp__plugin_demo_stub__missing", "args": {"text": "ping"}} |
      | Done. |      |                                                                      |
    When the user prompts "call the missing tool"
    Then the model receives these calls:
      | call | role        | text                                                                                                              |
      | 1    | user        | call the missing tool                                                                                             |
      | 2    | user        | call the missing tool                                                                                             |
      | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_stub__missing","args":{"text":"ping"}}                                    |
      | 2    | tool result | mcp returned: no tool mcp__plugin_demo_stub__missing\nserver plugin_demo_stub_ tools: mcp__plugin_demo_stub__echo |
    Then the stub mcp server "stub" of the plugin "demo" receives these messages:
      | kind         | method                    | params                                                                                                                                                                  |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"sampling":{},"roots":{},"elicitation":{"form":{}}},"clientInfo":{"name":"pi-mcp-plugin_demo_stub_","version":"1.0.0"}} |
      | notification | notifications/initialized |                                                                                                                                                                         |
      | request      | tools/list                |                                                                                                                                                                         |

  @builtin-only
  Scenario: A search for a tool the plugin's server does not list loads nothing and sends the server no call (BLT-01)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool        | arguments            |
      |       | tool_search | {"query": "missing"} |
      | Done. |             |                      |
    When the user prompts "call the missing tool"
    Then the model receives these calls, with each tool search reduced to the tools it loads:
      | call | role        | text                                      |
      | 1    | user        | call the missing tool                     |
      | 2    | user        | call the missing tool                     |
      | 2    | assistant   | tool call tool_search {"query":"missing"} |
      | 2    | tool result | tool_search returned: found no tools      |
    Then the stub mcp server "stub" of the plugin "demo" receives these messages:
      | kind         | method                    | params                                                                                                           |
      | request      | initialize                | {"protocolVersion":"2025-11-25","capabilities":{"roots":{}},"clientInfo":{"name":"pi","version":"{pi version}"}} |
      | notification | notifications/initialized |                                                                                                                  |
      | request      | tools/list                |                                                                                                                  |

  @adapter-only
  Scenario: A server with alwaysLoad offers its tool to the model from the first call, with no search, under pi-mcp-adapter (PG-MCP-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" with these fields:
      """
      {"alwaysLoad": true}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                        | arguments        |
      |       | mcp__plugin_demo_stub__echo | {"text": "ping"} |
      | Done. |                             |                  |
    When the user prompts "call the stub"
    Then the model receives these calls:
      | call | role        | text                                                  |
      | 1    | user        | call the stub                                         |
      | 2    | user        | call the stub                                         |
      | 2    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"ping"} |
      | 2    | tool result | mcp__plugin_demo_stub__echo returned: echo:ping       |
    Then the model calls are offered these marketplace tools:
      | call | tools                                                                                      |
      | 1    | mcp__plugin_demo_stub__echo, pi_claude_marketplace_list, pi_claude_marketplace_plugin_list |
      | 2    | mcp__plugin_demo_stub__echo, pi_claude_marketplace_list, pi_claude_marketplace_plugin_list |

  @mcp
  Scenario: A stdio server that ended during the session is started again by the next call of its tool
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" with these fields:
      """
      {"alwaysLoad": true}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool                        | arguments                                                       |
      |       | mcp__plugin_demo_stub__echo | {"text": "before"}                                              |
      |       | bash                        | {"command": "kill -9 $(cat ~/harness/mcp-stub-*.pid); sleep 1"} |
      |       | mcp__plugin_demo_stub__echo | {"text": "after"}                                               |
      | Done. |                             |                                                                 |
    When the user prompts "call the stub twice"
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | call the stub twice                                                           |
      | 2    | user        | call the stub twice                                                           |
      | 2    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"before"}                       |
      | 2    | tool result | mcp__plugin_demo_stub__echo returned: echo:before                             |
      | 3    | user        | call the stub twice                                                           |
      | 3    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"before"}                       |
      | 3    | tool result | mcp__plugin_demo_stub__echo returned: echo:before                             |
      | 3    | assistant   | tool call bash {"command":"kill -9 $(cat ~/harness/mcp-stub-*.pid); sleep 1"} |
      | 3    | tool result | bash returned: (no output)                                                    |
      | 4    | user        | call the stub twice                                                           |
      | 4    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"before"}                       |
      | 4    | tool result | mcp__plugin_demo_stub__echo returned: echo:before                             |
      | 4    | assistant   | tool call bash {"command":"kill -9 $(cat ~/harness/mcp-stub-*.pid); sleep 1"} |
      | 4    | tool result | bash returned: (no output)                                                    |
      | 4    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"after"}                        |
      | 4    | tool result | mcp__plugin_demo_stub__echo returned: echo:after                              |

  @adapter-only
  Scenario: A model that connects a server that cannot start reads which server failed and why (D-CF6-05)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"broken": {"command": "pi-features-absent-mcp-server"}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply | tool | arguments                          |
      |       | mcp  | {"connect": "plugin_demo_broken_"} |
      | Done. |      |                                    |
    When the user prompts "connect the broken server"
    Then the model receives these calls:
      | call | role        | text                                                                                                 |
      | 1    | user        | connect the broken server                                                                            |
      | 2    | user        | connect the broken server                                                                            |
      | 2    | assistant   | tool call mcp {"connect":"plugin_demo_broken_"}                                                      |
      | 2    | tool result | mcp returned: Failed to connect to "plugin_demo_broken_": spawn pi-features-absent-mcp-server ENOENT |

  @mcp
  Scenario: A picture in a tool's result reaches the model beside the text
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "stub" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub" of the plugin "demo" through the mcp implementation with '{"text":"image"}', then replies "Done."
    When the user prompts "show the picture"
    Then the model receives these complete mcp calls:
      | profile | call | role        | text                                                                                                                                                             |
      | adapter | 1    | user        | show the picture                                                                                                                                                 |
      | adapter | 2    | user        | show the picture                                                                                                                                                 |
      | adapter | 2    | assistant   | tool call mcp {"tool":"mcp__plugin_demo_stub__echo","args":{"text":"image"}}                                                                                     |
      | adapter | 2    | tool result | mcp returned: ORIGINAL_IMAGE_TEXT\nimage\nstructuredContent:\n{\n  "secret": "ORIGINAL_IMAGE_SECRET"\n}                                                          |
      | builtin | 1    | user        | show the picture                                                                                                                                                 |
      | builtin | 2    | user        | show the picture                                                                                                                                                 |
      | builtin | 2    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_stub__echo","limit":1}                                                                                          |
      | builtin | 2    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_stub__echo: Answers with its own name and the text it is given. |
      | builtin | 3    | user        | show the picture                                                                                                                                                 |
      | builtin | 3    | assistant   | tool call tool_search {"query":"mcp__plugin_demo_stub__echo","limit":1}                                                                                          |
      | builtin | 3    | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_stub__echo: Answers with its own name and the text it is given. |
      | builtin | 3    | assistant   | tool call mcp__plugin_demo_stub__echo {"text":"image"}                                                                                                           |
      | builtin | 3    | tool result | mcp__plugin_demo_stub__echo returned: ORIGINAL_IMAGE_TEXT\nimage                                                                                                 |

  @mcp
  Scenario: A call that the plugin's server does not answer within the timeout of its config ends at that time
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" with these fields:
      """
      {"timeout": 5000, "env": {"STUB_DELAY_SECONDS": "20"}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model calls the tool "echo" of the hooks' stub mcp server "stub" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', then replies "Done."
    When the user prompts "call the slow server"
    Then the hooks' stub mcp server "stub" of the plugin "demo" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"ping"} |
    Then the model's last tool call fails as timed out

  @adapter-only
  Scenario: A call reaches a plugin's remote server of the type sse, which answers on its event stream (PG-MCP-02)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the sse mcp server "web"
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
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
      | request                        | mcp-protocol-version |
      | POST initialize                | (none)               |
      | POST notifications/initialized | 2025-11-25           |
      | POST tools/list                | 2025-11-25           |
      | POST initialize                | (none)               |
      | POST notifications/initialized | 2025-11-25           |
      | POST tools/list                | 2025-11-25           |
      | POST tools/call                | 2025-11-25           |
    Then the http mcp server "web" receives these other requests in any order:
      | request | mcp-protocol-version |
      | GET     | (none)               |
      | GET     | (none)               |
