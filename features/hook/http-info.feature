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
