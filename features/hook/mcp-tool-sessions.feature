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
