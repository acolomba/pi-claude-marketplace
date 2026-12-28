Feature: Plugin TUI add marketplace

  A user types the source of a marketplace into the browser. The browser hands it to the
  typed command as one value, and nothing typed or pasted runs before Enter.

  Scenario: A marketplace is added from its folder
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      ❯ Add marketplace ^N   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: owner/repo, Git URL, catalog URL or local path
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      """
    Then the source field shows "|owner/repo, Git URL, catalog URL or local path"
    Then the plugin browser shows these hints:
      """
      Type the source · ← → caret · Enter add · ↓ options
      Esc back
      """
    When the user types "../home/marketplaces/tools" in the plugin browser
    Then the source field shows "../home/marketplaces/tools|"
    When the user presses "Down Down Down Enter" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20131 of 1
      """
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [user]
      1\u20131 of 1
      """
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Added marketplace tools.
      Scope: [user]
      /claude:plugin marketplace add ../home/marketplaces/tools --scope user
      ❯ Open marketplace
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                     |
      | tools | ../home/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope does not exist
