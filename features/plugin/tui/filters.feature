Feature: Plugin TUI filters

  The Scope control narrows each tab of the plugin browser, and Filters chooses what Browse shows.
  Local marketplaces supply the plugins in an isolated terminal.

  Scenario: Each tab keeps its own scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @extras  [user]
      ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Ctrl+S" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  (x) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Actions ^A
      """
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Actions ^A   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ extras [user]
      1 available -- {home}/marketplaces/extras
      tools [project]
      2 available • 1 installed -- {home}/marketplaces/tools
      1\u20132 of 2
      """
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  (x) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    When the user presses "Ctrl+S" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  ( ) Project  (x) User   Filters ^F   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @extras  [user]
      1\u20131 of 1
      """
    When the user presses "Ctrl+S" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @extras  [user]
      ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A scope change keeps the cursor on its plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | formatter | 1.0.0   |
      | lint      | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "End Ctrl+S" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ formatter (available)  @tools  [project]
      ❯ ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Ctrl+S" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ app (available)  @extras  [user]
      ❯ ○ lib (available)  @extras  [user]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: An empty scope names the other scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+S Ctrl+S" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces in User scope. Ctrl+S shows the other scope.
      """
    Then the plugin browser shows these hints:
      """
      Ctrl+F filters
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right Right Ctrl+S Ctrl+S" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  ( ) Project  (x) User   Add marketplace ^N   Actions ^A   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces in User scope. Ctrl+S shows the other scope.
      """
    Then the plugin browser shows these hints:
      """
      type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Ctrl+S Ctrl+S" in the plugin browser
    When the user types "zzz" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  (x) Project  ( ) User   Add marketplace ^N   Actions ^A   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces match \u201czzz\u201d in Project scope. Esc clears the search.
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Filters opens from the list and from the search field
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "End Ctrl+F" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      ❯ [ ] Installed
      [x] Available
      [ ] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [x] tools [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space toggle · type to search marketplaces
      Esc back · ? help
      """
    When the user presses "Up" in the plugin browser
    Then the search field shows "|Search marketplaces…"
    Then the plugin browser shows these hints:
      """
      Type to search · ↓ / Enter filters
      Esc results
      """
    When the user presses "Down" in the plugin browser
    Then the plugin browser marks the row "[ ] Installed"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "○ lint (available)  @tools  [project]"
    When the user types "li" in the plugin browser
    When the user presses "Ctrl+F" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      ❯ [ ] Installed
      [x] Available
      [ ] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [x] tools [project]
      """
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "li"
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Status filters choose which plugins Browse shows
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | app       | 1.0.0   |
      | formatter | 1.0.0   |
      | lib-02    | 1.0.0   |
      | lint      | 1.0.0   |
    Given the published plugin "formatter" of the marketplace "tools" has an output style
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0" },
          { "name": "formatter", "source": "./plugins/formatter", "version": "1.0.0" },
          { "name": "lib", "source": { "source": "github", "repo": "example/lib" } },
          { "name": "lib-02", "source": "./plugins/lib-02", "version": "1.0.0" },
          { "name": "lint", "source": "./plugins/lint", "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" no longer holds the files of the plugin "lib-02"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ⊖ formatter (partially-available)  @tools  [project]
      ◌ lib (remote)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20133 of 3
      """
    When the user presses "Ctrl+F Space" in the plugin browser
    Then the plugin browser marks the row "[x] Installed"
    When the user presses "Down Down Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      [x] Installed
      [x] Available
      ❯ [x] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [x] tools [project]
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters (2) ^F   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      ❯ ⊖ formatter (partially-available)  @tools  [project]
      ◌ lib (remote)  @tools  [project]
      ⊘ lib-02 (unavailable)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20135 of 5
      """
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User
      Filters (2) ^F   Bootstrap ^B
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: A marketplace in both scopes has one checkbox
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ○ app (available)  @tools  [user]
      ○ lib (available)  @extras  [project]
      ○ lint (available)  @tools  [project]
      ○ lint (available)  @tools  [user]
      1\u20135 of 5
      """
    When the user presses "Down Down Ctrl+F" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      ❯ [ ] Installed
      [x] Available
      [ ] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [x] extras [project]
      [x] tools [project, user]
      """
    When the user presses "End Space" in the plugin browser
    Then the plugin browser marks the row "[ ] tools [project, user]"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters (1) ^F   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @extras  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Bulk choices act on every marketplace during a search
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+F" in the plugin browser
    When the user types "tools" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      [ ] Installed
      [x] Available
      [ ] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [x] tools [project]
      """
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret · ↓ / Enter results
      Esc clear
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "[x] tools [project]"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space toggle · type to search marketplaces
      Esc clear search · ? help
      """
    When the user presses "Up" in the plugin browser
    Then the plugin browser marks the row "Clear marketplace selection"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter select · type to search marketplaces
      Esc clear search · ? help
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "Select all marketplaces"
    When the user presses "Down" in the plugin browser
    Then the plugin browser marks the row "[ ] tools [project]"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      [ ] Installed
      [x] Available
      [ ] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      Select all marketplaces
      Clear marketplace selection
      [ ] extras [project]
      ❯ [ ] tools [project]
      """
    When the user presses "Up Up" in the plugin browser
    Then the plugin browser marks the row "Select all marketplaces"
    When the user types "zzz" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Filters
      Status
      [ ] Installed
      [x] Available
      [ ] Unavailable
      [x] Partial
      [x] Remote
      Marketplaces
      No marketplaces match \u201czzz\u201d. Esc clears the search.
      """
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret · ↓ / Enter filters
      Esc clear
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "[ ] Installed"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins match the filters. Ctrl+F changes them.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Clearing a zero-match filter restores the choices and the row
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "○ lib (available)  @tools  [project]"
    When the user presses "Ctrl+F End Up Enter Escape" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters (1) ^F   Bootstrap ^B
      """
    Then the search field keeps "li"
    Then the plugin browser shows these rows:
      """
      No plugins match the filters. Ctrl+F changes them.
      """
    Then the plugin browser shows these hints:
      """
      Ctrl+F filters
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "Ctrl+F End Up" in the plugin browser
    Then the plugin browser marks the row "Select all marketplaces"
    When the user presses "Enter Escape" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    Then the search field keeps "li"
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @tools  [project]
      ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Down Ctrl+F End Up Enter Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins match the filters. Ctrl+F changes them.
      """
    When the user presses "Ctrl+F End Up Enter Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ lib (available)  @tools  [project]
      ❯ ○ lint (available)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A catalog with nothing to install points to Filters
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      """
    Then the plugin browser shows these hints:
      """
      Ctrl+F filters
      ← → tabs · Esc close · ? help
      """
    When the user presses "Ctrl+F Space Escape" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters (1) ^F   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Interrupt closes the browser from a search and from Filters
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    Then the search field shows "li|"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+F" in the plugin browser
    Then the plugin browser marks the row "[ ] Installed"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A reopened browser starts with its first view
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    When the user presses "Ctrl+S Enter Ctrl+F End Up Up Enter Escape" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  (x) Project  ( ) User   Filters (1) ^F   Bootstrap ^B
      """
    Then the search field keeps "li"
    Then the plugin browser shows these rows:
      """
      No plugins match the filters in Project scope. Ctrl+F changes them.
      """
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    Then the search field keeps "Search plugins…"
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ○ lib (available)  @extras  [user]
      ○ lint (available)  @tools  [project]
      1\u20133 of 3
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
