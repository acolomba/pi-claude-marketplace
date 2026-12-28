Feature: Hook MCP tool sessions

  A session calls an MCP tool for its start and its end only where Claude Code
  does, and starting pi calls none (D-RG14-05). A stub server that answers with
  the text it is given stands in for a real MCP server, and a scripted model for
  a real one.

  @adapter-only
  Scenario: Only a new session runs a SessionStart MCP tool hook, and starting pi does not
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher | type     | server            | tool | input                |
      | primer | SessionStart |         | mcp_tool | plugin:demo:guard | echo | {"text":"${source}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given the user has started a new pi session
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text                                             |
      | 1    | user | SessionStart hook additional context: echo:clear |
      | 1    | user | hello                                            |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"clear"} |

  @adapter-only
  Scenario: Resuming a session in pi runs its SessionStart MCP tool hook
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher | type     | server            | tool | input                |
      | primer | SessionStart |         | mcp_tool | plugin:demo:guard | echo | {"text":"${source}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation, and saves its session
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Done.  |
    Given the user has prompted "first prompt"
    Given the user has started a new pi session
    Given the user has resumed the session of the prompt "first prompt"
    When the user prompts "second prompt"
    Then the model receives these calls:
      | call | role      | text                                              |
      | 2    | user      | first prompt                                      |
      | 2    | assistant | Hello.                                            |
      | 2    | user      | SessionStart hook additional context: echo:resume |
      | 2    | user      | second prompt                                     |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments         |
      | echo | {"text":"clear"}  |
      | echo | {"text":"resume"} |

  @adapter-only
  Scenario: Forking a session runs its SessionStart MCP tool hook
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher | type     | server            | tool | input                |
      | primer | SessionStart |         | mcp_tool | plugin:demo:guard | echo | {"text":"${source}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Done.  |
    Given the user has prompted "hello"
    Given the user has forked the session at its first prompt
    When the user prompts "hello again"
    Then the model receives these calls:
      | call | role | text                                            |
      | 2    | user | SessionStart hook additional context: echo:fork |
      | 2    | user | hello again                                     |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"fork"} |

  @adapter-only
  Scenario: Continuing the last session as pi starts runs no SessionStart MCP tool hook
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher | type     | server            | tool | input                |
      | primer | SessionStart |         | mcp_tool | plugin:demo:guard | echo | {"text":"${source}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation, and saves its session
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Done.  |
    Given the user has prompted "first prompt"
    Given the user has started pi again and continued the last session
    When the user prompts "second prompt"
    Then the model receives these calls:
      | call | role      | text          |
      | 2    | user      | first prompt  |
      | 2    | assistant | Hello.        |
      | 2    | user      | second prompt |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received no tool call

  @adapter-only
  Scenario: Reloading pi runs no SessionStart MCP tool hook
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher | type     | server            | tool | input                |
      | primer | SessionStart |         | mcp_tool | plugin:demo:guard | echo | {"text":"${source}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given the user has started a new pi session
    When the user reloads pi
    Then the session reports no results
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"clear"} |

  @adapter-only
  Scenario: The end of a session with a turn calls its MCP tool
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher | type     | server            | tool | input                |
      | finish | SessionEnd       |         | mcp_tool | plugin:demo:guard | echo | {"text":"${reason}"} |
      | check  | UserPromptSubmit |         | mcp_tool | plugin:demo:guard | echo | {"text":"${prompt}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has prompted "hello"
    When the user starts a new pi session
    Then the session reports no results
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"hello"} |
      | echo | {"text":"clear"} |

  @adapter-only
  Scenario: The end of a session with no turn calls no MCP tool
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event            | matcher | type     | server            | tool | input                |
      | finish | SessionEnd       |         | mcp_tool | plugin:demo:guard | echo | {"text":"${reason}"} |
      | check  | UserPromptSubmit |         | mcp_tool | plugin:demo:guard | echo | {"text":"${prompt}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    When the user starts a new pi session
    Then the session reports no results
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received no tool call

  @adapter-only
  Scenario: Restoring the saved model calls no MCP tool
    Given the user's pi settings name "faux-1" as the default model
    Given pi runs with the scripted model and the extra model "claude-opus-4-6", loads pi-mcp-adapter first, and saves its session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher | type     | server            | tool | input                |
      | remote | PostModelSwitch |         | mcp_tool | plugin:demo:guard | echo | {"text":"${source}"} |
      | switch | PostModelSwitch |         | command  |                   |      |                      |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Hello. | 1000           |
      | Done.  | 1000           |
    Given the user has prompted "hello"
    When the user starts pi again, continues the last session on its model, and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | source | from model | to model        | requested model | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | resume | faux-1     | claude-opus-4-6 | claude-opus-4-6 | 1000           | {project dir} | {session file}  | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    When the user prompts "hello again"
    Then the model receives these calls:
      | call | role      | text                                              |
      | 2    | user      | hello                                             |
      | 2    | user      | PostModelSwitch hook additional context: echo:sdk |
      | 2    | assistant | Hello.                                            |
      | 2    | user      | hello again                                       |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments      |
      | echo | {"text":"sdk"} |

  @adapter-only
  Scenario: A background child's MCP tool hook refuses the child's own call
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
    Given the append section of pi's system prompt holds pi-subagents' tag for the agent "demo:runner" and the body ""
    Given pi runs with the scripted model and the mcp implementation as a pi-subagents background child
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file" in pi's startup session
    Then the model receives these calls:
      | call | role        | text                                                   |
      | 1    | user        | create the file                                        |
      | 2    | user        | create the file                                        |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}             |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: policy denied |
    Then the project has no file "blocked"
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |

  @adapter-only
  Scenario: The start and the end of a foreground child call the MCP tool
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event         | matcher | type     | server            | tool | input                                       |
      | start | SubagentStart |         | mcp_tool | plugin:demo:guard | echo | {"text":"${hook_event_name} ${agent_type}"} |
      | stop  | SubagentStop  |         | mcp_tool | plugin:demo:guard | echo | {"text":"${hook_event_name} ${agent_type}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-subagents   |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model call 2 receives these messages:
      | role | text                    |
      | user | task Review the README. |
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                              |
      | echo | {"text":"SubagentStart demo:reviewer"} |
      | echo | {"text":"SubagentStop demo:reviewer"}  |

  @adapter-only
  Scenario: A foreground child's MCP tool hook refuses the child's own call
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input                            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"${tool_input.command}"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given pi runs with the scripted model and these companions:
      | companion      |
      | pi-subagents   |
      | pi-mcp-adapter |
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                                                                         | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} |            |       |               |
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                         |
      |                      | subagent | {"agent":"demo:reviewer","task":"Create the file.","async":false} |
      |                      | bash     | {"command":"touch blocked"}                                       |
      | The hook refused it. |          |                                                                   |
      | There is no file.    |          |                                                                   |
    When the user prompts "Have the file created."
    Then the model call 3 receives these messages:
      | role        | text                                                   |
      | user        | task Create the file.                                  |
      | assistant   | tool call bash {"command":"touch blocked"}             |
      | tool result | bash failed: PreToolUse:Bash hook error: policy denied |
    Then the project has no file "blocked"
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                |
      | echo | {"text":"touch blocked"} |

  @adapter-only
  Scenario: A new session runs its SessionStart MCP tool hook on a server that runs without an entry (D-PO5-03, D-RG14-05)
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
      | name   | event        | matcher | type     | server            | tool | input                |
      | primer | SessionStart |         | mcp_tool | plugin:demo:guard | echo | {"text":"${source}"} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin configure demo@fixtures token=core-7", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the user has started a new pi session
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text                                             |
      | 1    | user | SessionStart hook additional context: echo:clear |
      | 1    | user | hello                                            |
    Then the hooks' stub mcp server "guard" of the plugin "core-7/demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"clear"} |
