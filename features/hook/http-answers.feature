Feature: Hook HTTP answers

  An installed hook can change a tool call or the course of a turn.
  A local HTTP server answers the hook and a scripted model records each request.

  Background:
    Given pi runs with the scripted model and counts its run starts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the http hook server listens for requests

  Scenario Outline: An empty HTTP success lets the tool run
    Given the http hook server answers with status <status> and "application/json" containing '<body>'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      | on failure |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                      |
      | 1    | user        | run the command                                           |
      | 2    | user        | run the command                                           |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                       |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

    Examples:
      | status | body    |
      | 200    |         |
      | 200    | {blank} |
      | 200    | {}      |
      | 204    |         |

  Scenario: A plain content type still carries a JSON denial
    Given the http hook server answers with status 200 and "text/plain" containing '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                      |
      | 1    | user        | run the command                                           |
      | 2    | user        | run the command                                           |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"} |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: policy denied    |
    Then the project has no file "marker" after a tool hook
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: An HTTP hook replaces the Bash input
    Given the http hook server answers with status 200 and "application/json" containing '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"echo rewritten > changed && echo new"}}}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                      |
      | 1    | user        | run the command                                           |
      | 2    | user        | run the command                                           |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"} |
      | 2    | tool result | bash returned: new\n                                      |
    Then the project has no file "marker" after a tool hook
    Then the project file "changed" has the text "rewritten\n" after a tool hook
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: A stop answer ends the turn before Bash runs because Pi can terminate only blocked calls
    Given the http hook server answers with status 200 and "application/json" containing '{"continue":false,"stopReason":"halt"}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role | text            |
      | 1    | user | run the command |
    Then the project has no file "marker" after a tool hook
    Then the hooks show the user these messages:
      | severity | text                                            |
      | info     | PreToolUse:Bash hook stopped continuation: halt |
    Then the stop sequence has these counts:
      | run starts | model calls |
      | 1          | 1           |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: A system message reaches the user alone
    Given the http hook server answers with status 200 and "application/json" containing '{"systemMessage":"guard checked"}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                      |
      | 1    | user        | run the command                                           |
      | 2    | user        | run the command                                           |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                       |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the hooks show the user these messages:
      | severity | text                                |
      | info     | PreToolUse:Bash says: guard checked |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: An HTTP guard adds context with a 201 reply
    Given the http hook server answers with status 201 and "application/json" containing '{"hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"guard hint"}}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                      |
      | 1    | user        | run the command                                           |
      | 2    | user        | run the command                                           |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"} |
      | 2    | tool result | bash returned: ok\n                                       |
      | 2    | user        | PreToolUse:Bash hook additional context: guard hint       |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: A large HTTP context reaches the model as a saved preview
    Given the http hook server answers with 12 mib of context
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls with the first 2000 characters of the complete saved http context:
      | call | role        | text                                                                                                                                                                                                                                                                        |
      | 1    | user        | run the command                                                                                                                                                                                                                                                             |
      | 2    | user        | run the command                                                                                                                                                                                                                                                             |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                                                                                                                                                                   |
      | 2    | tool result | bash returned: ok\n                                                                                                                                                                                                                                                         |
      | 2    | user        | PreToolUse:Bash hook additional context: <persisted-output>\nOutput too large (12MB). Full output saved to: {project dir}/.pi/pi-claude-marketplace/data/_shared/hook-output/hook-{uuid}-additionalContext.txt\n\nPreview (first 2KB):\n{preview}\n...\n</persisted-output> |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |
