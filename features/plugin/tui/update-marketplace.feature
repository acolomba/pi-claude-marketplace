Feature: Plugin TUI update marketplace

  Updates refresh the catalogs and can move installed plugins. A local folder
  and the git host publish new offers while the browser is open.

  Scenario: Updating a marketplace from its page
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | old  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      """
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | new  | 1.0.0   |
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (2)
      ❯ Update marketplace
      ✓ Updated marketplace tools.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (2)
      ❯ Update marketplace
      ✓ Marketplace tools is already up to date.
      """
    When the user presses "Escape Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Marketplace tools is already up to date.
      Scope: [user]
      /claude:plugin marketplace update tools --scope user
      ❯ Open marketplace
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A refreshed catalog renews the counts and the offers
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | old  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (2)
      Update marketplace
      """
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | new  | 1.0.0   |
      | more | 1.0.0   |
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   3 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (3)
      ❯ Update marketplace
      ✓ Updated marketplace tools.
      """
    When the user presses "Escape Left Left" in the plugin browser
    Then the plugin browser shows these boxes:
      """
          [x] ○ app (available)  @tools  [user]
      ❯   [ ] ○ more (available)  @tools  [user]
          [ ] ○ new (available)  @tools  [user]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · i install 1 · Enter details · type to search
      ← → tabs · Esc close
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
