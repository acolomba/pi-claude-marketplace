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
      Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Actions ^A   Bootstrap ^B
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
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · ← → choose · Space/Enter next
      Esc back · ? help
      """
    When the user presses "Left Home" in the plugin browser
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

  Scenario: An empty source is asked for
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: owner/repo, Git URL, catalog URL or local path
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Enter a marketplace source.
      """
    Then the source field shows "|owner/repo, Git URL, catalog URL or local path"
    When the user presses "Space" in the source field
    When the user presses "Space" in the source field
    When the user presses "Down Down Down Enter" in the plugin browser
    Then the source field shows "  |"
    When the user presses "Space" in the source field
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source:
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Enter a marketplace source.
      """
    When the user types "a" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source:    a
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      """
    When the user presses "Escape Left Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope does not exist

  Scenario: A refused source stays and can be corrected
    Given the marketplace "tools" is published as a dir source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "../home/marketplaces/tols" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: ../home/marketplaces/tols
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Add marketplace failed: source missing. See Messages.
      """
    Then the source field shows "../home/marketplaces/tols|"
    When the user presses "Alt+Backspace" in the source field
    When the user types "tools" in the plugin browser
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
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                     |
      | tools | ../home/marketplaces/tools |

  Scenario: Retry of a refused add keeps its source, scope and configuration
    Given the marketplace "tools" is published as a dir source
    Given another process holds the state lock of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Down Left Down Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: ../home/marketplaces/tools
      Scope: (x) Project (this repository)  ( ) User (all projects)
      Configuration: ( ) Base  (x) Local
      Add marketplace
      ⊘ Add marketplace failed: lock held. See Messages.
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Add marketplace failed: lock held.
      Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it
      completes.
      Lock file is already being held
      Scope: [project]
      /claude:plugin marketplace add ../home/marketplaces/tools --scope project --local
      ❯ Retry
      Dismiss message
      """
    When the other process releases the state lock of the project scope
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Added marketplace tools.  [project]
      /claude:plugin marketplace add ../home/marketplaces/tools --scope project --local
      ⊘ Add marketplace failed: lock held.  [project]
      /claude:plugin marketplace add ../home/marketplaces/tools --scope project --local
      ✓ Added marketplace tools.
      1\u20132 of 2
      """
    When the user presses "Down Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name  | source                     |
      | tools | ../home/marketplaces/tools |

  Scenario: Adding a marketplace shows it although the scope hides it
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the project scope
    Given the marketplace "gamma" is published as a dir source
    Given the marketplace "gamma" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+S Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Actions ^A   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      beta [project]
      0 available -- {home}/marketplaces/beta
      gamma [user]
      0 available -- {home}/marketplaces/gamma
      ❯ tools [user]
      0 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20133 of 3
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Adding a marketplace clears only a search that hides it
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the user scope
    Given the marketplace "tooling" is published as a dir source
    Given the marketplace "tools" is published as a dir source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right" in the plugin browser
    When the user types "beta" in the plugin browser
    When the user presses "Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      beta [user]
      0 available -- {home}/marketplaces/beta
      ❯ tools [user]
      0 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20132 of 2
      """
    When the user types "too" in the plugin browser
    When the user presses "Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tooling" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the search field keeps "too"
    Then the plugin browser shows these rows:
      """
      ❯ tooling [user]
      0 available -- ../home/marketplaces/tooling
      tools [user]
      0 available -- ../home/marketplaces/tools
      ✓ Added marketplace tooling.
      1\u20132 of 2
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Adding the same source again says that it is there
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20131 of 1
      """
    When the config bytes of the user scope are remembered
    When the user presses "Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Marketplace tools is already added in User scope.
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config bytes of the user scope are unchanged

  Scenario: Adding the same source to Local declares it there
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20131 of 1
      """
    When the config bytes of the user scope are remembered
    When the user presses "Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Down Down Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Declared marketplace tools in Local.
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user] (Base, Local)
      Source:      ../home/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off (default)
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the base config bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name  | source                     |
      | tools | ../home/marketplaces/tools |

  Scenario: Another source under a recorded name is refused with the recorded one
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given a second marketplace declaring the name "tools" is ready to add from "other/tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools.
      1\u20131 of 1
      """
    When the user presses "Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/other/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: ../home/marketplaces/other/tools
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Another marketplace named tools is added in User scope, from ../home/marketplaces/tools.
      """
    Then the source field shows "../home/marketplaces/other/tools|"
    When the user types "x" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: ../home/marketplaces/other/toolsx
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Another marketplace named tools is added in User scope, from ../home/marketplaces/tools.
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Adding a name that the other scope has keeps the choices about it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+F End Up Enter Escape Right Right Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      tools [project]
      1 available -- {home}/marketplaces/tools
      ❯ tools [user]
      1 available -- ../home/marketplaces/tools
      ✓ Added marketplace tools in User scope.
      1\u20132 of 2
      """
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins match the filters. Ctrl+F changes them.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A credential in a source stays in its field
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given git maps the address "https://alice:demo@{git host}/acme/tools.git?user=a@b&token=DEMO42?private" to the marketplace "tools"
    Given the git host answers 404 for the marketplace "tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user pastes "https://alice:demo@{git host}/acme/tools.git?user=a@b&token=DEMO42?private" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: https://alice:demo@{git host}/acme/tools.git?user=a@b&token=DEMO42?private
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Add marketplace failed: source missing. See Messages.
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Retry
      Dismiss message
      """
    When the git host serves the marketplace "tools" again
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Added marketplace tools.  [user]
      /claude:plugin marketplace add https://***@{git host}/acme/tools.git?user=***&token=*** --scope user
      ⊘ Add marketplace failed: source missing.  [user]
      /claude:plugin marketplace add https://***@{git host}/acme/tools.git?user=***&token=*** --scope user
      ✓ Added marketplace tools.
      1\u20132 of 2
      """
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      https://***@{git host}/acme/tools.git?user=***&token=***
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
      Remove marketplace
      """
    When the user resizes pi's terminal to 72 columns and 20 rows
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      tools [user]
      Source:
      https://***@{git host}/acme/tools.git?user=***&token=***
      Autoupdate:  off
      """
    When the user presses "Escape Escape Escape Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ app  @tools  [user]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then only the source field has shown "alice"
    Then only the source field has shown "demo"
    Then only the source field has shown "DEMO42"
    Then only the source field has shown "private"

  Scenario: A malformed address keeps the password inside the source field
    Given the marketplace "tools" is published as a dir source
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user pastes "https:///alice:demo@example.test/catalog.json" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: https:///alice:demo@example.test/catalog.json
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Add marketplace failed: unsupported source.
      """
    When the user presses "Escape Left Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Add marketplace failed: unsupported source.  [user]
      /claude:plugin marketplace add "[redacted source]" --scope user
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then only the source field has shown "alice"
    Then only the source field has shown "demo"

  Scenario Outline: A source reaches the command as it was typed
    Given the marketplace "tools" is published as a dir source
    Given a second marketplace declaring the name "tools" is ready to add from "my tools"
    Given a second marketplace declaring the name "tools" is ready to add from "it's \"tools\""
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "<typed>" in the plugin browser
    When the user presses "Enter Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Added marketplace tools.
      Scope: [user]
      /claude:plugin marketplace add <argument> --scope user
      ❯ Open marketplace
      Dismiss message
      """
    When the user copies the marketplace command from the message
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source   |
      | tools | <source> |
    When the user runs the copied marketplace command in the same terminal
    Then pi's terminal shows this result of the command:
      """
      ● tools [user] (skipped) {already added}
      """

    Examples:
      | typed | source | argument |
      | \u0020\u0020../home/marketplaces/my tools\u0020 | ../home/marketplaces/my tools | "../home/marketplaces/my tools" |
      | ../home/marketplaces/it's \u0022tools\u0022 | ../home/marketplaces/it's "tools" | "../home/marketplaces/it's "'"'"tools"'"' |
      | ~/marketplaces/tools | ~/marketplaces/tools | ~/marketplaces/tools |

  Scenario: A source that looks like an option is a source
    Given the marketplace "tools" is published as a dir source
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "--local" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: --local
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Add marketplace failed: unsupported source.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the user scope does not exist

  Scenario: Messages identifies an Add source that needs the form
    Given the marketplace "tools" is published as a dir source
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user types "--local" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: --local
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ⊘ Add marketplace failed: unsupported source.
      """
    Then the source field shows "--local|"
    When the user presses "Escape Left Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Add marketplace failed: unsupported source.  [user]
      Source starts with --. Use the Add marketplace form.
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Add marketplace failed: unsupported source.
      Scope: [user]
      Source starts with --. Use the Add marketplace form.
      ❯ Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user replaces the line with "/claude:plugin marketplace add --local --scope user" by pasting in pi's terminal
    When the user types "" in pi's terminal and presses "Enter"
    Then pi's terminal shows this result of the command:
      """
      Error: Missing required argument.

      Usage: /claude:plugin marketplace add <source> [--scope user|project] [--local] [--sparse <paths...>]
      """
    Then the config bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the user scope does not exist

  Scenario: Adding a marketplace installs the dependency that waited for it
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "spare" is added to the user scope
    Given the user has run "/claude:plugin install app@spare --scope user"
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Added marketplace tools." and "Also installed: lib@tools." with reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@spare | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |

  Scenario: An add ends by itself after the browser closes
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "spare" is added to the user scope
    Given the user has run "/claude:plugin install app@spare --scope user"
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the config bytes of the user scope are remembered
    Given the git host holds its answer for the marketplace "tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+N" in the plugin browser
    When the user pastes "https://{git host}/acme/tools.git" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Adding https://{git host}/acme/tools.git…"
    Then the git host is holding a request for "tools"
    When the user presses "Escape" while the browser works and sees "❯ spare [user]"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config bytes of the user scope are unchanged
    When the git host gives its answer for the marketplace "tools"
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Added marketplace tools. Also installed: lib@tools.  [user]
      /claude:plugin marketplace add https://{git host}/acme/tools.git --scope user
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@spare | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |

  Scenario: An add that ends late leaves the form that the user opened meanwhile
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "spare" is added to the project scope
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the git host holds its answer for the marketplace "tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+N" in the plugin browser
    When the user pastes "https://{git host}/acme/tools.git" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Adding https://{git host}/acme/tools.git…"
    Then the git host is holding a request for "tools"
    When the user presses "Escape" while the browser works and sees "❯ spare [project]"
    When the user presses "Ctrl+N" while the browser works and sees "‹ Add marketplace"
    When the user types "../home" while the browser works and sees "❯ Source: ../home"
    When the user presses "Left" while the browser works and sees "❯ Source: ../home"
    When the git host gives its answer for the marketplace "tools"
    Then the plugin browser waits until it says "✓ Added marketplace tools."
    Then the plugin browser shows these rows:
      """
      ‹ Add marketplace
      ❯ Source: ../home
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      Add marketplace
      ✓ Added marketplace tools.
      """
    Then the source field shows "../hom|e"
    Then the tab strip names "Messages (1)"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ spare [project]
      1 available -- {home}/marketplaces/spare
      tools [user]
      1 available -- https://{git host}/acme/tools
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry repairs the missing checkout of a declared marketplace
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user scope has lost the checkout of the marketplace "tools"
    Given the git host answers 404 for the marketplace "tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+N" in the plugin browser
    When the user pastes "https://{git host}/acme/tools.git" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "⊘ Add marketplace failed: source missing." and "‹ Add marketplace" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Retry
      Dismiss message
      """
    When the git host serves the marketplace "tools" again
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ ✓ Marketplace tools was already added. Downloaded it again." and "Add marketplace failed: source missing." without reload
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "Available:   1 plugin" and "❯ Browse plugins (1)" without reload

  Scenario: Retry adds a different folder with the same relative path
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the user scope
    Given the marketplace "beta" has the stored path source "../home/marketplaces/tools" in the user scope
    Given the marketplace "tools" is published as a dir source
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "⊘ Add marketplace failed: lock held." and "‹ Add marketplace" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Another pi-claude-marketplace operation is in progress" and "❯ Retry" without reload
    When the other process releases the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ ✓ Added marketplace tools." and "Add marketplace failed: lock held." without reload
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                     |
      | beta  | {home}/marketplaces/beta   |
      | tools | ../home/marketplaces/tools |

  Scenario: Retry recognizes a GitHub repository added under its short name
    Given the marketplace "tools" is published as a github source
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    When the user pastes "git@github.com:acme/tools.git" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "⊘ Add marketplace failed: lock held." and "‹ Add marketplace" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Another pi-claude-marketplace operation is in progress" and "❯ Retry" without reload
    When the other process releases the state lock of the user scope
    When the user has run "/claude:plugin marketplace add acme/tools --scope user"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Marketplace tools is already added in User scope." and "Add marketplace failed: lock held." without reload
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source     |
      | tools | acme/tools |
