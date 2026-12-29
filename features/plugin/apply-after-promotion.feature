Feature: Plugin apply after promotion

  Apply can disable a dependency that the user installs by name in the browser.
  A local marketplace and a second Pi session let the installation change before Retry.

  Background:
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given another process holds the state lock of the project scope

  Scenario: Retry warns when Apply will disable an enabled dependency
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Enter Enter Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed for lib: lock held. See Messages."
    When the other process releases the state lock of the project scope
    When the user has run "/claude:plugin install app@tools --scope project"
    When the user has run "/claude:plugin uninstall app@tools --scope project"
    When a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | lib    | false   |
    When the user presses "Escape Right Right Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install anyway?
      Apply will disable these plugins in Project scope.
      lib@tools (Base)
      Cancel    Install
      """
    Then the installation record of the project scope gives "lib@tools" the provenance "dependency"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib."
    Then the installation record of the project scope gives "lib@tools" the provenance "explicit"
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | lib@tools | false   |
    When the user has run "/claude:plugin apply --scope project"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | false   |

  Scenario: A promotion in Base leaves a Local disable in effect
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Enter Enter Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed for lib: lock held. See Messages."
    When the other process releases the state lock of the project scope
    When the user has run "/claude:plugin install app@tools --scope project"
    When the user has run "/claude:plugin uninstall app@tools --scope project"
    When the user has run "/claude:plugin disable lib@tools --scope project"
    When a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | lib    | false   |
    When the user presses "Escape Right Right Right Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install anyway?
      Apply will disable these plugins in Project scope.
      lib@tools (Local)
      Cancel    Install
      """
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib."
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | lib@tools | true    |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        | enabled |
      | lib@tools | false   |
    When the user has run "/claude:plugin apply --scope project"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | false   |

  Scenario: A promotion in Local enables the dependency without a warning
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Enter Enter Home Right End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Install failed for lib: lock held. See Messages."
    When the other process releases the state lock of the project scope
    When the user has run "/claude:plugin install app@tools --scope project"
    When the user has run "/claude:plugin uninstall app@tools --scope project"
    When the user has run "/claude:plugin disable lib@tools --scope project"
    When a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | lib    | false   |
    When the user presses "Escape Right Right Right Enter Down Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib."
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | lib@tools | false   |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        | enabled |
      | lib@tools | true    |
    When the user has run "/claude:plugin apply --scope project"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
