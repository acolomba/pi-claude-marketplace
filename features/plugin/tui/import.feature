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

  Scenario: Import returns to Settings without changing either scope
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
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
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
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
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
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    Then both scopes' declarations and staged files are unchanged
    Then the import leaves no installation record in the project scope
    Then the import leaves no installation record in the user scope

  Scenario: Import keeps the scope of each Claude Code item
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
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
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
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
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
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      ❯ Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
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

  Scenario: Import counts skipped and failed items separately
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | bad  | 1.0.0   |
    Given the published plugin "bad" of the marketplace "tools" has an output style
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": false, "bad@tools": true, "missing@tools": true, "app@unmapped": true, "app@other": true },
        "extraKnownMarketplaces": {
          "tools": { "directory": "{home}/marketplaces/tools" },
          "other": { "directory": "{home}/marketplaces/fixtures" }
        }
      }
      """
    Given the local claude code settings of the project enable "app@tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter Down" in the plugin browser
    Then the plugin browser marks the row "Project"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Import" with reload
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Import partially completed. See Messages. Reload to activate.
      Project: 8 discovered, 0 added, 1 enabled, 6 skipped, 1 failed.
      Skipped marketplace tools [project] (already present)
      Failed marketplace other [project] (add failed)
      Skipped marketplace unmapped [project] (unmappable marketplace source)
      Enabled plugin app@tools [project]
      Unavailable plugin bad@tools [project] (unsupported component)
      Unavailable plugin missing@tools [project] (not in manifest)
      Skipped plugin app@other [project] (marketplace failed)
      Skipped plugin app@unmapped [project] (unmappable marketplace source)
      Diagnostic [project]: unmappable marketplace source
      Scope: [project]
      /claude:plugin import --scope project
      Retry checks all current Claude Code settings in Project scope.
      ❯ Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the import leaves no installation record in the user scope
    When the user presses "Enter" in the plugin browser
    Then the tab strip names "Messages (2)"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Project: 8 discovered, 0 added, 7 skipped, 1 failed." and "Skipped plugin app@tools [project] (already installed)" with reload

  Scenario: Import finds no settings
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "No items to import." and "❯ Import" without reload
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      No items to import.
      Project: 0 discovered, 0 added, 0 skipped, 0 failed.
      User: 0 discovered, 0 added, 0 skipped, 0 failed.
      Scope: [project] [user]
      /claude:plugin import
      ❯ Dismiss message
      """
    Then both scopes' declarations and staged files are unchanged
    Then the import leaves no installation record in the project scope
    Then the import leaves no installation record in the user scope

  Scenario: Import adds only a marketplace
    Given the marketplace "empty" is published as a dir source
    Given the browser uses the project claude folder for user settings
    Given the claude code settings file of the project scope holds this text:
      """
      { "extraKnownMarketplaces": { "empty": { "directory": "{home}/marketplaces/empty" } } }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Imported from Claude Code into both scopes." and "❯ Import" without reload
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Imported from Claude Code into both scopes.
      Project: 1 discovered, 1 added, 0 skipped, 0 failed.
      Added marketplace empty [project]
      User: 1 discovered, 1 added, 0 skipped, 0 failed.
      Added marketplace empty [user]
      Scope: [project] [user]
      /claude:plugin import
      ❯ Dismiss message
      """
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | empty | {home}/marketplaces/empty |
    Then the project scope has no installed plugins
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    |
      | empty | {home}/marketplaces/empty |
    When the user presses "Escape Right Down Enter Enter" in the plugin browser
    Then the browser reports "No changes to import." and "❯ Import" without reload
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Project: 1 discovered, 0 added, 1 skipped, 0 failed." and "Skipped marketplace empty [project] (already present)" without reload

  Scenario: Import keeps credentials out of results
    Given the claude code settings file of the project scope holds this text:
      """
      { "enabledPlugins": { "PRIVATE8\u001b[31m": true },
        "extraKnownMarketplaces": {
          "bad\u001b[31m": { "directory": "{home}/PRIVATE8" },
          "ghp_PRIVATE8ZZZZZZZZZZZZ": { "file": "unmapped" },
          "remote": { "source": { "source": "file", "url": "https://alice:HIDDEN71@example.test/catalog?token=DEMO42" } }
        } }
      """
    Given the claude code settings file of the user scope holds this text:
      """
      { "apiKey": "PRIVATE8", "url": "https://alice:HIDDEN71@example.test",
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Import failed." and "❯ Import" without reload
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Failed marketplace (invalid name) [project] (add failed)" and "Diagnostic [user]: malformed json" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Import failed. See Messages.
      Project: 3 discovered, 0 added, 2 skipped, 1 failed.
      Failed marketplace (invalid name) [project] (add failed)
      Skipped marketplace *** [project] (unmappable marketplace source)
      Skipped marketplace remote [project] (unmappable marketplace source)
      User: 0 discovered, 0 added, 0 skipped, 0 failed.
      Diagnostic [project]: malformed plugin ref
      Diagnostic [project]: unmappable marketplace source
      Diagnostic [project]: unmappable marketplace source
      Diagnostic [user]: malformed json
      Scope: [project] [user]
      /claude:plugin import
      Retry checks all current Claude Code settings in Project scope.
      ❯ Retry
      Dismiss message
      """
    Then the terminal has exposed no source credentials

  Scenario: Import retries the failed scope after a lock is released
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
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When another process holds the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Import" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the import leaves no installation record in the user scope
    When the config and installation record bytes of the project scope are remembered
    When the other process releases the state lock of the user scope
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Import partially completed. See Messages. Reload to activate.
      Project: 2 discovered, 2 added, 0 skipped, 0 failed.
      Added marketplace tools [project]
      Installed plugin app@tools [project]
      User: 2 discovered, 0 added, 1 skipped, 1 failed.
      Failed marketplace tools [user] (lock held)
      Skipped plugin app@tools [user] (marketplace failed)
      Scope: [project] [user]
      /claude:plugin import
      Retry checks all current Claude Code settings in User scope.
      ❯ Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the tab strip names "Messages (2)"
    Then the browser reports "Imported from Claude Code into User scope." and "/claude:plugin import --scope user" with reload
    Then the config and installation record bytes of the project scope are unchanged
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    When the user presses "Down Enter" in the plugin browser
    Then the browser reports "Failed marketplace tools [user] (lock held)" and "❯ Dismiss message" with reload

  Scenario: Import retries a failed enable declaration
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/tools" } }
      }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the project scope folder becomes read-only for import
    When the user presses "Left Down Enter Down Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Import" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | false   |
    When the project scope folder becomes writable again for import
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Check claude-plugins.json [project]. Review enabled: true for app@tools before retrying." and "❯ Retry" with reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Imported from Claude Code into Project scope." and "/claude:plugin import --scope project" with reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Repaired declarations in claude-plugins.json [project]." and "❯ Dismiss message" with reload
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | true    |

  Scenario: Import retires Retry after a manual repair before opening Messages
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/tools" } }
      }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the project scope folder becomes read-only for import
    When the user presses "Left Down Enter Down Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Import" with reload
    When the project scope folder becomes writable again for import
    When the user has edited the "claude-plugins.json" file of the project scope by hand to hold this "plugins" member:
      """
      { "app@tools": { "enabled": true } }
      """
    When the config and installation record bytes of the project scope are remembered
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Dismiss message" with reload
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Import retires Retry after a manual repair while Retry is visible
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/tools" } }
      }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the project scope folder becomes read-only for import
    When the user presses "Left Down Enter Down Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Import" with reload
    When the project scope folder becomes writable again for import
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Check claude-plugins.json [project]. Review enabled: true for app@tools before retrying." and "❯ Retry" with reload
    When the user has edited the "claude-plugins.json" file of the project scope by hand to hold this "plugins" member:
      """
      { "app@tools": { "enabled": true } }
      """
    When the config and installation record bytes of the project scope are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Nothing left to retry." and "❯ Dismiss message" with reload
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Import retries only the scope whose declarations were not saved
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/tools" } }
      }
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {"extraKnownMarketplaces":{"tools":{"directory":"{home}/marketplaces/tools"}}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When a config in scope project and layer base, with this text:
      """
      {
      """
    When the user presses "Left Down Enter Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Import" without reload
    When the config and installation record bytes of the user scope are remembered
    When a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Failed to save declarations in claude-plugins.json [project]." and "❯ Retry" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Imported from Claude Code into Project scope." and "/claude:plugin import --scope project" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Repaired declarations in claude-plugins.json [project]." and "❯ Dismiss message" without reload
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |

  Scenario: Import drops a resolved retry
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
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When another process holds the state lock of the project scope
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Import partially completed." and "❯ Import" with reload
    When the other process releases the state lock of the project scope
    When the user presses "Left Enter" in the plugin browser
    Then the browser reports "Retry checks all current Claude Code settings in Project scope." and "❯ Retry" with reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user has run "/claude:plugin import --scope project"
    When the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left Enter" in the plugin browser
    Then the browser reports "Failed marketplace tools [project] (lock held)" and "❯ Dismiss message" with reload
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Import still reports a slow operation after close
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
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | bash | {"command": "until [ -e tool-may-end ]; do sleep 0.1; done"} |
      | Done. |      |                                                              |
    Given the user starts the prompt "Wait for the file" in pi's terminal, whose tool keeps running
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user starts import while the project settings read is pending
    Then the browser reports "Work continues after close. See Messages." and "Importing from Claude Code…" without reload
    When the user presses "Down" while the browser works and sees "❯ Reset"
    When the user presses "Down" while the browser works and sees "❯ Reload now"
    When the user presses "Enter" while the browser works and sees "Still importing from Claude Code. Wait for it to finish."
    When the user presses "Left" while the browser works and sees "Importing from Claude Code…"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" while an operation runs and sees "Importing from Claude Code…"
    When the user presses "Left" while the browser works and sees "❯ Autoapply"
    When the user presses "Down" while the browser works and sees "❯ Import"
    When the user presses "Down" while the browser works and sees "❯ Reset"
    When the user presses "Down" while the browser works and sees "❯ Reload now"
    When the user presses "Enter" while the browser works and sees "Still importing from Claude Code. Wait for it to finish."
    When the pending browser read finishes
    When the user presses "Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the browser reports "Imported from Claude Code into both scopes." and "Reload to activate." with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    When the tool of the running prompt ends

  @mcp
  Scenario: Import activates the installed skill and server
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install lib@tools --scope user"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^2.0.0   |
      | lib  | 2.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the stub mcp server "stub"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/tools" } }
      }
      """
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Down Enter" in the plugin browser
    Then the plugin browser marks the row "All"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Imported from Claude Code into both scopes." and "❯ Import" with reload
    When the user presses "Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Imported from Claude Code into both scopes. Reload to activate.
      Project: 0 discovered, 0 added, 0 skipped, 0 failed.
      User: 2 discovered, 1 added, 1 skipped, 0 failed.
      Skipped marketplace tools [user] (already present)
      Installed plugin app@tools [user]
      Updated dependency lib@tools [user]
      Scope: [project] [user]
      /claude:plugin import
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"
    Then the running pi can call the stub mcp server of app
