Feature: Plugin TUI operations

  The browser stays usable while one command runs, says above its hints what runs, and starts no second command.
  The scenarios hold a real installation while it owns the lock of the project scope, or the read that a toggle needs
  first. A result shows where the user is and never takes them to another page.

  Scenario: Users can move, search and read Info while an installation runs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    Then the browser says "Installing app…" above its hints
    When the user presses "Escape" while the browser works and sees "‹ app"
    When the user presses "Escape" while the browser works and sees "❯ ○ app (available)  @tools  [project]"
    When the user types "/" while the browser works and sees "❯ ⌕ Search plugins…"
    When the user types "li" while the browser works and sees "❯ ⌕ li"
    When the user presses "Enter" while the browser works and sees "❯ ○ lib (available)  @tools  [project]"
    Then the browser says "Installing app…" above its hints
    When the user presses "Enter" while the browser works and sees "‹ lib"
    When the user presses "Down" while the browser works and sees "❯ Info"
    When the user presses "Enter" while the browser works and sees "‹ Info"
    Then the browser says "Installing app…" above its hints
    When the user presses "Escape" while the browser works and sees "‹ lib"
    When the user presses "Escape" while the browser works and sees "❯ ○ lib (available)  @tools  [project]"
    When the user presses "Right" while the browser works and sees "No plugins installed. Install one from Browse."
    Then the browser says "Installing app…" above its hints
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ✓ Installed app.
      1\u20131 of 1   Changes applied. Reload now ^R
      """

  Scenario: A result never takes the page of a user who went elsewhere
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | cli  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user presses "Escape" while the browser works and sees "‹ app"
    When the user presses "Escape" while the browser works and sees "❯ ○ app (available)  @tools  [project]"
    When the user types "li" while the browser works and sees "❯ ⌕ li"
    When the user presses "Left" while the browser works and sees "❯ ⌕ li"
    Then the browser says "Installing app…" above its hints
    Then the search field shows "l|i"
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ○ cli (available)  @tools  [project]
      ○ lib (available)  @tools  [project]
      ✓ Installed app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the search field shows "l|i"
    Then the tab strip names "Messages (1)"

  Scenario: Space changes a plugin without leaving the list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down" in the plugin browser
    When the user presses "Space" while the read of the plugin is pending
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      ❯ ● lib (installed)  @tools  [project]
      Disabling lib…
      1\u20132 of 2
      """
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      ❯ ◍ lib (disabled)  @tools  [project]
      ✓ Disabled lib.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | false   |

  Scenario: A toggle lets the user go elsewhere
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    When the user presses "Space" while the read of the plugin is pending
    When the user presses "Down" while the browser works and sees "❯ ● lib (installed)  @tools  [project]"
    When the user presses "Right" while the browser works and sees "❯ tools [project]"
    Then the browser says "Disabling app…" above its hints
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ❯ tools [project]
      2 available • 2 installed -- {home}/marketplaces/tools
      ✓ Disabled app.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ● lib (installed)  @tools  [project]
      1\u20132 of 2   Changes applied. Reload now ^R
      """

  Scenario: A plugin that cannot be read keeps its row and its state
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down" in the plugin browser
    When the marketplace "tools" update source contains this manifest:
      """
      {
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      ❯ ● lib (installed)  @tools  [project]
      ⊘ Disable failed for lib [project]. Cannot inspect this plugin.
      1\u20132 of 2
      """
    Then both scopes' declarations and staged files are unchanged
    Then the tab strip names "Messages (1)"
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Disable failed for lib [project]. Cannot inspect this plugin.
      A plugin operation has failed.
      ● tools [project] <no autoupdate>
      │ ⊘ lib (failed) {unparseable}
      Scope: [project]
      /claude:plugin disable lib@tools --scope project
      ❯ Open plugin
      Dismiss message
      """
