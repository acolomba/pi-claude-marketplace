Feature: Plugin TUI import

  Import reads the selected Claude Code settings and preserves each source scope.
  Two local marketplaces offer different versions of the same plugin in a disposable Pi home.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [{ "name": "app", "source": "./plugins/app", "version": "2.0.0" }]
      }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true, "off@tools": false },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/tools" } }
      }
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/fixtures" } }
      }
      """

  Scenario: Import returns to Settings without changing either scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reload now
      Reload Pi even when no plugin changes are pending
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Import
      Scope
      ❯ All
      Keep each item in its Claude Code scope
      Project
      User
      """
    When the user presses "Down Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reload now
      Reload Pi even when no plugin changes are pending
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Import
      Scope
      ❯ All
      Keep each item in its Claude Code scope
      Project
      User
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reload now
      Reload Pi even when no plugin changes are pending
      """
    Then both scopes' declarations and staged files are unchanged
    Then the import leaves no installation record in the project scope
    Then the import leaves no installation record in the user scope

  Scenario: Import keeps the scope of each Claude Code item
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reload now
      Reload Pi even when no plugin changes are pending
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Import
      Scope
      ❯ All
      Keep each item in its Claude Code scope
      Project
      User
      """
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Imported from Claude Code into both scopes." and "❯ Import" with reload
    When the user presses "Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Imported from Claude Code into both scopes. Reload to activate.  [project] [user]
      /claude:plugin import
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the staged skills directory of the project scope holds these files:
      | file               | text                                                                                                                                                                                                                                                                         |
      | app-skill/         |                                                                                                                                                                                                                                                                              |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 1.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/app","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 1.0.0.\n |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                       |
      | tools | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the staged skills directory of the user scope holds these files:
      | file               | text                                                                                                                                                                                                                                                                      |
      | app-skill/         |                                                                                                                                                                                                                                                                           |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 2.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/app","pluginData":"{agent dir}/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 2.0.0.\n |

    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Imported from Claude Code into both scopes. Reload to activate.
      Project: 2 discovered, 2 added, 0 skipped, 0 failed.
      Added marketplace tools [project]
      Installed plugin app@tools [project]
      User: 2 discovered, 2 added, 0 skipped, 0 failed.
      Added marketplace tools [user]
      Installed plugin app@tools [user]
      Scope: [project] [user]
      /claude:plugin import
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      1\u20132 of 2   Changes applied. Reload now ^R
      """

  Scenario Outline: Import changes only the selected scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the <other> scope
    Given the config and installation record bytes of the <other> scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reload now
      Reload Pi even when no plugin changes are pending
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Import
      Scope
      ❯ All
      Keep each item in its Claude Code scope
      Project
      User
      """
    When the user presses "<keys>" in the plugin browser
    Then the plugin browser marks the row "<choice>"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Imported from Claude Code into <choice> scope." and "❯ Import" with reload
    When the user presses "Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Imported from Claude Code into <choice> scope. Reload to activate.  [<scope>]
      /claude:plugin import --scope <scope>
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the config and installation record bytes of the <other> scope are unchanged
    Then the installation record of the <scope> scope holds these plugins:
      | id        | version   | enabled |
      | app@tools | <version> | true    |

    Examples:
      | keys      | choice  | scope   | other   | version |
      | Down      | Project | project | user    | 1.0.0   |
      | Down Down | User    | user    | project | 2.0.0   |
      | End Up    | Project | project | user    | 1.0.0   |

  Scenario: Import ignores a canceled click
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reload now
      Reload Pi even when no plugin changes are pending
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Import
      Scope
      ❯ All
      Keep each item in its Claude Code scope
      Project
      User
      """
    When the user presses the pointer on "Project"
    When the user drags the pointer to "User"
    When the user releases the pointer on "User"
    When the user presses the pointer on "User"
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user releases the pointer on "User"
    Then the plugin browser shows these rows:
      """
      ‹ Import
      Scope
      ❯ All
      Keep each item in its Claude Code scope
      Project
      User
      """
    Then both scopes' declarations and staged files are unchanged
    When the user clicks "Project" in the plugin browser
    Then the plugin browser marks the row "Project"
    When the user clicks "Project" in the plugin browser
    Then the browser reports "Imported from Claude Code into Project scope." and "❯ Import" with reload
    When the user presses "Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Imported from Claude Code into Project scope. Reload to activate.
      [project]
      /claude:plugin import --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the import leaves no installation record in the user scope
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
