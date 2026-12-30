Feature: Plugin TUI navigation

  Returning to a list keeps the current selection. Closing the browser returns control to Pi.
  An isolated terminal and local plugins exercise back, interrupt and reload.

  Scenario: Pending is the fourth tab and Back leaves Autoapply on Settings
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Enter Down Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoapply
      Scope       Base         Local
      User        Inherit      Inherit
      Project     Inherit    ❯ Inherit
      Effective: Off · default
      Apply configuration when Pi starts or reloads.
      Inherit leaves the setting unset in this file.
      Project overrides User. Local overrides Base.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Tab and Shift Tab reach every root in order
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses "Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user presses "Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user presses "Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    When the user presses "Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Installing from a marketplace preserves every parent page
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ○ lib (available)  @tools  [project]
      ○ lint (available)  @extras  [user]
      1\u20133 of 3
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ extras [user]
      1 available -- {home}/marketplaces/extras
      tools [project]
      2 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ○ lib (available)  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      ○ lib (available)  [project]
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the browser and typed installations match before and after reload

  Scenario: A fresh browser lists installed plugins alphabetically after installing lib before app
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the config and installation record bytes of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● lib (installed)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      ● lib (installed)  [project]
      1\u20132 of 2
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged
    Then the git host receives no request

  Scenario: Installing from a marketplace keeps the summary alphabetical after reopening
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ○ lint (available)  @extras  [user]
      1\u20132 of 2
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lib (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ extras [user]
      1 available -- {home}/marketplaces/extras
      tools [project]
      2 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lib
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ● lib (installed)  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      ● lib (installed)  [project]
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available • 2 installed -- {home}/marketplaces/tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      ● lib (installed)  [project]
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available • 2 installed -- {home}/marketplaces/tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | lib@tools |
      | app@tools |
    Then the browser and typed installations match before and after reload

  Scenario: Removing from a marketplace returns to that catalog
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @tools  [project]
      ○ lint (available)  @extras  [user]
      1\u20132 of 2
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ extras [user]
      1 available -- {home}/marketplaces/extras
      tools [project]
      2 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      ○ lib (available)  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall · app
      Scope: Project (this repository)
      Configuration: Base
      ❯ [ ] Keep data
      [x] Prune unused dependencies
      Uninstall
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Project / Base · app
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data.
      Will uninstall:
      app@tools
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      """
    Then the removal question highlights "Cancel"
    When the user presses "Right" in the plugin browser
    Then the removal question highlights "Uninstall"
    When the user starts tracing the confirmation
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ○ lib (available)  [project]
      ✓ Uninstalled app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available -- {home}/marketplaces/tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds no plugins
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the uninstall has removed the data directory of "app@tools" from the project scope
    Then the project scope stages these skills and prompts:
      | kind | name |
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 3 times during confirmation

  Scenario: A refused marketplace action keeps the scoped Back path
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ○ lib (available)  @tools  [project]
      ○ lint (available)  @extras  [user]
      1\u20133 of 3
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ extras [user]
      1 available -- {home}/marketplaces/extras
      tools [project]
      2 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ○ lib (available)  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user has run "/claude:plugin install app@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Already installed in project scope" and "Disable plugin" without reload
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      ⊘ Already installed in project scope: app.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ● app (installed)  [project]
      ○ lib (available)  [project]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      ❯ tools [project]
      2 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then both scopes' declarations and staged files are unchanged

  Scenario: Interrupting the browser returns control to Pi
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: Reloading Pi after browser exit leaves one usable browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user reloads the closed browser's terminal
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Right Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then both scopes' declarations and staged files are unchanged

  Scenario: Returning before inspection finishes cannot replace a newer selection
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    Given the terminal records when plugin inspections finish
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ○ lib (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user confirms while the catalog read is pending
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the first inspection finishes after the second and the user presses "End Enter"
    Then the browser reports "○ lib@tools [project]" and "Version: 1.0.0" without reload
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ lib@tools [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lib
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      Install
      ❯ Info
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ app (available)  @tools  [project]
      ❯ ○ lib (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then both scopes' declarations and staged files are unchanged

  Scenario: Cancelling on the first screen leaves both scopes unchanged
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0 |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

  Scenario: Returning from Info preserves the selected row
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0 |
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ lint@extras [project]
      Version: 2.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ app (available)  @tools  [user]
      ❯ ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged
