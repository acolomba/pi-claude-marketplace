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

  Scenario: Source and the search share what was cut
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right" in the plugin browser
    When the user types "/beta" in the plugin browser
    When the user presses "Ctrl+W" in the search field
    When the user presses "Ctrl+N" in the plugin browser
    Then the source field shows "|owner/repo, Git URL, catalog URL or local path"
    When the user presses "Ctrl+Y" in the source field
    Then the source field shows "beta|"
    When the user presses "Ctrl+U" in the source field
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Alt+B" in the source field
    When the user presses "Ctrl+W" in the source field
    Then the source field shows "|tools"
    When the user presses "Ctrl+Y" in the source field
    Then the source field shows "../home/marketplaces/|tools"
    When the user presses "Alt+Y" in the source field
    Then the source field shows "beta|tools"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A long source keeps its caret in sight
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 60 columns wide
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "/home/日本語/プラグイン/市場/very/long/path/to/marketplaces/日本/tools" in the plugin browser
    Then the source field shows "…very/long/path/to/marketplaces/日本/tools|"
    When the user presses "Home" in the source field
    Then the source field shows "|/home/日本語/プラグイン/市場/very/long/pat…"
    When the user presses "Ctrl+Right" in the source field
    When the user presses "Ctrl+Right" in the source field
    When the user presses "Ctrl+Right" in the source field
    Then the source field shows "/home/日本語/プラグイン|/市場/very/long/pat…"
    When the user presses "Ctrl+K" in the source field
    Then the source field shows "/home/日本語/プラグイン|"
    When the user presses "Ctrl+Y" in the source field
    Then the source field shows "…very/long/path/to/marketplaces/日本/tools|"
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      Source: /home/日本語/プラグイン/市場/very/long/pat…
      ❯ Scope: ( ) Project (this repository)
      (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Delete, Home and End keep their rules in Source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Home" in the source field
    When the user presses "Alt+Delete" in the source field
    Then the source field shows "|owner/repo, Git URL, catalog URL or local path"
    Then the plugin browser shows these hints:
      """
      Type the source · ← → caret · Enter add · ↓ options
      Ctrl+Y paste deleted text · Esc back
      """
    When the user presses "Ctrl+Y" in the source field
    When the user presses "Ctrl+Shift+Home" in the source field
    Then the source field shows "../home/marketplaces/tools|"
    When the user presses "Alt+Home" in the source field
    Then the source field shows "|../home/marketplaces/tools"
    When the user presses "Ctrl+Delete" in the source field
    Then the source field shows "|./home/marketplaces/tools"
    When the user presses "End" in the source field
    Then the source field shows "./home/marketplaces/tools|"
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A paste into Source never submits
    Given the marketplace "tools" is published as a dir source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user pastes "../home/marketplaces/tools\u000d\u000a" in the plugin browser
    Then the source field shows "../home/marketplaces/tools|"
    Then the "claude-plugins.json" file of the user scope does not exist
    When the user pastes "a\u000ab" in the plugin browser, which changes nothing
    Then the source field shows "../home/marketplaces/tools|"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      0 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Keys of the browser are text in Source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "/?i" one key at a time in the plugin browser
    When the user presses "Space" in the source field
    When the user types "m" in the plugin browser
    Then the source field shows "/?i m|"
    When the user presses "Down Left Home" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user presses "Ctrl+N" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: owner/repo, Git URL, catalog URL or local path
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
