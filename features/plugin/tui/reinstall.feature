Feature: Plugin TUI reinstall

  Reinstall repairs one installed plugin from its page and asks first about its saved data.
  Local plugins and git repositories in isolated Pi sessions stand in for published ones.

  Scenario Outline: Reinstall deletes or keeps the saved data as chosen
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the user has deleted the installed skills of "app@tools" in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reinstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      Without it, the plugin's saved data is deleted.
      Reinstall
      """
    When the user presses "<keys> Enter" in the plugin browser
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
      ❯ Reinstall
      Uninstall
      Info
      <result>
      Changes applied. Reload now ^R
      """
    Then the reinstall has <fate> the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then the staged skills directory of the project scope holds these files:
      | file               | text |
      | app-skill/         |      |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 1.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/app","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 1.0.0.\n |
    When the user presses "Escape Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ <result>  [project]
      <command>
      1\u20131 of 1   Changes applied. Reload now ^R
      """

    Examples:
      | keys      | fate    | result                        | command                                                        |
      | End       | deleted | ✓ Reinstalled app.            | /claude:plugin reinstall app@tools --scope project             |
      | Enter End | kept    | ✓ Reinstalled app. Data kept. | /claude:plugin reinstall app@tools --scope project --keep-data |

  Scenario: A reinstall that fails keeps the saved data
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Down Enter" in the plugin browser
    When the user notes both scopes' declarations and staged files
    When the user presses "End Enter" in the plugin browser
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
      ❯ Reinstall
      Uninstall
      Info
      ⊘ Reinstall failed for app: lock held.
      """
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    Then both scopes' declarations and staged files are unchanged
