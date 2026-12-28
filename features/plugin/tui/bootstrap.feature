Feature: Plugin TUI bootstrap

  A user without the official marketplace adds it from the browser. The browser runs the
  typed command, and nothing reads the network before that. A local git host serves the
  official marketplace.

  Scenario: Bootstrap is the first control of an empty browser
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these controls:
      """
      ❯ Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces. Run Bootstrap, or add one in Marketplaces.
      """
    Then the plugin browser shows these hints:
      """
      Enter select
      ← → tabs · Esc close
      """
    When the user presses "Down" in the plugin browser, which changes nothing
    Then the plugin browser shows these controls:
      """
      ❯ Bootstrap ^B
      """
    When the user presses "Right Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      ❯ Add marketplace ^N   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      """
    When the user presses "Ctrl+B" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Bootstrap
      Add the official marketplace in User scope
      Download the official catalog.
      ❯ Bootstrap
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these controls:
      """
      ❯ Add marketplace ^N   Bootstrap ^B
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: Bootstrap adds the official marketplace and shows its plugins
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ frontend-design (available)  @claude-plugins-official  [user]
      Design and implement interfaces.
      ✓ Added marketplace claude-plugins-official.
      1\u20131 of 1
      """
    When the user presses "Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Added marketplace claude-plugins-official.
      Scope: [user]
      /claude:plugin bootstrap
      ❯ Open marketplace
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name                    | source                             |
      | claude-plugins-official | anthropics/claude-plugins-official |
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: A failed Bootstrap can be tried again from its message
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Bootstrap
      Add the official marketplace in User scope
      Download the official catalog.
      ❯ Bootstrap
      ⊘ Bootstrap failed: lock held. See Messages.
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Bootstrap failed: lock held.
      Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes.
      Lock file is already being held
      Scope: [user]
      /claude:plugin bootstrap
      ❯ Retry
      Dismiss message
      """
    When the other process releases the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Added marketplace claude-plugins-official.  [user]
      /claude:plugin bootstrap
      ⊘ Bootstrap failed: lock held.  [user]
      /claude:plugin bootstrap
      ✓ Added marketplace claude-plugins-official.
      1\u20132 of 2
      """
    When the user presses "Down Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name                    | source                             |
      | claude-plugins-official | anthropics/claude-plugins-official |

  Scenario: Bootstrap leads to the new marketplace on its tab
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right" in the plugin browser
    When the user types "to" in the plugin browser
    When the user presses "Enter Ctrl+S" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: ( ) All  (x) Project  ( ) User   Add marketplace ^N   Actions ^A   Bootstrap ^B
      """
    When the user presses "Ctrl+B Enter" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Actions ^A
      """
    Then the search field keeps "Search marketplaces\u2026"
    Then the plugin browser shows these rows:
      """
      ❯ claude-plugins-official [user]
      1 available -- https://github.com/anthropics/claude-plugins-official
      tools [project]
      1 available -- {home}/marketplaces/tools
      ✓ Added marketplace claude-plugins-official.
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Bootstrap shows while no scope has the official marketplace
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows no control
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Actions ^A   Bootstrap ^B
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows no control
    When the user presses "Left Left Left" in the plugin browser
    When the user types "app" in the plugin browser
    When the user presses "Ctrl+B" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Bootstrap
      Add the official marketplace in User scope
      Download the official catalog.
      ❯ Bootstrap
      """
    When the user presses "Escape" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F   Bootstrap ^B
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: Bootstrap does not show while Project has the official marketplace
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given the marketplace "claude-plugins-official" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F
      """
    When the user presses "Ctrl+B" in the plugin browser, which changes nothing
    When the user presses "Right Right" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Add marketplace ^N   Actions ^A
      """
    When the user presses "Ctrl+B" in the plugin browser, which changes nothing
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A Bootstrap that ends late leaves the view of the user
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given the git host holds its answer for the marketplace "claude-plugins-official"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+B" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Adding claude-plugins-official…"
    When the user presses "Escape" while the browser works and sees "❯ tools [project]"
    When the user types "to" while the browser works and sees "❯ ⌕ to"
    When the user presses "Left" while the browser works and sees "❯ ⌕ to"
    Then the browser says "Adding claude-plugins-official…" above its hints
    Then the search field shows "t|o"
    When the git host gives its answer for the marketplace "claude-plugins-official"
    Then the plugin browser waits until it says "✓ Added marketplace claude-plugins-official."
    Then the plugin browser shows these rows:
      """
      tools [project]
      1 available -- {home}/marketplaces/tools
      ✓ Added marketplace claude-plugins-official.
      1\u20131 of 1
      """
    Then the search field shows "t|o"
    Then the tab strip names "Messages (1)"

  Scenario: Bootstrap ends by itself after the browser closes
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given the git host holds its answer for the marketplace "claude-plugins-official"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Adding claude-plugins-official…"
    Then the git host is holding a request for "claude-plugins-official"
    When the user presses "Enter" while the browser works and sees "Still adding claude-plugins-official. Wait for it to finish."
    When the user presses "Ctrl+X" while the browser works and sees "Adding claude-plugins-official…"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope does not exist
    When the git host gives its answer for the marketplace "claude-plugins-official"
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ frontend-design (available)  @claude-plugins-official  [user]
      Design and implement interfaces.
      1\u20131 of 1
      """
    When the user presses "Left Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Added marketplace claude-plugins-official.  [user]
      /claude:plugin bootstrap
      1\u20131 of 1
      """

  Scenario: Bootstrap adds nothing when the marketplace has arrived
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    When the user has run "/claude:plugin bootstrap"
    When the config bytes of the user scope are remembered
    When the user presses "Enter" in the plugin browser
    Then the git host receives no request
    Then the config bytes of the user scope are unchanged
    Then the browser says "✓ Marketplace claude-plugins-official is already added." above its hints
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of Bootstrap leaves a marketplace added in Project alone
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Escape Right Right Right Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Retry
      Dismiss message
      """
    When the other process releases the state lock of the user scope
    When the user has run "/claude:plugin marketplace add anthropics/claude-plugins-official --scope project"
    When the config bytes of the user scope are remembered
    When the config bytes of the project scope are remembered
    When the installation record bytes of the project scope are remembered
    When the user presses "Enter" in the plugin browser
    Then the git host receives no request
    Then the config bytes of the user scope are unchanged
    Then the user scope has no browser installation record
    Then the config bytes of the project scope are unchanged
    Then the installation record bytes of the project scope are unchanged
    Then the browser says "✓ Marketplace claude-plugins-official is already added." above its hints
    When the user presses "Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ frontend-design (available)  @claude-plugins-official  [project]
      Design and implement interfaces.
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Bootstrap leaves a marketplace added in Project alone
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    When the user has run "/claude:plugin marketplace add anthropics/claude-plugins-official --scope project"
    When the config bytes of the user scope are remembered
    When the config bytes of the project scope are remembered
    When the installation record bytes of the project scope are remembered
    When the user presses "Enter" in the plugin browser
    Then the git host receives no request
    Then the config bytes of the user scope are unchanged
    Then the user scope has no browser installation record
    Then the config bytes of the project scope are unchanged
    Then the installation record bytes of the project scope are unchanged
    Then the browser says "✓ Marketplace claude-plugins-official is already added." above its hints
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ frontend-design (available)  @claude-plugins-official  [project]
      Design and implement interfaces.
      ✓ Marketplace claude-plugins-official is already added.
      1\u20131 of 1
      """
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Marketplace claude-plugins-official is already added.  [user]
      Bootstrap skipped it. Typed Bootstrap targets User Base.
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Marketplace claude-plugins-official is already added.
      Scope: [user]
      Bootstrap skipped it. Typed Bootstrap targets User Base.
      ❯ Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Bootstrap leaves a marketplace added in User Local alone
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    When the user has run "/claude:plugin marketplace add anthropics/claude-plugins-official --scope user --local"
    When the config bytes of the user scope are remembered
    When the installation record bytes of the user scope are remembered
    When the config bytes of the project scope are remembered
    When the user presses "Enter" in the plugin browser
    Then the git host receives no request
    Then the config bytes of the user scope are unchanged
    Then the installation record bytes of the user scope are unchanged
    Then the config bytes of the project scope are unchanged
    Then the project scope has no browser installation record
    Then the browser says "✓ Marketplace claude-plugins-official is already added." above its hints
    Then the plugin browser shows these controls:
      """
      Scope ^S: (x) All  ( ) Project  ( ) User   Filters ^F
      """
    Then the plugin browser shows these rows:
      """
      ❯ ○ frontend-design (available)  @claude-plugins-official  [user]
      Design and implement interfaces.
      ✓ Marketplace claude-plugins-official is already added.
      1\u20131 of 1
      """
    When the user presses "Right Right Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Marketplace claude-plugins-official is already added.  [user]
      Bootstrap skipped it. Typed Bootstrap targets User Base.
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Marketplace claude-plugins-official is already added.
      Scope: [user]
      Bootstrap skipped it. Typed Bootstrap targets User Base.
      ❯ Open marketplace
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Retry of Bootstrap adds nothing when the marketplace has arrived
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Escape Right Right Right Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Retry
      Dismiss message
      """
    When the other process releases the state lock of the user scope
    When the user has run "/claude:plugin bootstrap"
    When the config bytes of the user scope are remembered
    When the user presses "Enter" in the plugin browser
    Then the git host receives no request
    Then the config bytes of the user scope are unchanged
    Then the browser says "✓ Marketplace claude-plugins-official is already added." above its hints
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
