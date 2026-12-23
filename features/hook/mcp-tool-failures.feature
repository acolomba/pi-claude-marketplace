Feature: Hook MCP tool failures

  A guard with onFailure "block" stops what it guards when its MCP tool gives
  no usable answer (D-RG14-03), and the refusal says how to see the cause
  (D-RG14-05). A stub server stands in for a real MCP server, and a scripted
  model for a real one.

  @adapter-only
  Scenario Outline: A strict guard refuses the Bash call when its own call fails
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PreToolUse": [{
            "matcher": "Bash",
            "hooks": [{
              "type": "mcp_tool",
              "server": "<server>",
              "tool": "<tool>",
              "input": { "text": "fail" },
              "onFailure": "<on failure>"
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
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                |
      | 1    | user        | create the file                                                                                                                                                                                                                                                                                                                                     |
      | 2    | user        | create the file                                                                                                                                                                                                                                                                                                                                     |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                                                                                                                                                                                                                                                                                                          |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [<server>/<tool>]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.\n<second line> |
    Then the project has no file "blocked" after a tool hook
    Then the hooks show the user no messages

    Examples:
      | server            | tool    | on failure | second line                                                                                                                                                                                              |
      | plugin:demo:guard | echo    | block      | The MCP tool returned an error. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.    |
      | plugin:demo:guard | echo    | bogus      | The MCP tool returned an error. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.    |
      | ghost             | echo    | block      | MCP server 'ghost' not connected                                                                                                                                                                         |
      | plugin:demo:guard | missing | block      | The call to the MCP server failed. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again. |
