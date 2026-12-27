Feature: Plugin TUI update

  Update now moves one installed plugin to the version that its marketplace offers.
  Local plugins and git repositories in isolated Pi sessions stand in for published ones.

  Scenario: Update installs the newer version and says so
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Uninstall
      Info
      ✓ Updated app: 1.0.0 → 2.0.0.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the staged skills directory of the project scope holds these files:
      | file               | text |
      | app-skill/         |      |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 2.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/app","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 2.0.0.\n |
    When the user notes both scopes' declarations and staged files
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      Disable plugin
      ❯ Update now
      Uninstall
      Info
      ✓ app is already up to date.
      Changes applied. Reload now ^R
      """
    Then both scopes' declarations and staged files are unchanged
