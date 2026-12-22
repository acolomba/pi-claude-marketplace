Feature: Plugin TUI navigation

  Returning to a list keeps the current selection. Closing the browser returns control to Pi.
  An isolated terminal and local plugins exercise back, interrupt and reload.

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
      ○ app@tools [user]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ lint (available)  @extras  [project]
      ❯ ○ app (available)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged
