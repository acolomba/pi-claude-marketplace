Feature: Hook HTTP

  A plugin can use an HTTP hook to deny a tool call before it runs.
  A local server records every request from the scripted Pi session.

  Scenario: An HTTP hook on SessionStart installs with a mismatch and sends nothing
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event        | matcher | type | url                      |
      | check | SessionStart | *       | http | {http hook server}/check |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons            | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook type mismatch | project | 1.0.0   |
    When the user starts a new pi session with the hooks recording
    Then the hooks record no runs
    Then the http hook server has received these requests:
      | method | path and query | headers | body |

  Scenario: An installed HTTP hook denies a Bash call
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | check | PreToolUse | Bash    | http | {http hook server}/check |
    Given the marketplace "fixtures" is added to the project scope
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the http hook server has received these requests:
      | method | path and query | headers | body |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                         |
      | 1    | user        | create the file                                              |
      | 2    | user        | create the file                                              |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                   |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: Blocked by the hook |
    Then the project has no file "blocked" after a tool hook
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                             |
      | POST   | /check         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |

  Scenario: An HTTP-only plugin installs without partial consent
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event | matcher | type | url                      |
      | check | Stop  | *       | http | {http hook server}/check |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the http hook server has received these requests:
      | method | path and query | headers | body |

  Scenario: Two identical HTTP hooks send the last copy's headers once
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      | headers            | timeout |
      | first | PreToolUse | Bash    | http | {http hook server}/check | {"X-Copy":"first"} | 8       |
      | last  | PreToolUse | *       | http | {http hook server}/check | {"X-Copy":"last"}  | 9       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                         |
      | 1    | user        | create the file                                              |
      | 2    | user        | create the file                                              |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                   |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: Blocked by the hook |
    Then the project has no file "blocked" after a tool hook
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                                     | body                                                                                                                                                                                             |
      | POST   | /check         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"x-copy":["last"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |

  Scenario: A different query or matching condition keeps HTTP hooks separate
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given the http hook server denies tool calls at "/check?q=1" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name      | event      | matcher | type | url                          | if            | headers                |
      | plain     | PreToolUse | Bash    | http | {http hook server}/check     |               | {"X-Copy":"plain"}     |
      | query     | PreToolUse | Bash    | http | {http hook server}/check?q=1 |               | {"X-Copy":"query"}     |
      | condition | PreToolUse | Bash    | http | {http hook server}/check     | Bash(touch *) | {"X-Copy":"condition"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                         |
      | 1    | user        | create the file                                              |
      | 2    | user        | create the file                                              |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                   |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: Blocked by the hook |
    Then the project has no file "blocked" after a tool hook
    Then the http hook server has received these requests in any order:
      | method | path and query | headers                                                                                                                                                                                          | body                                                                                                                                                                                             |
      | POST   | /check         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"x-copy":["plain"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]}     | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |
      | POST   | /check?q=1     | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"x-copy":["query"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]}     | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |
      | POST   | /check         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"x-copy":["condition"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |

  Scenario: An HTTP hook ignores async and once on two tool calls
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name | event      | matcher | type | url                      | async | once |
      | both | PreToolUse | Bash    | http | {http hook server}/check | true  | true |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                   |
      |       | bash | {"command":"touch blocked"} |
      |       | bash | {"command":"touch again"}   |
      | Done. |      |                             |
    When the user prompts "create the file"
    Then the model receives these calls:
      | call | role        | text                                                         |
      | 1    | user        | create the file                                              |
      | 2    | user        | create the file                                              |
      | 2    | assistant   | tool call bash {"command":"touch blocked"}                   |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: Blocked by the hook |
      | 3    | user        | create the file                                              |
      | 3    | assistant   | tool call bash {"command":"touch blocked"}                   |
      | 3    | tool result | bash failed: PreToolUse:Bash hook error: Blocked by the hook |
      | 3    | assistant   | tool call bash {"command":"touch again"}                     |
      | 3    | tool result | bash failed: PreToolUse:Bash hook error: Blocked by the hook |
    Then the project has no file "again" after a tool hook
    Then the project has no file "blocked" after a tool hook
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                             |
      | POST   | /check         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |
      | POST   | /check         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch again"},"tool_use_id":"{tool use 2}"}   |

  Scenario: A nonmatching condition skips an HTTP hook
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name | event      | matcher | type | url                      | if            |
      | skip | PreToolUse | Bash    | http | {http hook server}/check | Bash(touch *) |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
    When the user prompts "say hello"
    Then the model receives these calls:
      | call | role        | text                                    |
      | 1    | user        | say hello                               |
      | 2    | user        | say hello                               |
      | 2    | assistant   | tool call bash {"command":"echo hello"} |
      | 2    | tool result | bash returned: hello\n                  |
    Then the http hook server has received these requests:
      | method | path and query | headers | body |
