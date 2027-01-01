Feature: Plugin TUI search

  A search in the plugin browser narrows a list to the best matches, and Escape brings the rest back.
  Local marketplaces supply the plugins in an isolated terminal.

  Scenario: A quoted search lists the same plugins in the same order as the search command
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lint | 1.0.0   |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "lint", "source": "./plugins/lint", "version": "1.0.0", "displayName": "Code Review" },
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "Runs a code review on every file." },
          { "name": "lib", "source": "./plugins/lib", "version": "1.0.0", "description": "Reviews code by hand." }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      Runs a code review on every file.
      ○ lib (available)  @tools  [project]
      Reviews code by hand.
      ○ Code Review (available)  @tools  [project]
      1\u20133 of 3
      """
    When the user types '"code review"' in the plugin browser
    Then the search field shows '"code review"|'
    Then the plugin browser shows these rows:
      """
      ○ Code Review (available)  @tools  [project]
      ○ app (available)  @tools  [project]
      Runs a code review on every file.
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the search field keeps '"code review"'
    Then the plugin browser marks the row "○ Code Review (available)  @tools  [project]"
    When the user types "code review" in the plugin browser
    Then the search field shows "code review|"
    Then the plugin browser shows these rows:
      """
      ○ Code Review (available)  @tools  [project]
      ○ app (available)  @tools  [project]
      Runs a code review on every file.
      ○ lib (available)  @tools  [project]
      Reviews code by hand.
      1\u20133 of 3
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    When the user runs '/claude:plugin search "code review"'
    Then the result lists these plugins:
      | marketplace | id         | name | status    | reasons | scope   | version | description                       | display name |
      | tools       | lint@tools | lint | available |         | project | 1.0.0   |                                   | Code Review  |
      | tools       | app@tools  | app  | available |         | project | 1.0.0   | Runs a code review on every file. |              |

  Scenario: Each tab keeps its own search
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | app       | 1.0.0   |
      | formatter | 1.0.0   |
      | lib       | 1.0.0   |
      | lint      | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "li"
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Tab" in the plugin browser
    Then the search field keeps "Search installed plugins…"
    When the user types "app" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Shift+Tab" in the plugin browser
    Then the search field keeps "li"
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Tab" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A marketplace search matches the name and the source it shows
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" has the stored url source "https://alice:demo@example.test/m?token=DEMO42" in the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right" in the plugin browser
    Then the search field keeps "Search marketplaces…"
    When the user types "example" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "example"
    Then the plugin browser shows these rows:
      """
      ❯ tools [project]
      1 available -- https://***@example.test/m?token=***
      1\u20131 of 1
      """
    Then the terminal has exposed no source credentials
    When the user types "extr" in the plugin browser
    Then the plugin browser shows these rows:
      """
      extras [user]
      1 available -- {home}/marketplaces/extras
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    When the user types "demo" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces match \u201cdemo\u201d. Esc clears the search.
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A marketplace catalog starts each visit without a search
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    When the user presses "Enter Right Right Enter Enter" in the plugin browser
    Then the search field keeps "Search plugins…"
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ○ lint (available)  [project]
      1\u20132 of 2
      """
    When the user presses "Tab" in the plugin browser, which changes nothing
    When the user presses "Shift+Tab" in the plugin browser, which changes nothing
    When the user types "app" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      1\u20131 of 1
      """
    When the user presses "Escape Escape Enter" in the plugin browser
    Then the search field keeps "Search plugins…"
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ○ lint (available)  [project]
      1\u20132 of 2
      """
    When the user presses "Escape Escape Left Left" in the plugin browser
    Then the search field keeps "lint"
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An empty tab has no search field
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser has no search field
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user types "app" in the plugin browser, which changes nothing
    Then the plugin browser has no search field
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A slash starts an empty search and Up returns to the current one
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "app" in the plugin browser
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret · ↓ / Enter results
      Esc clear
      """
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · Enter details · type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "Up" in the plugin browser
    Then the search field shows "app|"
    When the user presses "Up" in the search field
    Then the search field shows "app|"
    Then the plugin browser shows these rows:
      """
      ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Down" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    When the user types "/" in the plugin browser
    Then the search field shows "|Search plugins…"
    Then the plugin browser shows these rows:
      """
      ○ app (available)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    Then the plugin browser shows these hints:
      """
      Type to search · ← → tabs · ↓ / Enter results
      Esc results
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Typing and Enter in one write open the best match
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name | version | description       |
      | app  | 1.0.0   | Runs before lint. |
      | lib  | 1.0.0   |                   |
      | lint | 1.0.0   |                   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint\u000d\u000d" in the plugin browser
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
    Then the search field keeps "lint"
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @tools  [project]
      ○ app (available)  @tools  [project]
      Runs before lint.
      1\u20132 of 2
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A search without a match names what is empty
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "zzz" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins match \u201czzz\u201d. Esc clears the search.
      """
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret
      Esc clear
      """
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "zzz"
    Then the plugin browser shows these rows:
      """
      No plugins match \u201czzz\u201d. Esc clears the search.
      """
    Then the plugin browser shows these hints:
      """
      type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "Enter" in the plugin browser, which changes nothing
    When the user presses "Space" in the plugin browser, which changes nothing
    When the user presses "Right" in the plugin browser
    When the user types "zzz" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No installed plugins match \u201czzz\u201d. Esc clears the search.
      """
    When the user presses "Enter" in the plugin browser
    When the user presses "Space" in the plugin browser, which changes nothing
    When the user presses "Right" in the plugin browser
    When the user types "zzz" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces match \u201czzz\u201d. Esc clears the search.
      """
    When the user presses "Escape Escape Enter Enter" in the plugin browser
    When the user types "zzz" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      No plugins match \u201czzz\u201d. Esc clears the search.
      """
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "zzz"
    When the user presses "Enter" in the plugin browser, which changes nothing
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A long search without a match keeps the hints on the screen
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Right Right Enter Enter" in the plugin browser
    When the user pastes "word-001 word-002 word-003 word-004 word-005 word-006 word-007 word-008 word-009 word-010 word-011 word-012 word-013 word-014 word-015 word-016 word-017 word-018 word-019 word-020 word-021 word-022 word-023 word-024 word-025 word-026 word-027 word-028 word-029 word-030 word-031 word-032 word-033 word-034 word-035 word-036 word-037 word-038 word-039 word-040 word-041 word-042 word-043 word-044 word-045 word-046 word-047 word-048 word-049 word-050 word-051 word-052 word-053 word-054 word-055 word-056 word-057 word-058 word-059 word-060 word-061 word-062 word-063 word-064 word-065 word-066 word-067 word-068 word-069 word-070 word-071 word-072 word-073 word-074 word-075 word-076 word-077 word-078 word-079 word-080" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      No plugins match \u201cword-001 word-002 word-003
      word-004 word-005 word-006 word-007 word-008
      word-009 word-010 word-011 word-012 word-013
      word-014 word-015 word-016 word-017 word-018
      word-019 word-020 word-021 word-022 word-023
      word-024 word-025 word-026 word-027 word-028
      word-029 word-030 word-031 word-032 word-033
      word-034 word-035 word-036 word-037 word-038
      word-039 word-040 word-041 word-042 word-043
      word-044 word-045 word-046 word-047 word-048
      word-049 word-050 word-051 word-052 word-053
      """
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret
      Esc clear
      """
    When the user presses "Escape Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Uninstalling the last plugin clears the search of the installed list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    When the user types "app" in the plugin browser
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "End Up Enter" in the plugin browser
    When the user presses "End Enter Right Enter" in the plugin browser
    Then the plugin browser has no search field
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      ✓ Uninstalled app.
      Changes applied. Reload now ^R
      """
    When the user presses "Left Down Enter Enter Enter" in the plugin browser
    When the user presses "Escape Right" in the plugin browser
    Then the search field keeps "Search installed plugins…"
    Then the plugin browser shows these rows:
      """
      ❯ ● lint (installed)  @tools  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | lint@tools | 1.0.0   | true    |

  Scenario: An empty search field passes the tab keys to the tabs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "/" in the plugin browser
    When the user presses "Right" in the plugin browser
    Then the search field keeps "Search installed plugins…"
    Then the plugin browser marks the row "● app (installed)  @tools  [project]"
    When the user types "/" in the plugin browser
    When the user presses "Left" in the plugin browser
    Then the search field keeps "Search plugins…"
    Then the plugin browser marks the row "○ lib (available)  @tools  [project]"
    When the user types "/" in the plugin browser
    When the user presses "Tab" in the plugin browser
    Then the search field keeps "Search installed plugins…"
    When the user types "/" in the plugin browser
    When the user presses "Shift+Tab" in the plugin browser
    Then the search field keeps "Search plugins…"
    When the user types "li" in the plugin browser
    When the user presses "Left" in the search field
    Then the search field shows "l|i"
    When the user presses "Tab" in the search field
    Then the search field shows "l|i"
    When the user presses "Right" in the search field
    Then the search field shows "li|"
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret · ↓ / Enter results
      Esc clear
      """
    When the user presses "Escape" in the plugin browser
    Then the search field shows "|Search plugins…"
    When the user presses "Left Tab" in the plugin browser
    Then the search field keeps "Search plugins…"
    Then the plugin browser marks the row "○ lib (available)  @tools  [project]"
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser has no search field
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
    Then the search field keeps "Search marketplaces…"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: Escape clears the search before it closes the browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | app       | 1.0.0   |
      | formatter | 1.0.0   |
      | lib       | 1.0.0   |
      | lint      | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the search field shows "|Search plugins…"
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "Search plugins…"
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    When the user presses "Enter Down" in the plugin browser
    Then the plugin browser marks the row "○ lint (available)  @tools  [project]"
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "Search plugins…"
    Then the plugin browser shows these rows:
      """
      ○ app (available)  @tools  [project]
      ○ formatter (available)  @tools  [project]
      ○ lib (available)  @tools  [project]
      ❯ ○ lint (available)  @tools  [project]
      1\u20134 of 4
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A resize keeps the search text and the caret
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    When the user presses "Left" in the search field
    Then the search field shows "lin|t"
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the search field shows "lin|t"
    Then the plugin browser shows these rows:
      """
      ○ lint  @tools  [project]
      1\u20131 of 1
      """
    When the user resizes pi's terminal to 120 columns and 40 rows
    Then the search field shows "lin|t"
    Then the plugin browser shows these rows:
      """
      ○ lint (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A question mark on a list starts no search
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "a? i1" one key at a time in the plugin browser
    Then the search field shows "a? i1|"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    When the user types "?" in the plugin browser
    Then the plugin browser marks the row "bootstrap"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    Then the search field keeps "Search plugins…"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A long catalog shows a scrollbar and reaches its last plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers 40 numbered plugins
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "End" in the plugin browser
    Then the plugin browser marks the row "○ lib-40 (available)  @tools  [project]"
    When the user types "lib-40" in the plugin browser
    Then the plugin browser has no scrollbar
    Then the plugin browser shows these rows:
      """
      ○ lib-40 (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape Escape Right Right Enter Enter" in the plugin browser
    Then the plugin browser marks the row "○ lib-01 (available)  [project]"
    Then the scrollbar shows "↑┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃││││││││↓"
    When the user presses "End" in the plugin browser
    Then the plugin browser marks the row "○ lib-40 (available)  [project]"
    Then the scrollbar shows "↑││││││││┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃┃↓"
    When the user types "lib-40" in the plugin browser
    Then the plugin browser has no scrollbar
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ○ lib-40 (available)  [project]
      1\u20131 of 1
      """
    When the user presses "Escape Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
