Feature: Hook HTTP info

  Info lists the hosts that a plugin can contact and keeps URL secrets private.
  A local marketplace supplies the files and a loopback server records requests.

  Background:
    Given the http hook server denies tool calls at "/check" with "Blocked by the hook"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: Info names the HTTP hosts before installation
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event        | matcher | type | url                      |
      | check | SessionStart | *       | http | {http hook server}/check |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "hooks": {
          "PreToolUse": [{ "matcher": "Bash", "hooks": [
            { "type": "http", "url": "http://usr:canary-password@LOCALHOST:9002/private-path?key=canary-query#canary-fragment", "headers": { "X-Secret": "canary-header" } },
            { "type": "http", "url": "https://localhost:9001/check" },
            { "type": "http", "url": "http://localhost:9002/other" }
          ] }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                          |
      | marketplace details autoupdate | false                                                                                                                                                                |
      | marketplace name               | fixtures                                                                                                                                                             |
      | marketplace scope              | project                                                                                                                                                              |
      | needs reload                   | false                                                                                                                                                                |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]                                                                                                                            |
      | plugin components resolved     | true                                                                                                                                                                 |
      | plugin components skills       | demo-skill                                                                                                                                                           |
      | plugin id                      | demo@fixtures                                                                                                                                                        |
      | plugin name                    | demo                                                                                                                                                                 |
      | plugin notes                   | hook on SessionStart (matcher "*") of type "http" will not run: Claude Code does not run http hooks on SessionStart, HTTP hook hosts: localhost:9001, localhost:9002 |
      | plugin reasons                 |                                                                                                                                                                      |
      | plugin status                  | available                                                                                                                                                            |
      | plugin version                 | 1.0.0                                                                                                                                                                |
      | severity                       | info                                                                                                                                                                 |
    Then the http hook server has received these requests:
      | method | path and query | headers | body |

  Scenario: Info keeps HTTP hosts visible after installation
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event        | matcher | type | url                      |
      | check | SessionStart | *       | http | {http hook server}/check |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "hooks": {
          "PreToolUse": [{ "matcher": "Bash", "hooks": [
            { "type": "http", "url": "http://usr:canary-password@LOCALHOST:9002/private-path?key=canary-query#canary-fragment", "headers": { "X-Secret": "canary-header" } },
            { "type": "http", "url": "https://localhost:9001/check" },
            { "type": "http", "url": "http://localhost:9002/other" }
          ] }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                          |
      | marketplace details autoupdate | false                                                                                                                                                                |
      | marketplace name               | fixtures                                                                                                                                                             |
      | marketplace scope              | project                                                                                                                                                              |
      | needs reload                   | false                                                                                                                                                                |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]                                                                                                                            |
      | plugin components resolved     | true                                                                                                                                                                 |
      | plugin components skills       | demo-skill                                                                                                                                                           |
      | plugin id                      | demo@fixtures                                                                                                                                                        |
      | plugin name                    | demo                                                                                                                                                                 |
      | plugin notes                   | hook on SessionStart (matcher "*") of type "http" will not run: Claude Code does not run http hooks on SessionStart, HTTP hook hosts: localhost:9001, localhost:9002 |
      | plugin reasons                 |                                                                                                                                                                      |
      | plugin scope                   | project                                                                                                                                                              |
      | plugin status                  | installed                                                                                                                                                            |
      | plugin version                 | 1.0.0                                                                                                                                                                |
      | severity                       | info                                                                                                                                                                 |
    Then the http hook server has received these requests:
      | method | path and query | headers | body |

  Scenario: Info includes a skill's HTTP host only once
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "http", "url": "https://LOCALHOST:9002/plugin" }] }] } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/guard/SKILL.md" with this text:
      """
      ---
      name: guard
      description: Check the call.
      hooks:
        Stop:
          - hooks:
              - {type: http, url: "https://localhost:9002/shared"}
              - {type: http, url: "http://localhost:9001/private?key=secret"}
        SessionStart:
          - hooks: [{type: http, url: "http://localhost:9003/ignored"}]
      ---
      Check the call.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                     |
      | marketplace details autoupdate | false                                           |
      | marketplace name               | fixtures                                        |
      | marketplace scope              | project                                         |
      | needs reload                   | false                                           |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]       |
      | plugin components resolved     | true                                            |
      | plugin components skills       | demo-skill, guard                               |
      | plugin id                      | demo@fixtures                                   |
      | plugin name                    | demo                                            |
      | plugin notes                   | HTTP hook hosts: localhost:9001, localhost:9002 |
      | plugin reasons                 |                                                 |
      | plugin status                  | available                                       |
      | plugin version                 | 1.0.0                                           |
      | severity                       | info                                            |
    Then the http hook server has received these requests:
      | method | path and query | headers | body |

  Scenario: Reinstall activates an HTTP hook missing from an earlier partial installation
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "hooks": [{ "type": "mcp_tool", "server": "tools", "tool": "check" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --partial"
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event      | matcher | type | url                      |
      | check | PreToolUse | Bash    | http | {http hook server}/check |
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
      |       | bash | {"command":"echo hello"} |
      | Done. |      |                          |
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported hooks | project | 1.0.0   |
    When the user prompts "say hello"
    Then the model receives these calls:
      | call | role        | text                                    |
      | 1    | user        | say hello                               |
      | 2    | user        | say hello                               |
      | 2    | assistant   | tool call bash {"command":"echo hello"} |
      | 2    | tool result | bash returned: hello\n                  |
    Then the http hook server has received these requests:
      | method | path and query | headers | body |
    When the user runs "/claude:plugin reinstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | reinstalled |         | project | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say hello again"
    Then the http hook server has received these requests:
      | method | path and query | headers                                                                                                                                                                   | body                                                                                                                                                                                          |
      | POST   | /check         | {"accept":["application/json, text/plain, */*"],"content-type":["application/json"],"content-length":["{body bytes}"],"host":["{http hook host}"],"connection":["close"]} | {"session_id":"{session id}","transcript_path":"","cwd":"{project dir}","hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"echo hello"},"tool_use_id":"{tool use 1}"} |
    Then the model receives these calls:
      | call | role        | text                                                         |
      | 3    | user        | say hello                                                    |
      | 3    | assistant   | tool call bash {"command":"echo hello"}                      |
      | 3    | tool result | bash returned: hello\n                                       |
      | 3    | assistant   | Done.                                                        |
      | 3    | user        | say hello again                                              |
      | 4    | user        | say hello                                                    |
      | 4    | assistant   | tool call bash {"command":"echo hello"}                      |
      | 4    | tool result | bash returned: hello\n                                       |
      | 4    | assistant   | Done.                                                        |
      | 4    | user        | say hello again                                              |
      | 4    | assistant   | tool call bash {"command":"echo hello"}                      |
      | 4    | tool result | bash failed: PreToolUse:Bash hook error: Blocked by the hook |
