Feature: Hook idle notification

  A Notification hook installs and stays staged, as Claude Code stages it: with no reason when its matcher admits
  idle_prompt, the one notification type that Pi raises, and with the reason hook matcher mismatch when it cannot.
  A script hook that records each run stands in for a plugin's hook.

  Scenario: A plugin whose Notification hook matches idle_prompt installs with no reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Info on a plugin whose Notification hook matches idle_prompt names the plugin available
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                |
      | marketplace details autoupdate | false                      |
      | marketplace name               | fixtures                   |
      | marketplace scope              | project                    |
      | needs reload                   | false                      |
      | plugin components hooks        | [{"event":"Notification"}] |
      | plugin components resolved     | true                       |
      | plugin components skills       | demo-skill                 |
      | plugin id                      | demo@fixtures              |
      | plugin name                    | demo                       |
      | plugin reasons                 |                            |
      | plugin status                  | available                  |
      | plugin version                 | 1.0.0                      |
      | severity                       | info                       |

  Scenario: A plugin whose Notification matcher cannot match idle_prompt installs and reports a hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "Notification": [{ "matcher": "permission_prompt", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook matcher mismatch | project | 1.0.0   |

  Scenario: Info on a plugin whose Notification matcher cannot match idle_prompt shows one note for the matcher
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "Notification": [
            {
              "matcher": "permission_prompt",
              "hooks": [{ "type": "command", "command": "true" }, { "type": "command", "command": "echo second" }]
            }
          ]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                            |
      | marketplace details autoupdate | false                                                                                                                                  |
      | marketplace name               | fixtures                                                                                                                               |
      | marketplace scope              | project                                                                                                                                |
      | needs reload                   | false                                                                                                                                  |
      | plugin components hooks        | [{"event":"Notification"}]                                                                                                             |
      | plugin components resolved     | true                                                                                                                                   |
      | plugin components skills       | demo-skill                                                                                                                             |
      | plugin id                      | demo@fixtures                                                                                                                          |
      | plugin name                    | demo                                                                                                                                   |
      | plugin notes                   | hook on Notification (matcher "permission_prompt") does not match idle_prompt, the one notification type that Pi raises: it never runs |
      | plugin reasons                 |                                                                                                                                        |
      | plugin status                  | available                                                                                                                              |
      | plugin version                 | 1.0.0                                                                                                                                  |
      | severity                       | info                                                                                                                                   |
