Feature: Plugin TUI view state

  A list keeps its place while the plugins around the cursor change.
  Local marketplaces offer numbered plugins in an isolated terminal.

  Scenario: An install keeps the list on the plugin that took its place
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers 8 numbered plugins
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Down" in the plugin browser
    Then the plugin browser marks the row "○ lib-03 (available)  @tools  [project]"
    When the user presses "Enter Enter Enter" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "○ lib-04 (available)  @tools  [project]"
    When the user presses "End" in the plugin browser
    Then the plugin browser marks the row "○ lib-08 (available)  @tools  [project]"
    When the user presses "Enter Enter Enter" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "○ lib-07 (available)  @tools  [project]"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | lib-03@tools |
      | lib-08@tools |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | lib-03@tools | 1.0.0   | true    |
      | lib-08@tools | 1.0.0   | true    |

  Scenario: Moving down stops at the last plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers 8 numbered plugins
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "End" in the plugin browser
    Then the plugin browser marks the row "○ lib-08 (available)  @tools  [project]"
    When the user presses "Down" in the plugin browser, which changes nothing
    Then the plugin browser marks the row "○ lib-08 (available)  @tools  [project]"
