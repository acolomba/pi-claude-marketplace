Feature: Plugin option status

  The typed list and the browser agree about which installations need attention.
  The plugins come from a local marketplace and use the same options in both scopes.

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
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "lib",
        "version": "1.0.0",
        "userConfig": {
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "min": 1, "max": 5 },
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": {
          "app@{home}/marketplaces/tools": { "options": { "depth": 99 } },
          "lib@{home}/marketplaces/tools": { "options": { "depth": 99 } }
        }
      }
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

  Scenario: Search and info keep both warnings in order for an enabled and a disabled installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | tint | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "min": 1, "max": 5 },
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given the published plugin "tint" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "tint",
        "version": "1.0.0",
        "userConfig": {
          "color": { "type": "string", "title": "Color", "description": "The color.", "required": true, "default": "blue" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "app@{home}/marketplaces/tools": { "options": { "depth": 99 } } } }
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin disable app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install tint@tools --scope project"
    When the user runs "/claude:plugin search app"
    Then the result lists these plugins:
      | marketplace | id        | name | status    | reasons                          | scope   | version |
      | tools       | app@tools | app  | installed | invalid options, requires config | project | 1.0.0   |
      | tools       | app@tools | app  | disabled  | invalid options, requires config | user    | 1.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      {invalid options, requires config}
      ◍ app (disabled)  @tools  [user]
      {invalid options, requires config}
      ● tint (installed)  @tools  [project]
      1\u20133 of 3
      """
    When the user types "app" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      {invalid options, requires config}
      ◍ app (disabled)  @tools  [user]
      {invalid options, requires config}
      1\u20132 of 2
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app {invalid options, requires config}
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Components: Skills
      ❯ Enable plugin
      Update now
      Uninstall
      Configure options
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◍ app@tools [user]
      Version: 1.0.0
      Status: disabled {invalid options, requires config}
      No description provided.
      Skills · supported
      depth: It takes a number between 1 and 5.
      Option: depth (optional, not usable) · depth: It takes a number between 1 and 5.
      Option: team (required, not set)
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
