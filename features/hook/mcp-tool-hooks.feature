Feature: Hook MCP tool hooks

  A hook of the type mcp_tool calls a tool of an MCP server through
  pi-mcp-adapter (D-RG14-01), and the tool's answer decides like the output of
  a command hook. A stub server with scripted answers stands in for a real MCP
  server, and a scripted model for a real one.

  @adapter-only
  Scenario: A plugin's MCP server denies a Bash call before it runs
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | create the file                                        |
      | 2    | user        | create the file                                        |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}             |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: policy denied |
    Then the project has no file "blocked"
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |

  @adapter-only
  Scenario: Equal MCP tool hooks call the server once
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | type     | server            | tool | input                        |
      | guard   | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"check","level":"1"} |
      | twin    | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"check","level":"1"} |
      | reorder | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"level":"1","text":"check"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments               |
      |       | bash | {"command":"echo done"} |
      | Done. |      |                         |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                   |
      | 1    | user        | run the command                        |
      | 2    | user        | run the command                        |
      | 2    | assistant   | tool call bash {"command":"echo done"} |
      | 2    | tool result | bash returned: done\n                  |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                    |
      | echo | {"text":"check","level":"1"} |
      | echo | {"level":"1","text":"check"} |

  @adapter-only
  Scenario: A hook calls a server that the user configured
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | guard  | echo | {"text":"${tool_input.command}"} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has configured the hooks' stub mcp server "guard" in the mcp-adapter.json file of the user scope
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "user"
    Given the hooks' stub mcp server "guard" of the plugin "user" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | create the file                                        |
      | 2    | user        | create the file                                        |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}             |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: policy denied |
    Then the project has no file "blocked"
    Then the hooks' stub mcp server "guard" of the plugin "user" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |

  @adapter-only
  Scenario: A guard whose server reports an error lets the calls run and says once that it checked nothing
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text    | characters | error | delay seconds |
      | db down |            | true  |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments              |
      |       | bash | {"command":"echo one"} |
      |       | bash | {"command":"echo two"} |
      | Done. |      |                        |
    When the user prompts "run the commands"
    Then the model receives these calls:
      | call | role        | text                                  |
      | 1    | user        | run the commands                      |
      | 2    | user        | run the commands                      |
      | 2    | assistant   | tool call bash {"command":"echo one"} |
      | 2    | tool result | bash returned: one\n                  |
      | 3    | user        | run the commands                      |
      | 3    | assistant   | tool call bash {"command":"echo one"} |
      | 3    | tool result | bash returned: one\n                  |
      | 3    | assistant   | tool call bash {"command":"echo two"} |
      | 3    | tool result | bash returned: two\n                  |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                            |
      | error    | PreToolUse:Bash hook error: The MCP tool returned an error.\nA hook of the "demo" plugin gave no usable answer, so it didn't check this action. |
      | error    | PreToolUse:Bash hook error: The MCP tool returned an error.                                                                                     |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments           |
      | echo | {"text":"echo one"} |
      | echo | {"text":"echo two"} |

  @adapter-only
  Scenario Outline: A hook that names no connected server calls nothing and reports it
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PostToolUse": [{
            "matcher": "Bash",
            "hooks": [{
              "type": "mcp_tool",
              "server": "<server>",
              "tool": "echo",
              "input": { "text": "check" }
            }]
          }]
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments               |
      |       | bash | {"command":"echo done"} |
      | Done. |      |                         |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                   |
      | 1    | user        | run the command                        |
      | 2    | user        | run the command                        |
      | 2    | assistant   | tool call bash {"command":"echo done"} |
      | 2    | tool result | bash returned: done\n                  |
    Then the hooks show the user these messages:
      | severity | text                                                             |
      | error    | PostToolUse:Bash hook error: MCP server '<server>' not connected |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received no tool call

    Examples:
      | server             |
      | plugin_demo_guard_ |
      | plugin:demo:ghost  |
      | guard              |
      |                    |

  @adapter-only
  Scenario: A guard whose input is nested too deep refuses the call and asks no server
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has a "PreToolUse" hook that calls the tool "echo" of the mcp server "plugin:demo:guard" with an input of 257 levels
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                       |
      | 1    | user        | create the file                                                                                                                                                                                                                                            |
      | 2    | user        | create the file                                                                                                                                                                                                                                            |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                                                                                                                                                                                                                 |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: Blocked, and retrying will not help. An MCP tool hook can't run because the input in its definition is nested more than 256 levels deep. Fix or remove that hook.\nThis hook comes from the demo@fixtures plugin. |
    Then the project has no file "blocked"
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received no tool call

  @adapter-only
  Scenario: A prompt check whose input is nested too deep blocks the prompt
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has a "UserPromptSubmit" hook that calls the tool "echo" of the mcp server "plugin:demo:guard" with an input of 257 levels
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    When the user prompts "hello"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                                                                                                           |
      | warning  | UserPromptSubmit operation blocked by hook:\nBlocked, and retrying will not help. An MCP tool hook can't run because the input in its definition is nested more than 256 levels deep. Fix or remove that hook.\nThis hook comes from the demo@fixtures plugin. |
    Then the prompt the hook blocked reaches the model in no call
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received no tool call

  @adapter-only
  Scenario: An MCP tool's plain answer to a prompt hook reaches the model as context
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | type     | server            | tool | input                |
      | ctx  | UserPromptSubmit |         | mcp_tool | plugin:demo:guard | echo | {"text":"${prompt}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text                                                 |
      | 1    | user | hello                                                |
      | 1    | user | UserPromptSubmit hook additional context: echo:hello |
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"hello"} |

  @adapter-only
  Scenario: An MCP tool's block at the end of a turn continues the run once
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event | matcher | type     | server            | tool | input                                                    |
      | guard | Stop  |         | mcp_tool | plugin:demo:guard | echo | {"text":"${stop_hook_active} ${last_assistant_message}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation, and counts its run starts
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                       | characters | error | delay seconds |
      | {"decision":"block","reason":"keep going"} |            |       |               |
      |                                            | 0          |       |               |
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Fixed. |
    When the user prompts "finish up" and the stop hooks continue the run
    Then the model receives these calls:
      | call | role      | text                            |
      | 1    | user      | finish up                       |
      | 2    | user      | finish up                       |
      | 2    | assistant | Done.                           |
      | 2    | user      | Stop hook feedback:\nkeep going |
    Then the hooks show the user these messages:
      | severity | text                                     |
      | warning  | Stop hook reported a problem\nkeep going |
    Then the stop sequence has these counts:
      | run starts | model calls |
      | 1          | 2           |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments              |
      | echo | {"text":"false Done."} |
      | echo | {"text":"true Fixed."} |

  @adapter-only
  Scenario: An MCP tool's block after a Bash call reaches the model as feedback
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event       | matcher | type     | server            | tool | input                            |
      | guard | PostToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                       | characters | error | delay seconds |
      | {"decision":"block","reason":"check this"} |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments             |
      |       | bash | {"command":"echo ok"} |
      | Done. |      |                       |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                                                                         |
      | 1    | user        | run the command                                                                                              |
      | 2    | user        | run the command                                                                                              |
      | 2    | assistant   | tool call bash {"command":"echo ok"}                                                                         |
      | 2    | tool result | bash returned: ok\n\nPostToolUse:Bash hook blocking error from command: "plugin:demo:guard/echo": check this |
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments          |
      | echo | {"text":"echo ok"} |

  @adapter-only
  Scenario: After a manual compaction the notice lists how each MCP tool hook ended
    Given pi keeps only one recent token when the hooks session compacts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher | type     | server            | tool | input                 |
      | saved  | PostCompact | *       | mcp_tool | plugin:demo:guard | echo | {"text":"${trigger}"} |
      | broken | PostCompact | *       | mcp_tool | plugin:demo:guard | echo | {"text":"fail"}       |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply      |
      | Hello.     |
      | Summary A. |
    Given the user has prompted "hello" with the hooks recording
    When the user compacts the session with the hooks recording
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                   |
      | info     | PostCompact [plugin:demo:guard/echo] completed successfully: echo:manual\nPostCompact [plugin:demo:guard/echo] failed: The MCP tool returned an error. |

  @adapter-only
  Scenario: A skill's once hook stays until its MCP tool call succeeds
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            | once |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} | true |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text    | characters | error | delay seconds |
      | db down |            | true  |               |
      | {}      |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo one"}   |
      |       | bash | {"command":"echo two"}   |
      |       | bash | {"command":"echo three"} |
      | Done. |      |                          |
    When the user prompts "/skill:demo-guard"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                       |
      | error    | PreToolUse:Bash hook error: The MCP tool returned an error.\nA hook gave no usable answer, so it didn't check this action. |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments           |
      | echo | {"text":"echo one"} |
      | echo | {"text":"echo two"} |

  @adapter-only
  Scenario: An MCP tool hook marked async still refuses the call
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            | async |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} | true  |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | create the file                                        |
      | 2    | user        | create the file                                        |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}             |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: policy denied |
    Then the project has no file "blocked"
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |

  @adapter-only
  Scenario: An MCP tool hook's own call starts no hook
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher | type     | server            | tool | input                          |
      | before | PreToolUse  | *       | mcp_tool | plugin:demo:guard | echo | {"text":"before ${tool_name}"} |
      | after  | PostToolUse | *       | mcp_tool | plugin:demo:guard | echo | {"text":"after ${tool_name}"}  |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments               |
      |       | bash | {"command":"echo done"} |
      | Done. |      |                         |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                   |
      | 1    | user        | run the command                        |
      | 2    | user        | run the command                        |
      | 2    | assistant   | tool call bash {"command":"echo done"} |
      | 2    | tool result | bash returned: done\n                  |
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments              |
      | echo | {"text":"before Bash"} |
      | echo | {"text":"after Bash"}  |

  @adapter-only
  Scenario: An MCP tool hook gets the answer of a server that runs without an entry (D-PO5-03, D-RG14-05)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"guard": {"stub": {"plugin": "${user_config.token}/demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event            | matcher | type     | server            | tool | input                |
      | ctx  | UserPromptSubmit |         | mcp_tool | plugin:demo:guard | echo | {"text":"${prompt}"} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "guard" of the plugin "core-7/demo"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text                                                 |
      | 1    | user | hello                                                |
      | 1    | user | UserPromptSubmit hook additional context: echo:hello |
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "core-7/demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"hello"} |

  @adapter-only
  Scenario: An MCP tool hook with an if condition calls its server only for the calls that the rule selects
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            | if            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} | Bash(touch *) |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"echo one"}      |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "run both commands"
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | run both commands                                      |
      | 2    | user        | run both commands                                      |
      | 2    | assistant   | tool call bash {"command":"echo one"}                  |
      | 2    | tool result | bash returned: one\n                                   |
      | 3    | user        | run both commands                                      |
      | 3    | assistant   | tool call bash {"command":"echo one"}                  |
      | 3    | tool result | bash returned: one\n                                   |
      | 3    | assistant   | tool call bash {"command":"touch blocked"}             |
      | 3    | tool result | bash failed: PreToolUse:Bash hook error: policy denied |
    Then the project has no file "blocked"
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |

  @adapter-only
  Scenario: An MCP tool hook calls its plugin's server under the name of the plugin.json
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name": "tools", "version": "1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server             | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:tools:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | create the file                                        |
      | 2    | user        | create the file                                        |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}             |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: policy denied |
    Then the project has no file "blocked"
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |

  @adapter-only
  Scenario: An MCP hook checks the actual command before a plugin starts its shell
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "check" described as "Checks progress." with this body:
      """
      Status: !`touch $ARGUMENTS`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            |
      | guard | PreSkillShellCommand | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreSkillShellCommand","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/demo:check blocked"
    Then the model receives these calls:
      | call | role | text                                              |
      | 1    | user | Status: [not run: blocked by hook: policy denied] |
    Then the project has no file "blocked"
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |
