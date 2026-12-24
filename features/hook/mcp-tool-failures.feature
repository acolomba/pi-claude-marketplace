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

  @adapter-only
  Scenario Outline: A strict guard refuses the Bash call when its answer is no hook output
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input            | on failure |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"check"} | block      |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text     | characters | error | delay seconds |
      | <answer> |            |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                       |
      | 1    | user        | create the file                                                                                                                                                                                                                                                                                                                                            |
      | 2    | user        | create the file                                                                                                                                                                                                                                                                                                                                            |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                                                                                                                                                                                                                                                                                                                 |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [plugin:demo:guard/echo]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.\n<second line> |
    Then the project has no file "blocked" after a tool hook
    Then the hooks show the user no messages

    Examples:
      | answer               | second line                                                                                                                                                                                                                                  |
      | looks fine           | The MCP tool's answer is not a hook's JSON output, {} or empty. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.        |
      | {"foo":1}            | The MCP tool's answer is not a hook's JSON output, {} or empty. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.        |
      | {"decision":"maybe"} | The MCP tool's answer looks like JSON, but is not a valid hook output. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again. |
      | {broken}             | The MCP tool's answer looks like JSON, but is not a valid hook output. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again. |

  @adapter-only
  Scenario: A strict prompt check with a plain answer blocks the prompt
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | type     | server            | tool | input            | on failure |
      | guard | UserPromptSubmit |         | mcp_tool | plugin:demo:guard | echo | {"text":"hello"} | block      |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    When the user prompts "good morning"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | info     | UserPromptSubmit operation blocked by hook:\n[plugin:demo:guard/echo]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.\nThe MCP tool's answer is not a hook's JSON output, {} or empty. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again. |
    Then the prompt the hook blocked reaches the model in no call
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"hello"} |

  @adapter-only
  Scenario: A strict check's failure after a Bash call reaches the model as feedback, and its plain answer does not
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher | type     | server            | tool | input           | on failure |
      | plain  | PostToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"fine"} | block      |
      | broken | PostToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"fail"} | block      |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool | arguments             |
      |       | bash | {"command":"echo ok"} |
      | Done. |      |                       |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | 1    | user        | run the command                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | user        | run the command                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | assistant   | tool call bash {"command":"echo ok"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | 2    | tool result | bash returned: ok\n\nPostToolUse:Bash hook blocking error from command: "plugin:demo:guard/echo": [plugin:demo:guard/echo]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.\nThe MCP tool returned an error. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again. |
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments       |
      | echo | {"text":"fine"} |
      | echo | {"text":"fail"} |

  @adapter-only
  Scenario: A strict check's failure blocks a compaction
    Given pi keeps only one recent token when the hooks session compacts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input           | on failure |
      | guard | PreCompact | *       | mcp_tool | plugin:demo:guard | echo | {"text":"fail"} | block      |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
    Given the user has prompted "hello" with the hooks recording
    When the user compacts the session with the hooks recording, which fails with "Compaction cancelled"
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | info     | Compaction blocked by PreCompact hook: [plugin:demo:guard/echo]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.\nThe MCP tool returned an error. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again. |

  @adapter-only
  Scenario: The notice after a manual compaction words a strict hook's failure as Claude Code does
    Given pi keeps only one recent token when the hooks session compacts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher | type     | server            | tool | input           | on failure |
      | broken | PostCompact | *       | mcp_tool | plugin:demo:guard | echo | {"text":"fail"} | block      |
      | plain  | PostCompact | *       | mcp_tool | plugin:demo:guard | echo | {"text":"fine"} | block      |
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
      | severity | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
      | info     | PostCompact [plugin:demo:guard/echo] failed: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.\nThe MCP tool returned an error. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again.\nPostCompact [plugin:demo:guard/echo] completed successfully: echo:fine |

  @adapter-only
  Scenario: A guard whose answer is too large refuses the Bash call
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"check"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text | characters | error | delay seconds |
      |      | 60000      |       |               |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                        |
      | 1    | user        | create the file                                                                                                                                                                                                                                                                                                                             |
      | 2    | user        | create the file                                                                                                                                                                                                                                                                                                                             |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                                                                                                                                                                                                                                                                                                  |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: a PreToolUse mcp_tool hook could not run (MCP tool "echo" on server "plugin:demo:guard" answered without its text, which happens when a result is too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.); refusing rather than skipping that gate |
    Then the project has no file "blocked" after a tool hook
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"check"} |

  @adapter-only
  Scenario: A guard's denial beside a large resource refuses the Bash call
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input            |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"check"} |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers beside a resource:
      | text                                                                                                                         | resource characters |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}} | 20000               |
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
      | tool | arguments        |
      | echo | {"text":"check"} |

  @adapter-only
  Scenario: A strict guard whose server answers too late refuses the Bash call
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server            | tool | input            | timeout | on failure |
      | guard | PreToolUse | Bash    | mcp_tool | plugin:demo:guard | echo | {"text":"check"} | 1       | block      |
    Given the published plugin "demo" of the marketplace "fixtures" has the rich stub mcp server "guard" for its hooks
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi runs with the scripted model and the mcp implementation
    Given pi-mcp-adapter has listed the hooks' stub mcp server "guard" of the plugin "demo"
    Given the hooks' stub mcp server "guard" of the plugin "demo" gives these answers:
      | text                                                                               | characters | error | delay seconds |
      | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow"}} |            |       | 3             |
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | create the file                                                                                                                                                                                                                                                                                                                                |
      | 2    | user        | create the file                                                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                                                                                                                                                                                                                                                                                                     |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [plugin:demo:guard/echo]: timed out; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it. |
    Then the project has no file "blocked" after a tool hook
    Then the hooks show the user no messages
    Then the hooks' stub mcp server "guard" of the plugin "demo" has received these tool calls:
      | tool | arguments        |
      | echo | {"text":"check"} |

  @own-implementation
  Scenario: A strict guard is skipped when Pi runs with no MCP implementation (D-RG14-04)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server | tool | input            | on failure |
      | guard | PreToolUse | Bash    | mcp_tool | guard  | echo | {"text":"check"} | block      |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user's pi settings turn off pi's built-in mcp
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                       |
      |       | bash | {"command":"echo ran > marker"} |
      | Done. |      |                                 |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                           |
      | 1    | user        | create the file                                |
      | 2    | user        | create the file                                |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker"} |
      | 2    | tool result | bash returned: (no output)                     |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the hooks show the user no messages

  @own-implementation
  Scenario: A strict guard refuses the Bash call when a loaded pi-mcp-adapter does not answer (D-RG17-13)
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | type     | server | tool | input            | on failure |
      | guard | PreToolUse | Bash    | mcp_tool | guard  | echo | {"text":"check"} | block      |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user's pi settings turn off pi's built-in mcp
    Given pi runs with the scripted model and a pi-mcp-adapter that answers no hook
    Given the scripted model plays these steps:
      | reply | tool | arguments                       |
      |       | bash | {"command":"echo ran > marker"} |
      | Done. |      |                                 |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
      | 1    | user        | create the file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
      | 2    | user        | create the file                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [guard/echo]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.\nThe call to the MCP server failed. Details are left out of this message, since the MCP server may have written them. To see the failure code, start Pi with PI_CLAUDE_MARKETPLACE_DEBUG=1 and try again. |
    Then the project has no file "marker" after a tool hook
    Then the hooks show the user no messages
