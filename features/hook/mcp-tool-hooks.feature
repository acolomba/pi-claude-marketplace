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
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"May this command run?"} |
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
    Then the project has no file "blocked" after a tool hook
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments                        |
      | echo | {"text":"May this command run?"} |
