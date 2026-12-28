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
      No marketplaces. After closing, run
      /claude:plugin marketplace add <source>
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
      ❯ Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces. After closing, run
      /claude:plugin marketplace add <source>
      """
    When the user presses "Enter" in the plugin browser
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
      ❯ Bootstrap ^B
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
