Feature: Hook idle notification

  A Notification hook whose matcher admits idle_prompt installs with no reason and stays staged, as Claude Code
  stages it. A script hook that records each run stands in for a plugin's hook.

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
