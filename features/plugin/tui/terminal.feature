Feature: Plugin TUI terminal

  The browser follows the terminal size and ignores input that cannot select a visible action.
  An isolated Pi terminal receives resize events, key releases and mouse input.

  Scenario: The active tab survives a shrink and restore on Pending
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user resizes pi's terminal to 59 columns and 20 rows
    Then the browser shows the resize message for 59 columns and 20 rows
    When the terminal sends enter and up to the hidden form
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear
      here.
      """
    When the user resizes pi's terminal to 80 columns and 24 rows
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The active tab survives a shrink and restore on Autoapply
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Enter Down Right" in the plugin browser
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
    When the user resizes pi's terminal to 59 columns and 20 rows
    Then the browser shows the resize message for 59 columns and 20 rows
    When the terminal sends enter and up to the hidden form
    When the user resizes pi's terminal to 60 columns and 20 rows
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
    When the user resizes pi's terminal to 80 columns and 24 rows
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
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The browser uses its requested width when reopened
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/extras --scope project" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● extras [project] (added)
      """
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin picker terminal is 240 columns by 24 rows
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin picker terminal is 240 columns by 24 rows
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario Outline: A small terminal cannot activate a hidden install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user resizes pi's terminal to <columns> columns and <rows> rows
    Then the browser shows the resize message for <columns> columns and <rows> rows
    When the terminal sends enter and up to the hidden form
    When the user resizes pi's terminal to 60 columns and 20 rows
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
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

    Examples:
      | columns | rows |
      | 59 | 20 |
      | 60 | 19 |
      | 59 | 19 |

  Scenario Outline: A small terminal returns to the editor on <key>
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user resizes pi's terminal to <columns> columns and <rows> rows
    Then the browser shows the resize message for <columns> columns and <rows> rows
    When the user presses "<key>" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

    Examples:
      | columns | rows | key |
      | 59 | 20 | Escape |
      | 60 | 19 | Ctrl+C |

  Scenario: A released key never confirms installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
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
    When the terminal sends an enter release and a secondary mouse button report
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
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

  Scenario: A small terminal keeps the search until it grows again
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name | version | description       |
      | app  | 1.0.0   | Runs before lint. |
      | lib  | 1.0.0   |                   |
      | lint | 1.0.0   |                   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    When the user presses "Left" in the search field
    Then the search field shows "lin|t"
    When the user resizes pi's terminal to 59 columns and 20 rows
    Then the browser shows the resize message for 59 columns and 20 rows
    When the user types "x" in the plugin browser, which changes nothing
    When the user presses "Enter" in the plugin browser, which changes nothing
    When the user clicks "closes" in the plugin browser, which changes nothing
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the search field shows "lin|t"
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F
      Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ○ lint  @tools  [project]
      ○ app  @tools  [project]
      Runs before lint.
      1\u20132 of 2
      """
    When the user presses "Enter Down" in the plugin browser
    Then the plugin browser marks the row "○ app  @tools  [project]"
    When the user resizes pi's terminal to 60 columns and 19 rows
    Then the browser shows the resize message for 60 columns and 19 rows
    When the user presses "Enter" in the plugin browser, which changes nothing
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the search field keeps "lint"
    Then the plugin browser marks the row "○ app  @tools  [project]"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

  Scenario: A terminal without inverse styling marks the active field
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the terminal has inverse styling disabled
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    Then the search field shows "lint"
    Then the plugin browser shows these rows:
      """
      ○ lint (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "lint"
    Then the plugin browser marks the row "○ lint (available)  @tools  [project]"
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser marks the row "Install"
    When the user presses "Home" in the plugin browser
    Then the plugin browser marks the row "Configuration: (x) Base  ( ) Local"
    When the user presses "Escape Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
