Feature: Plugin TUI text editing

  The search fields of the plugin browser have the editing keys of Pi's prompt, restore deleted text and take a paste without confirming anything.
  Local marketplaces supply the plugins in an isolated terminal.

  Scenario: Ctrl+A moves to the start before Actions can open
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lint@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    When the user types "int" in the plugin browser
    Then the search field shows "int|"
    When the user presses "Ctrl+A" in the search field
    Then the search field shows "|int"
    When the user types "l" in the plugin browser
    Then the search field shows "l|int"
    When the user presses "Down Ctrl+A" in the plugin browser
    Then the plugin browser marks the row "Update plugins"
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "lint"
    When the user clicks "Actions ^A" in the plugin browser
    Then the plugin browser marks the row "Update plugins"
    When the user presses "Escape Right" in the plugin browser
    When the user types "ools" in the plugin browser
    When the user presses "Ctrl+A" in the search field
    Then the search field shows "|ools"
    When the user types "t" in the plugin browser
    Then the search field shows "t|ools"
    When the user presses "Down Ctrl+A" in the plugin browser
    Then the plugin browser marks the row "Update marketplaces"
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "tools"
    When the user clicks "Actions ^A" in the plugin browser
    Then the plugin browser marks the row "Update marketplaces"
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "tools"
    When the user presses "Ctrl+N" in the plugin browser
    When the user types "東京" one key at a time in the plugin browser
    When the user presses "Ctrl+A" in the source field
    Then the source field shows "|東京"
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "tools"
    When the user presses "Escape Left Left Ctrl+F" in the plugin browser
    When the user types "ools" in the plugin browser
    When the user presses "Ctrl+A" in the search field
    When the user types "t" in the plugin browser
    Then the search field shows "t|ools"
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A cut is restored in another search field
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name | version | description       |
      | app  | 1.0.0   | Runs before lint. |
      | lint | 1.0.0   |                   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    When the user presses "Ctrl+U" in the search field
    Then the search field shows "|Search plugins…"
    Then the plugin browser shows these hints:
      """
      Type to search · ← → tabs · ↓ / Enter results
      Ctrl+Y paste deleted text · Esc results
      """
    When the user presses "Tab" in the plugin browser
    When the user presses "Ctrl+Y" in the plugin browser, which changes nothing
    Then the search field keeps "Search installed plugins…"
    When the user types "/" in the plugin browser
    When the user presses "Ctrl+Y" in the plugin browser
    Then the search field shows "lint|"
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      Runs before lint.
      1\u20131 of 1
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Word cuts join in reading order
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "one two three" in the plugin browser
    When the user presses "Ctrl+W" in the search field
    When the user presses "Ctrl+W" in the search field
    Then the search field shows "one |"
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "one two three|"
    When the user presses "Home" in the search field
    When the user presses "Alt+D" in the search field
    When the user presses "Alt+D" in the search field
    Then the search field shows "| three"
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "one two| three"
    When the user presses "Ctrl+W" in the search field
    When the user presses "Ctrl+S" in the search field
    When the user presses "Ctrl+W" in the search field
    Then the search field shows "| three"
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "one | three"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Alt+Y steps through older cuts
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    When the user presses "Ctrl+U" in the search field
    When the user types "app" in the plugin browser
    When the user presses "Ctrl+U" in the search field
    Then the search field shows "|Search plugins…"
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "app|"
    When the user presses "Alt+Y" in the search field
    Then the search field shows "lint|"
    Then the plugin browser shows these rows:
      """
      ○ lint (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Alt+Y" in the search field
    Then the search field shows "app|"
    When the user presses "Left" in the search field
    Then the search field shows "ap|p"
    When the user presses "Alt+Y" in the search field
    Then the search field shows "ap|p"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Home, End and word keys move the caret
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Enter" in the plugin browser
    When the user types "code review app" in the plugin browser
    When the user presses "Home" in the search field
    Then the search field shows "|code review app"
    When the user presses "Ctrl+Right" in the search field
    Then the search field shows "code| review app"
    When the user presses "End" in the search field
    Then the search field shows "code review app|"
    When the user presses "Ctrl+A" in the search field
    Then the search field shows "|code review app"
    When the user presses "Alt+F" in the search field
    Then the search field shows "code| review app"
    When the user presses "Ctrl+E" in the search field
    Then the search field shows "code review app|"
    When the user presses "Alt+B" in the search field
    Then the search field shows "code review |app"
    When the user presses "Ctrl+B" in the search field
    Then the search field shows "code review| app"
    When the user presses "Ctrl+F" in the search field
    Then the search field shows "code review |app"
    When the user presses "Delete" in the search field
    Then the search field shows "code review |pp"
    When the user presses "Escape Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Wide and combined characters stay whole in a search
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "東京e\u0301" one key at a time in the plugin browser
    Then the search field shows "東京e\u0301|"
    When the user presses "Left" in the search field
    Then the search field shows "東京|e\u0301"
    When the user presses "Backspace" in the search field
    Then the search field shows "東|e\u0301"
    When the user presses "Delete" in the search field
    Then the search field shows "東|"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A long search keeps its caret in view
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 60 columns wide
    When the user types "alpha bravo charlie delta echo foxtrot golf hotel india juliett kilo l" in the plugin browser
    Then the search field shows "… delta echo foxtrot golf hotel india juliett kilo l|"
    When the user presses "Home" in the search field
    Then the search field shows "|alpha bravo charlie delta echo foxtrot golf hotel in…"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A pasted search never submits
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "li" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "li"
    When the user pastes "\u000d\u000a" in the plugin browser, which changes nothing
    Then the search field keeps "li"
    When the user pastes "app\u000d\u000a" in the plugin browser
    Then the search field shows "app|"
    Then the plugin browser shows these rows:
      """
      ○ app (available)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Left" in the search field
    When the user pastes "li\u000d\u000a" in the plugin browser
    Then the search field shows "apli|p"
    When the user pastes "\u000d\u000a" in the plugin browser, which changes nothing
    Then the search field shows "apli|p"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A paste with a control character is ignored
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user pastes "li\u0007nt" in the plugin browser, which changes nothing
    Then the search field keeps "Search plugins…"
    Then the plugin browser marks the row "○ app (available)  @tools  [project]"
    When the user types "app" in the plugin browser
    When the user presses "Left" in the search field
    When the user pastes "li\u0007nt" in the plugin browser, which changes nothing
    Then the search field shows "ap|p"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A reopened browser has no earlier cuts
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "lint" in the plugin browser
    When the user presses "Ctrl+U" in the search field
    Then the plugin browser shows these hints:
      """
      Type to search · ← → tabs · ↓ / Enter results
      Ctrl+Y paste deleted text · Esc results
      """
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "app" in the plugin browser
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "app|"
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret · ↓ / Enter results
      Esc clear
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
