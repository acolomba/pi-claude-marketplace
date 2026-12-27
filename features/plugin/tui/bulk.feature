Feature: Plugin TUI bulk

  One command changes every installed plugin of a scope, of both scopes or of a marketplace. Its result leaves out no
  plugin that stayed as it was, and its message has the reason for each. Local plugins and a loopback https git host
  stand in for published ones.

  Scenario: Installed has its actions once a plugin is installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Ctrl+A" in the plugin browser, which changes nothing
    When the user presses "Left Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A
      """
    When the user presses "Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      Changes applied. Reload now ^R
      """

  Scenario: Update plugins takes both scopes and names what it leaves out
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | off  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "more" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install off@tools --scope project"
    Given the user has run "/claude:plugin disable off@tools --scope project"
    Given the user has run "/claude:plugin install tool@more --scope user"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
      | lib  | 2.0.0   |
      | off  | 2.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "more" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Ctrl+A Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update plugins
      Scope
      ❯ All
      Project
      User
      Configurations: (x) All  ( ) Local only
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      ❯ Update plugins
      ✓ Updated 2 plugins. Needs Partial: lib. Disabled, not installed: off.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
      | off@tools | 2.0.0   | false   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | tool@more | 2.0.0   | true    |
    When the user presses "Escape Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated 2 plugins. Needs Partial: lib. Disabled, not installed: off.
      tool@more [user]: 1.0.0 → 2.0.0.
      app@tools [project]: 1.0.0 → 2.0.0.
      lib@tools [project]: needs Partial (unsupported hooks).
      off@tools [project]: disabled. The offered version is recorded, nothing installed.
      Scope: [project] [user]
      /claude:plugin update
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
