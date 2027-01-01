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
    When the user accepts the slow plugin command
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

  Scenario: An unchanged producer runs again without a second prompt
    When the user runs "/claude:plugin install demo@fixtures --scope project" in pi's terminal
    Then pi asks to run "node $PRODUCER demo" for "demo@fixtures"
    When the user accepts the plugin command
    Then the plugin producer ran once for "demo"
    When the user types "/claude:plugin update demo@fixtures --scope project" in pi's terminal and presses "Enter"
    Then the plugin producer runs a second time without a prompt

  Scenario: Declining a source command keeps the browser open and runs nothing
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms the browser install
    Then pi asks to run "node $PRODUCER demo" for "demo@fixtures"
    Then the plugin producer has not run
    When the user declines the plugin command in the browser
    Then the plugin producer has not run
    Then the project scope has no installed plugins
    When the user presses "Escape" in the plugin browser

  Scenario: Approving a source command installs the plugin and keeps the browser open
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms the browser install
    Then pi asks to run "node $PRODUCER demo" for "demo@fixtures"
    Then the plugin producer has not run
    When the user accepts the plugin command in the browser
    Then the plugin producer ran once for "demo"
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | demo-scan |
    When the user presses "Escape" in the plugin browser
