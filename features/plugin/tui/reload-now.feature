Feature: Plugin TUI reload now

  Reload now makes Pi load what the browser changed, with no typed command and no restart.
  The scenarios install local plugins in a real Pi terminal and ask that Pi which skills it has.

  Scenario: Reload now activates the plugin that the browser installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "app-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      Uninstall
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"

  Scenario: A click on the reload notice reloads Pi
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the browser terminal loads the plugin registry probe
    Given the running pi has the skill "app-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ✓ Disabled app.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user clicks "Changes applied. Reload now ^R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has no skill "app-skill"

  Scenario: Settings offers Reload now when nothing has changed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "app-skill"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left" in the plugin browser
    Then the plugin browser has no search field
    Then the plugin browser shows these rows:
      """
      ❯ Reload now
      Reload Pi even when no plugin changes are pending
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter select
      ← → tabs · Esc close
      """
    When the user presses "Ctrl+R" in the plugin browser, which changes nothing
    When the user types "app" in the plugin browser, which changes nothing
    When the user presses "Right" in the plugin browser
    Then the search field keeps "Search plugins…"
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser marks the row "Reload now"
    When the user presses "Enter" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"
