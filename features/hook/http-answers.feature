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
    Given the http hook server answers at "/guard" with status <status> and "application/json" containing '<body>'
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
    Given the http hook server answers at "/guard" with status 200 and "text/plain" containing '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"policy denied"}}'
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
    Then the project has no file "marker"
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: An HTTP hook replaces the Bash input
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"echo rewritten > changed && echo new"}}}'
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
    Then the project has no file "marker"
    Then the project file "changed" has the text "rewritten\n" after a tool hook
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: A stop answer ends the turn before Bash runs because Pi can terminate only blocked calls
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"continue":false,"stopReason":"halt"}'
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
    Then the project has no file "marker"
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
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"systemMessage":"guard checked"}'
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
    Given the http hook server answers at "/guard" with status 201 and "application/json" containing '{"hookSpecificOutput":{"hookEventName":"PreToolUse","additionalContext":"guard hint"}}'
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

  Scenario: The model sees a safe message when Pi cannot save HTTP context
    Given the http hook server answers with 12 mib of context
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given a file blocks the project hook output directory
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls with the first 9894 characters of the http context:
      | call | role        | text                                                                                                                                                                                 |
      | 1    | user        | run the command                                                                                                                                                                      |
      | 2    | user        | run the command                                                                                                                                                                      |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                                                                            |
      | 2    | tool result | bash returned: ok\n                                                                                                                                                                  |
      | 2    | user        | PreToolUse:Bash hook additional context: {first 9894 characters}\n\n[Hook additionalContext truncated at 10000 chars {em dash} persist-to-disk failed: Cannot save HTTP hook output] |
    Then the hooks show the user no messages

  Scenario Outline: An HTTP error lets the tool run and reports the failure
    Given the http hook server answers at "/canary?token=dummy" with status <status> and "application/json" containing '<body>'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks with credentials in the url:
      | name  | event      | matcher | type | url                                   |
      | guard | PreToolUse | Bash    | http | {http hook server}/canary?token=dummy |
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
      | severity | text                                                                          |
      | error    | PreToolUse:Bash hook error: HTTP <status> from http://{http hook host}/canary |
    Then the http hook server has received these requests:
      | method | path and query      | headers                                                                                                                                                                                                          | body                                                                                                                                                                                                            |
      | POST   | /canary?token=dummy | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"authorization":["Basic a2V5OnBAc3M="],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

    Examples:
      | status | body                                                   |
      | 404    |                                                        |
      | 500    | {"decision":"block","reason":"do not use this denial"} |
      | 404    | {"decision":"block","reason":"do not use this denial"} |

  Scenario Outline: An HTTP hook follows no redirect
    Given the http hook server redirects with status <status> to a denial at "/redirected"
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
      | severity | text                                                                         |
      | error    | PreToolUse:Bash hook error: HTTP <status> from http://{http hook host}/guard |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

    Examples:
      | status |
      | 301    |
      | 302    |
      | 303    |
      | 307    |
      | 308    |

  Scenario Outline: A malformed HTTP answer provides no verdict
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '<body>'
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
      | severity | text                                                   |
      | error    | PreToolUse:Bash hook error: Invalid HTTP hook response |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

    Examples:
      | body               |
      | hello plain        |
      | [1,2]              |
      | "str"              |
      | null               |
      | {"broken"          |
      | {"continue":"yes"} |

  Scenario Outline: A failed HTTP guard blocks when requested
    Given the http hook server answers at "/guard" with status <status> and "application/json" containing '<body>'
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
      | call | role        | text                                                                                                                             |
      | 1    | user        | run the command                                                                                                                  |
      | 2    | user        | run the command                                                                                                                  |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                        |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [http://{http hook host}/guard]: failed; blocking because onFailure is "block"\n<error> |
    Then the project has no file "marker"
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

    Examples:
      | status | body                                                   | error                                       |
      | 500    | {"decision":"block","reason":"do not use this denial"} | HTTP 500 from http://{http hook host}/guard |
      | 404    |                                                        | HTTP 404 from http://{http hook host}/guard |
      | 200    | hello plain                                            | Invalid HTTP hook response                  |
      | 200    | [1,2]                                                  | Invalid HTTP hook response                  |
      | 200    | "str"                                                  | Invalid HTTP hook response                  |
      | 200    | null                                                   | Invalid HTTP hook response                  |
      | 200    | {"broken"                                              | Invalid HTTP hook response                  |
      | 200    | {"continue":"yes"}                                     | Invalid HTTP hook response                  |
      | 200    | {"hookSpecificOutput":{"hookEventName":"Stop"}}        | Invalid HTTP hook response                  |

  Scenario: An unanswered HTTP hook times out
    Given the http hook server keeps the request open
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      | timeout |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard | 0.5     |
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
      | severity | text                                       |
      | error    | PreToolUse:Bash hook error: Hook cancelled |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |
    Then pi closes the unanswered http request

  Scenario: A timeout blocks a guarded call when requested
    Given the http hook server keeps the request open
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      | timeout | on failure |
      | guard | PreToolUse | Bash    | http | {http hook server}/guard | 0.5     | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                                                                                       |
      | 1    | user        | run the command                                                                                                            |
      | 2    | user        | run the command                                                                                                            |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                  |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [http://{http hook host}/guard]: timed out; blocking because onFailure is "block" |
    Then the project has no file "marker"
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |
    Then pi closes the unanswered http request

  Scenario: Two failures show two safe notices
    Given the http hook server answers at "/canary?token=dummy" with status 500 and "application/json" containing '{"decision":"block","reason":"do not use this denial"}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks with credentials in the url:
      | name  | event      | matcher | type | url                                   |
      | guard | PreToolUse | Bash    | http | {http hook server}/canary?token=dummy |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                      |
      |       | bash | {"command":"echo ran > marker && echo ok"}     |
      |       | bash | {"command":"echo again >> marker && echo two"} |
      | Done. |      |                                                |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                          |
      | 1    | user        | run the command                                               |
      | 2    | user        | run the command                                               |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}     |
      | 2    | tool result | bash returned: ok\n                                           |
      | 3    | user        | run the command                                               |
      | 3    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}     |
      | 3    | tool result | bash returned: ok\n                                           |
      | 3    | assistant   | tool call bash {"command":"echo again >> marker && echo two"} |
      | 3    | tool result | bash returned: two\n                                          |
    Then the project file "marker" has the text "ran\nagain\n" after a tool hook
    Then the hooks show the user these messages:
      | severity | text                                                                     |
      | error    | PreToolUse:Bash hook error: HTTP 500 from http://{http hook host}/canary |
      | error    | PreToolUse:Bash hook error: HTTP 500 from http://{http hook host}/canary |
    Then the http hook server has received these requests:
      | method | path and query      | headers                                                                                                                                                                                                          | body                                                                                                                                                                                                                |
      | POST   | /canary?token=dummy | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"authorization":["Basic a2V5OnBAc3M="],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"}     |
      | POST   | /canary?token=dummy | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"authorization":["Basic a2V5OnBAc3M="],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo again >> marker && echo two"},"tool_use_id":"{tool use 2}"} |

  Scenario: A dropped connection lets the tool run
    Given the http hook server drops the connection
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
      | severity | text                                       |
      | error    | PreToolUse:Bash hook error: socket hang up |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: A dropped connection blocks a guarded call
    Given the http hook server drops the connection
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
      | call | role        | text                                                                                                                                    |
      | 1    | user        | run the command                                                                                                                         |
      | 2    | user        | run the command                                                                                                                         |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                               |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [http://{http hook host}/guard]: failed; blocking because onFailure is "block"\nsocket hang up |
    Then the project has no file "marker"
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

  Scenario: A refused connection lets the tool run
    Given the http hook server refuses connections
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
      | severity | text                                                                |
      | error    | PreToolUse:Bash hook error: HTTP hook request failed (ECONNREFUSED) |
    Then the http hook server has received no requests

  Scenario: A refused connection blocks a guarded call
    Given the http hook server refuses connections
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
      | call | role        | text                                                                                                                                                             |
      | 1    | user        | run the command                                                                                                                                                  |
      | 2    | user        | run the command                                                                                                                                                  |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                                                        |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [http://{http hook host}/guard]: failed; blocking because onFailure is "block"\nHTTP hook request failed (ECONNREFUSED) |
    Then the project has no file "marker"
    Then the hooks show the user no messages
    Then the http hook server has received no requests

  Scenario Outline: An HTTP redirect blocks a guarded call
    Given the http hook server redirects with status <status> to a denial at "/redirected"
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
      | call | role        | text                                                                                                                                                                      |
      | 1    | user        | run the command                                                                                                                                                           |
      | 2    | user        | run the command                                                                                                                                                           |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                                                                 |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [http://{http hook host}/guard]: failed; blocking because onFailure is "block"\nHTTP <status> from http://{http hook host}/guard |
    Then the project has no file "marker"
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                                            |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

    Examples:
      | status |
      | 301    |
      | 302    |
      | 303    |
      | 307    |
      | 308    |

  Scenario Outline: A guarded error shows the model only the safe URL
    Given the http hook server answers at "/canary?token=dummy" with status <status> and "application/json" containing '<body>'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks with credentials in the url:
      | name  | event      | matcher | type | url                                   | on failure |
      | guard | PreToolUse | Bash    | http | {http hook server}/canary?token=dummy | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                        |
      | 1    | user        | run the command                                                                                                                                                             |
      | 2    | user        | run the command                                                                                                                                                             |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                                                                                   |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [http://{http hook host}/canary]: failed; blocking because onFailure is "block"\nHTTP <status> from http://{http hook host}/canary |
    Then the project has no file "marker"
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query      | headers                                                                                                                                                                                                          | body                                                                                                                                                                                                            |
      | POST   | /canary?token=dummy | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"authorization":["Basic a2V5OnBAc3M="],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}"} |

    Examples:
      | status | body                                                   |
      | 404    |                                                        |
      | 500    | {"decision":"block","reason":"do not use this denial"} |
      | 404    | {"decision":"block","reason":"do not use this denial"} |

  Scenario: An HTTP hook stops the submitted prompt
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"decision":"block","reason":"prompt refused"}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event            | matcher | type | url                      |
      | guard | UserPromptSubmit |         | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "hello"
    Then the prompt the hook blocked reaches the model in no call
    Then the hooks show the user these messages:
      | severity | text                                                                                  |
      | warning  | UserPromptSubmit operation blocked by hook:\nprompt refused\n\nOriginal prompt: hello |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                           |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"UserPromptSubmit","prompt":"hello"} |

  Scenario: A prompt block can hide the original prompt
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"decision":"block","reason":"prompt refused","hookSpecificOutput":{"hookEventName":"UserPromptSubmit","suppressOriginalPrompt":true}}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event            | matcher | type | url                      |
      | guard | UserPromptSubmit |         | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "hello"
    Then the prompt the hook blocked reaches the model in no call
    Then the hooks show the user these messages:
      | severity | text                                                        |
      | warning  | UserPromptSubmit operation blocked by hook:\nprompt refused |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                           |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"UserPromptSubmit","prompt":"hello"} |

  Scenario: The model receives HTTP context for a prompt
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"prompt hint"}}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event            | matcher | type | url                      |
      | guard | UserPromptSubmit |         | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text                                                  |
      | 1    | user | hello                                                 |
      | 1    | user | UserPromptSubmit hook additional context: prompt hint |
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                           |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"UserPromptSubmit","prompt":"hello"} |

  Scenario: A PostToolUse HTTP block reaches the model with a safe URL
    Given the http hook server answers at "/canary?token=dummy" with status 200 and "application/json" containing '{"decision":"block","reason":"check this"}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks with credentials in the url:
      | name  | event       | matcher | type | url                                   |
      | guard | PostToolUse | Bash    | http | {http hook server}/canary?token=dummy |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                  |
      |       | bash | {"command":"echo ran > marker && echo ok"} |
      | Done. |      |                                            |
    When the user prompts "run the command"
    Then the model receives these calls:
      | call | role        | text                                                                                                                 |
      | 1    | user        | run the command                                                                                                      |
      | 2    | user        | run the command                                                                                                      |
      | 2    | assistant   | tool call bash {"command":"echo ran > marker && echo ok"}                                                            |
      | 2    | tool result | bash returned: ok\n\nPostToolUse:Bash hook blocking error from command: "http://{http hook host}/canary": check this |
    Then the project file "marker" has the text "ran\n" after a tool hook
    Then the hooks show the user no messages
    Then the http hook server has received these requests:
      | method | path and query      | headers                                                                                                                                                                                                          | body                                                                                                                                                                                                                                                                                                                                     |
      | POST   | /canary?token=dummy | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"authorization":["Basic a2V5OnBAc3M="],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PostToolUse","tool_name":"Bash","tool_input":{"command":"echo ran > marker && echo ok"},"tool_use_id":"{tool use 1}","tool_response":{"interrupted":false,"structuredContent":[{"type":"text","text":"ok\\n"}],"stdout":"ok\\n","stderr":""},"duration_ms":{milliseconds}} |

  Scenario: A Stop HTTP block asks the model to continue
    Given the http hook server blocks once with "keep going" and then answers with an empty success
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event | matcher | type | url                      |
      | guard | Stop  |         | http | {http hook server}/guard |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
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
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                        |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"Stop","last_assistant_message":"Done.","stop_hook_active":false} |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"Stop","last_assistant_message":"Fixed.","stop_hook_active":true} |

  Scenario: A Stop HTTP failure cannot block the turn
    Given the http hook server answers at "/guard" with status 500 and "application/json" containing '{"decision":"block","reason":"invalid block"}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event | matcher | type | url                      | on failure |
      | guard | Stop  |         | http | {http hook server}/guard | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "finish up"
    Then the model receives these calls:
      | call | role | text      |
      | 1    | user | finish up |
    Then the hooks show the user these messages:
      | severity | text                                                         |
      | error    | Stop hook error: HTTP 500 from http://{http hook host}/guard |
    Then the stop sequence has these counts:
      | run starts | model calls |
      | 1          | 1           |
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                        |
      | POST   | /guard         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"Stop","last_assistant_message":"Done.","stop_hook_active":false} |

  Scenario: A tool condition skips an HTTP hook on Stop
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"systemMessage":"unexpected stop"}'
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event | matcher | type | url                      | if           |
      | guard | Stop  |         | http | {http hook server}/guard | Bash(echo *) |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "finish up"
    Then the model receives these calls:
      | call | role | text      |
      | 1    | user | finish up |
    Then the hooks show the user no messages
    Then the stop sequence has these counts:
      | run starts | model calls |
      | 1          | 1           |
    Then the http hook server has received no requests

  Scenario: A long HTTP hook URL leaves room for the refusal reason
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                                                                                                                                                                                                                                           |
      | guard | PreToolUse | Bash    | http | {http hook server}/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/long-path/check?token=secret |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given a config in scope project and layer local, with this text:
      """
      {"allowedHttpHookUrls":[]}
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments                  |
      |       | bash | {"command":"touch marker"} |
      | Done. |      |                            |
    When the user prompts "create the file"
    Then the user sees this http hook refusal:
      """
      PreToolUse:Bash hook error: HTTP hook blocked: {http hook server}/… does not match any pattern in allowedHttpHookUrls
      """
    Then the project file "marker" has the text "" after a tool hook
    Then the http hook server has received no requests

  Scenario: An HTTP hook denies an embedded command before the shell starts
    Given the http hook server answers at "/guard" with status 200 and "application/json" containing '{"hookSpecificOutput":{"hookEventName":"PreSkillShellCommand","permissionDecision":"deny","permissionDecisionReason":"policy denied"}}'
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "check" described as "Checks progress." with this body:
      """
      Status: !`touch blocked`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event                | matcher | type | url                      | on failure |
      | guard | PreSkillShellCommand | Bash    | http | {http hook server}/guard | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/demo:check"
    Then the model receives these calls:
      | call | role | text                                              |
      | 1    | user | Status: [not run: blocked by hook: policy denied] |
    Then the project has no file "blocked"
