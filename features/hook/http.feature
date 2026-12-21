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
      | method | path and query | headers | body |
      | POST | /check | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"touch blocked"},"tool_use_id":"{tool use 1}"} |
