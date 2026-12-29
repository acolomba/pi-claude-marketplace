Feature: Plugin option status

  The typed list and the browser agree about which installations need attention.
  Two plugins from a local marketplace have an invalid value and an unreadable record.

  Scenario: Correcting a disabled plugin in the browser clears only its warning in the list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "min": 1, "max": 5 }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "app@{home}/marketplaces/tools": { "options": { "depth": 99 } } } }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the installation record of the plugin "lib@tools" in the project scope holds plugin options that do not parse
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons         | scope   | version |
      | tools            | project           | app@tools | app  | disabled  | invalid options | project | 1.0.0   |
      | tools            | project           | lib@tools | lib  | installed | unreadable      | project | 1.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      {invalid options}
      ● lib (installed)  @tools  [project]
      {unreadable}
      1\u20132 of 2
      """
    When the user presses "Enter End Up" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Depth (depth) · optional, set {invalid}
      Save
      depth: It takes a number between 1 and 5.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "3" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options return to the browser
    Then the browser reports "✓ Configured app." and "❯ Configure options" without reload
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ● lib (installed)  @tools  [project]
      {unreadable}
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons    | scope   | version |
      | tools            | project           | app@tools | app  | disabled  |            | project | 1.0.0   |
      | tools            | project           | lib@tools | lib  | installed | unreadable | project | 1.0.0   |
