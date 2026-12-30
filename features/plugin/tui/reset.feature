Feature: Plugin TUI reset

  Reset previews what each scope loses and rebuilds before asking for confirmation.
  The marketplaces and plugin data belong to a disposable Pi home and project.

  Background:
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |

  Scenario: Reset starts with Cancel and keeps both scopes unchanged
    Given pi traces plugin picker file operations
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Personal." to its data directory in the user scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Repository." to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the project scope are remembered
    When the files of the user scope are remembered
    When the user presses "Left Down Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      ❯ Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset
      Scope
      ❯ All
      Project
      User
      [ ] Keep data
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When the user starts tracing the confirmation
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset Project and User?
      Scopes: Project and User
      Delete saved plugin data before rebuilding.
      Rebuild app@tools [project]
      Rebuild app@tools [user]
      Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace
      declarations.
      Reload after recovery to activate the rebuilt artifacts.
      Keep saved options and shared data (_shared).
      Delete all other data, including entries without an installation.
      Project: 1 data entry. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      User: 1 data entry. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      Cancel    Reset
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right Escape" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses the pointer on "Cancel"
    When the user drags the pointer to "Reset"
    When the user releases the pointer on "Reset"
    Then the removal question highlights "Cancel"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Reset"
    Then the files of the project scope are unchanged
    Then the files of the user scope are unchanged
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 0 times during confirmation

  Scenario Outline: Reset rebuilds only the chosen scope
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Saved." to its data directory in the <scope> scope
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Untouched." to its data directory in the <other> scope
    Given what the <scope> scope holds is remembered before the reset
    Given the user has deleted the installed skills of "app@tools" in the <scope> scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the <other> scope are remembered
    When the user presses "Left Down Down Enter <keys>" in the plugin browser
    Then the plugin browser marks the row "<choice>"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset <choice>?
      Scope: <choice>
      <policy>
      Rebuild app@tools [<scope>]
      Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace
      declarations.
      Reload after recovery to activate the rebuilt artifacts.
      Keep saved options and shared data (_shared).
      <detail>
      <choice>: <loss>. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      Cancel    Reset
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Reset"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Reset <choice> scope. Reload to activate." and "❯ Reset" with reload
    Then the <scope> scope holds what it held before the reset
    Then the files of the <other> scope are unchanged
    Then the reset has <effect> the notes of "app@tools" in the <scope> scope
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Reset <choice> scope. Reload to activate.
      <choice>: sweep complete. <outcome>
      Added marketplace tools [<scope>]
      Installed <result> [<scope>]
      Scope: [<scope>]
      /claude:plugin reset --scope <flags>
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """

    Examples:
      | scope   | other   | choice  | keys            | policy                                      | detail                                                            | loss         | effect  | flags               | outcome       | result                |
      | project | user    | Project | Down            | Delete saved plugin data before rebuilding. | Delete all other data, including entries without an installation. | 1 data entry | deleted | project             | Data removed. | app@tools             |
      | user    | project | User    | Down Down       | Delete saved plugin data before rebuilding. | Delete all other data, including entries without an installation. | 1 data entry | deleted | user                | Data removed. | app@tools             |
      | project | user    | Project | End Space Up Up | Keep saved plugin data.                     | Keep data for unrecorded installations too.                       | data kept    | kept    | project --keep-data | Data kept.    | app@tools (data kept) |
      | user    | project | User    | End Enter Up    | Keep saved plugin data.                     | Keep data for unrecorded installations too.                       | data kept    | kept    | user --keep-data    | Data kept.    | app@tools (data kept) |

  Scenario: Reset reports a data-only sweep
    Given the plugin "lost@tools" has written the file "notes.txt" with the text "Unrecorded." to its data directory in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the files of the user scope are remembered
    When the user presses "Left Down Down Enter Down Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses the pointer on "Reset"
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user releases the pointer on "Reset"
    Then the removal question highlights "Cancel"
    When the user clicks "Reset" in the plugin browser
    Then the browser reports "Reset Project scope. Data removed." and "❯ Reset" without reload
    Then the project scope holds no plugin data
    Then the files of the user scope are unchanged
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Reset Project scope. Data removed.  [project]
      /claude:plugin reset --scope project
      1\u20131 of 1
      """

  Scenario: Reset retains saved options and other owners
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "app@{home}/marketplaces/tools": { "options": { "mode": "PRIVATE8" } } }
      }
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "app@{home}/marketplaces/tools": { "options": { "token": "HIDDEN71" } } } }
      """
    Given the config bytes of the user scope are remembered
    Given the agents directory of the user scope holds the file "mine.md" with the text "My own agent."
    Given the agents directory of the user scope holds the file "pi-claude-marketplace-other-notes.md" with the text "My own notes agent."
    Given the shared data of the user scope holds the file "session.env" with the text "Kept." before the reset
    Given what the user scope holds is remembered before the reset
    Given the user has deleted the installed skills of "app@tools" in the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Down Enter" in the plugin browser
    When the user clicks "[ ] Keep data" in the plugin browser
    When the user clicks "User" in the plugin browser
    When the user clicks "User" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Reset User?
      Scope: User
      Keep saved plugin data.
      Rebuild app@tools [user]
      Remove generated plugin state and rebuild from the existing configuration. Keep plugin and marketplace
      declarations.
      Reload after recovery to activate the rebuilt artifacts.
      Keep saved options and shared data (_shared).
      Keep data for unrecorded installations too.
      User: data kept. Rebuild marketplaces: tools.
      Installed: app@tools 1.0.0.
      Cancel    Reset
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Reset"
    When the user confirms the reset twice in one burst
    Then the browser reports "Reset User scope. Reload to activate." and "❯ Reset" with reload
    Then the user scope holds what it held before the reset
    Then the config bytes of the user scope are unchanged
    Then the reset has kept the file "session.env" with the text "Kept." in the shared data of the user scope
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "app@{home}/marketplaces/tools": { "options": { "token": "HIDDEN71" } } } }
      """
    Then the agents directory of the user scope holds these files:
      | file                                 | text                |
      | mine.md                              | My own agent.       |
      | pi-claude-marketplace-other-notes.md | My own notes agent. |
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Reset User scope. Reload to activate.  [user]
      /claude:plugin reset --scope user --keep-data
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the terminal has exposed no source credentials
