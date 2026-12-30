Feature: Plugin TUI pointer

  Lists, controls, prompts and long texts of the plugin browser take the mouse and the page keys.
  A click that the user takes back never runs. The terminal sends real mouse reports to an isolated Pi.

  Scenario: Pointer reaches each tab and cancels a stale press on the wide strip
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 100 columns and 32 rows
    When the user clicks "Pending" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear here.
      """
    When the user clicks "Settings" in the plugin browser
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
    When the user presses the pointer on "Help"
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user releases the pointer on "Help"
    Then the plugin browser marks the row "Autoapply"
    When the user presses the pointer on "Reload now"
    When the user resizes pi's terminal to 100 columns and 32 rows
    When the user releases the pointer on "Reload now"
    Then the plugin browser marks the row "Autoapply"
    When the user clicks "Installed" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user clicks "Messages" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    When the user clicks "Marketplaces" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user clicks "Browse" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses the pointer on "Pending"
    When the user releases the pointer on "Messages"
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user presses the pointer on "Pending"
    When the user resizes pi's terminal to 100 columns and 32 rows
    When the user releases the pointer on "Pending"
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Pointer reaches each tab and cancels a stale press on the compact strip
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user clicks "›" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user clicks "›" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user clicks "›" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No pending changes. Configuration edits appear
      here.
      """
    When the user clicks "›" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    When the user clicks "›" in the plugin browser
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
    When the user clicks "›" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in
      Marketplaces.
      """
    When the user clicks "‹" in the plugin browser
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
    When the user presses the pointer on "›"
    When the user releases the pointer on "‹ Settings 6/6 ›"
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

  Scenario: Page keys reach the first and the last plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers 40 numbered plugins
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 80 columns and 24 rows
    Then the list shows the range "1\u201314 of 40"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · Enter details · type to search
      PgUp/PgDn page · ← → tabs · Esc close · ? help
      """
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "15\u201328 of 40"
    Then the plugin browser marks the row "○ lib-15 (available)  @tools  [project]"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "27\u201340 of 40"
    Then the plugin browser marks the row "○ lib-29 (available)  @tools  [project]"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "27\u201340 of 40"
    Then the plugin browser marks the row "○ lib-40 (available)  @tools  [project]"
    When the user presses "PgDn" in the plugin browser, which changes nothing
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "13\u201326 of 40"
    Then the plugin browser marks the row "○ lib-26 (available)  @tools  [project]"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "1\u201314 of 40"
    Then the plugin browser marks the row "○ lib-12 (available)  @tools  [project]"
    When the user presses "PgUp" in the plugin browser
    Then the plugin browser marks the row "○ lib-01 (available)  @tools  [project]"
    When the user presses "End" in the plugin browser
    Then the list shows the range "27\u201340 of 40"
    Then the plugin browser marks the row "○ lib-40 (available)  @tools  [project]"
    When the user presses "Home" in the plugin browser
    Then the list shows the range "1\u201314 of 40"
    Then the plugin browser marks the row "○ lib-01 (available)  @tools  [project]"
    When the user types "lib-1" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the list shows the range "1\u201310 of 10"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · Enter details · type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "PgDn" in the plugin browser
    Then the plugin browser marks the row "○ lib-19 (available)  @tools  [project]"
    When the user presses "Escape Right Right Enter Enter" in the plugin browser
    Then the list shows the range "1\u201313 of 40"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "14\u201326 of 40"
    Then the plugin browser marks the row "○ lib-14 (available)  [project]"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "27\u201339 of 40"
    Then the plugin browser marks the row "○ lib-27 (available)  [project]"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "14\u201326 of 40"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "1\u201313 of 40"
    When the user presses "End" in the plugin browser
    Then the plugin browser marks the row "○ lib-40 (available)  [project]"
    When the user presses "PgUp" in the plugin browser
    Then the plugin browser marks the row "○ lib-27 (available)  [project]"
    When the user presses "Home" in the plugin browser
    Then the plugin browser marks the row "○ lib-01 (available)  [project]"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Page keys leave out no plugin where only some have a description
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers 60 numbered plugins, and 21 to 40 have a description
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 80 columns and 24 rows
    Then the list shows the range "1\u201314 of 60"
    When the user clicks "lib-14" in the plugin browser
    Then the plugin browser marks the row "○ lib-14 (available)  @tools  [project]"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "15\u201324 of 60"
    Then the plugin browser marks the row "○ lib-24 (available)  @tools  [project]"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "25\u201331 of 60"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "32\u201338 of 60"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "39\u201350 of 60"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "47\u201360 of 60"
    When the user presses "PgDn" in the plugin browser
    Then the plugin browser marks the row "○ lib-60 (available)  @tools  [project]"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "37\u201346 of 60"
    Then the plugin browser marks the row "○ lib-46 (available)  @tools  [project]"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "30\u201336 of 60"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "23\u201329 of 60"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "11\u201322 of 60"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "1\u201314 of 60"
    When the user presses "Right Right Enter Enter" in the plugin browser
    Then the list shows the range "1\u201313 of 60"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "14\u201323 of 60"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "24\u201329 of 60"
    When the user presses "Home" in the plugin browser
    Then the list shows the range "1\u201313 of 60"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A click focuses a plugin and a second click opens it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    Then the search field shows "li|"
    When the user clicks "lint" with the middle button, which changes nothing
    When the user clicks "lint" with the right button, which changes nothing
    When the user moves the pointer over "lint", which changes nothing
    When the user clicks "lint" in the plugin browser
    Then the search field keeps "li"
    Then the plugin browser shows these rows:
      """
      ○ lib (available)  @tools  [project]
      ❯ ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user clicks "lint" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "○ lint (available)  @tools  [project]"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A canceled press never uninstalls
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses the pointer on "Uninstall"
    When the user drags the pointer to "Cancel"
    When the user releases the pointer on "Uninstall"
    Then the removal question highlights "Cancel"
    Then both scopes' declarations and staged files are unchanged
    When the user presses the pointer on "Uninstall"
    When the user turns the wheel down over the plugin browser, which changes nothing
    When the user releases the pointer on "Uninstall"
    Then the removal question highlights "Cancel"
    Then both scopes' declarations and staged files are unchanged
    When the user presses the pointer on "Uninstall"
    When the user presses "Right" in the plugin browser
    When the user releases the pointer on "Uninstall"
    Then the removal question highlights "Uninstall"
    Then both scopes' declarations and staged files are unchanged
    When the user presses the pointer on "Uninstall"
    When the user resizes pi's terminal to 90 columns and 30 rows
    When the user releases the pointer on "Uninstall"
    Then the removal question highlights "Uninstall"
    Then both scopes' declarations and staged files are unchanged
    When the user presses the pointer on "Uninstall"
    When the user releases the pointer on "Cancel"
    Then the removal question highlights "Uninstall"
    When the user resizes pi's terminal to 59 columns and 20 rows
    When the user clicks "Plugin browser" in the plugin browser, which changes nothing
    When the user resizes pi's terminal to 90 columns and 30 rows
    When the user clicks "Uninstall" with the right button, which changes nothing
    Then both scopes' declarations and staged files are unchanged
    When the user clicks "Uninstall" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      ✓ Uninstalled app.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A checkbox and its row are separate targets
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user clicks "Scope" in the plugin browser, which changes nothing
    When the user clicks "( ) User" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  ( ) Project  (x) User   Filters ^F   Bootstrap ^B
      """
    Then the plugin browser marks the row "○ app (available)  @tools  [user]"
    When the user presses the pointer on "( ) Project"
    When the user releases the pointer on "( ) All"
    Then the plugin browser marks the row "○ app (available)  @tools  [user]"
    When the user clicks "Filters ^F" in the plugin browser
    Then the plugin browser marks the row "[ ] Installed"
    When the user clicks "Unavailable" in the plugin browser
    Then the plugin browser marks the row "[ ] Unavailable"
    When the user clicks "Unavailable" in the plugin browser
    Then the plugin browser marks the row "[x] Unavailable"
    When the user clicks "[x] Available" in the plugin browser
    Then the plugin browser marks the row "[ ] Available"
    When the user presses the pointer on "[x] Partial"
    When the user releases the pointer on "Partial"
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      [ ] Installed
      ❯ [ ] Available
      [x] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [x] extras [project]
      [x] tools [user]
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A click on the search field starts typing at the end
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "lint"
    When the user clicks "⌕ lint" in the plugin browser
    Then the search field shows "lint|"
    When the user types " app" in the plugin browser
    When the user presses "Ctrl+W" in the search field
    Then the search field shows "lint |"
    When the user clicks "⌕ lint" in the plugin browser, which changes nothing
    When the user presses "Ctrl+W" in the search field
    Then the search field shows "|Search plugins…"
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "lint app|"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Titles, menus, choices and buttons take clicks
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user clicks "Installed" in the plugin browser
    Then the plugin browser marks the row "● app (installed)  @tools  [project]"
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user clicks "‹" in the plugin browser
    Then the plugin browser marks the row "○ lint  @tools  [project]"
    When the user clicks "›" in the plugin browser
    Then the plugin browser marks the row "● app  @tools  [project]"
    When the user clicks "‹" in the plugin browser
    When the user clicks "Filters ^F" in the plugin browser
    Then the plugin browser marks the row "[ ] Installed"
    When the user clicks "‹ Filters" in the plugin browser
    Then the plugin browser marks the row "○ lint  @tools  [project]"
    When the user resizes pi's terminal to 100 columns and 32 rows
    When the user clicks "lint" in the plugin browser
    Then the plugin browser marks the row "Install"
    When the user clicks "Info" in the plugin browser
    Then the plugin browser marks the row "Info"
    When the user clicks "Info" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ lint@tools [project]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    When the user clicks "‹ Info" in the plugin browser
    Then the plugin browser marks the row "Info"
    When the user presses "Up Enter" in the plugin browser
    When the user clicks "( ) Local" in the plugin browser
    Then the plugin browser marks the row "Configuration: ( ) Base  (x) Local"
    When the user clicks "‹ Install · lint" in the plugin browser
    When the user presses "Escape" in the plugin browser
    When the user presses "Right Enter End Up Enter End Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user clicks "Cancel" in the plugin browser
    Then the plugin browser marks the row "Uninstall"
    When the user clicks "Browse" in the plugin browser
    Then the plugin browser marks the row "○ lint (available)  @tools  [project]"
    When the user presses "Ctrl+F" in the plugin browser
    When the user types "tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    When the user clicks "Browse" in the plugin browser
    Then the plugin browser marks the row "○ lint (available)  @tools  [project]"
    When the user presses "Ctrl+F" in the plugin browser
    Then the search field keeps "tools"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A click works while an install notice of two rows shows
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers "app" with a description of 4 numbered words
    Given the published plugin "app" of the marketplace "tools" has the agent "helper" described as "Helps with the task." with this body:
      """
      Help with the task.
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "❯ Install" and "Agents · supported" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "❯ Info" with reload
    When the user clicks "Uninstall" in the plugin browser while a notice shows
    Then the plugin browser marks the row "Uninstall"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The scrollbar and the wheel move a long catalog
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers 40 numbered plugins
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 80 columns and 24 rows
    Then the list shows the range "1\u201314 of 40"
    When the user turns the wheel up over the plugin browser, which changes nothing
    When the user presses the scrollbar ↓
    Then the list shows the range "2\u201315 of 40"
    Then the plugin browser marks the row "○ lib-02 (available)  @tools  [project]"
    When the user turns the wheel down over the plugin browser
    Then the list shows the range "3\u201316 of 40"
    Then the plugin browser marks the row "○ lib-03 (available)  @tools  [project]"
    When the user turns the wheel up over the plugin browser
    Then the list shows the range "2\u201315 of 40"
    Then the plugin browser marks the row "○ lib-03 (available)  @tools  [project]"
    When the user presses the scrollbar ↑
    Then the list shows the range "1\u201314 of 40"
    When the user drags the scrollbar thumb to the end
    Then the list shows the range "27\u201340 of 40"
    Then the plugin browser marks the row "○ lib-27 (available)  @tools  [project]"
    When the user turns the wheel down over the plugin browser, which changes nothing
    When the user drags the scrollbar thumb to the start
    Then the list shows the range "1\u201314 of 40"
    Then the plugin browser marks the row "○ lib-14 (available)  @tools  [project]"
    When the user presses the scrollbar middle
    Then the list shows the range "21\u201334 of 40"
    Then the plugin browser marks the row "○ lib-21 (available)  @tools  [project]"
    When the user presses "Right Right Enter Enter" in the plugin browser
    Then the list shows the range "1\u201313 of 40"
    When the user turns the wheel up over the plugin browser, which changes nothing
    When the user presses the scrollbar ↓
    Then the list shows the range "2\u201314 of 40"
    Then the plugin browser marks the row "○ lib-02 (available)  [project]"
    When the user turns the wheel down over the plugin browser
    Then the list shows the range "3\u201315 of 40"
    Then the plugin browser marks the row "○ lib-03 (available)  [project]"
    When the user turns the wheel up over the plugin browser
    Then the list shows the range "2\u201314 of 40"
    Then the plugin browser marks the row "○ lib-03 (available)  [project]"
    When the user presses the scrollbar ↑
    Then the list shows the range "1\u201313 of 40"
    When the user drags the scrollbar thumb to the end
    Then the list shows the range "28\u201340 of 40"
    Then the plugin browser marks the row "○ lib-28 (available)  [project]"
    When the user turns the wheel down over the plugin browser, which changes nothing
    When the user drags the scrollbar thumb to the start
    Then the list shows the range "1\u201313 of 40"
    Then the plugin browser marks the row "○ lib-13 (available)  [project]"
    When the user presses the scrollbar middle
    Then the list shows the range "18\u201330 of 40"
    Then the plugin browser marks the row "○ lib-18 (available)  [project]"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Long Info scrolls by wheel, scrollbar and keys
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers "app" with a description of 100 numbered words
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Enter End Enter" in the plugin browser
    Then the list shows the range "1\u201312 of 24"
    When the user turns the wheel up over the plugin browser, which changes nothing
    When the user turns the wheel down over the plugin browser
    Then the list shows the range "2\u201313 of 24"
    When the user presses the scrollbar ↓
    Then the list shows the range "3\u201314 of 24"
    When the user drags the scrollbar thumb to the end
    Then the list shows the range "13\u201324 of 24"
    When the user presses "PgUp" in the plugin browser
    Then the list shows the range "1\u201312 of 24"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "13\u201324 of 24"
    When the user presses "Escape Up Enter" in the plugin browser
    Then the list shows the range "Info 1\u20135 of 20"
    When the user turns the wheel down over the plugin browser
    Then the list shows the range "Info 2\u20136 of 20"
    Then the plugin browser marks the row "Install"
    When the user presses "PgDn" in the plugin browser
    Then the list shows the range "Info 7\u201311 of 20"
    Then the plugin browser marks the row "Install"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
