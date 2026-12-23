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
