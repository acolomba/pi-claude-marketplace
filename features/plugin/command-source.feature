Feature: Plugin command source

  A local tool produces the plugin and records each run.
  Pi shows its exact command before the tool can touch the user's files.

  Background:
    Given a local tool produces a plugin with a skill
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "demo", "source": { "source": "command", "command": "node $PRODUCER demo" } },
          { "name": "linked", "source": { "source": "command", "command": "node $PRODUCER linked", "mode": "link" } },
          { "name": "slow", "source": { "source": "command", "command": "node $PRODUCER slow", "timeout": 1 } }
        ]
      }
      """
    Given the marketplace "fixtures" is added to the project scope

  Scenario: An accepted command installs an independent copy
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then pi asks to run "node $PRODUCER demo" for "demo@fixtures"
    Then the plugin producer has not run
    When the user accepts the plugin command
    Then the plugin producer ran once for "demo"
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | demo-scan |
    Then the installed plugin is an independent copy of the producer's files

  Scenario: Declining a command leaves the plugin uninstalled
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then pi asks to run "node $PRODUCER demo" for "demo@fixtures"
    When the user declines the plugin command
    Then the plugin producer has not run
    Then the project scope has no installed plugins

  Scenario: A producer that times out leaves no copy
    When the user runs "/claude:plugin install slow@fixtures --scope project" in pi's terminal
    Then pi asks to run "node $PRODUCER slow" for "slow@fixtures"
    When the user accepts the plugin command
    Then the plugin producer ran once for "slow"
    Then the project scope has no installed plugins

  Scenario: A command cannot install a live link
    When the user runs "/claude:plugin install linked@fixtures --scope project" in pi's terminal
    Then pi refuses the plugin command because "only copy is supported"
    Then the plugin producer has not run
    Then the project scope has no installed plugins

  Scenario: A command submitted by an automated client cannot approve itself
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed |                  | project | The plugin source command needs your approval. | false           |       |                  |
    Then the plugin producer has not run
    Then the project scope has no installed plugins

  Scenario: Changing an approved command asks again
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then pi asks to run "node $PRODUCER demo" for "demo@fixtures"
    When the user accepts the plugin command
    Then the plugin producer ran once for "demo"
    When the marketplace changes the plugin command to "node $PRODUCER changed"
    When the user types "/claude:plugin update demo@fixtures --scope project" in pi's terminal and presses "Enter"
    Then pi asks to run "node $PRODUCER changed" for "demo@fixtures"
    When the user declines the plugin command
    Then the plugin producer ran once for "demo"
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | demo-scan |

  Scenario: An unchanged command shows the previous approval
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then pi asks to run "node $PRODUCER demo" for "demo@fixtures"
    When the user accepts the plugin command
    Then the plugin producer ran once for "demo"
    When the user types "/claude:plugin update demo@fixtures --scope project" in pi's terminal and presses "Enter"
    Then pi remembers the approved plugin command
    When the user declines the plugin command
    Then the plugin producer ran once for "demo"
