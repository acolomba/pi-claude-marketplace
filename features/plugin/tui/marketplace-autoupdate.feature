Feature: Plugin TUI marketplace autoupdate

  A marketplace can update its plugins automatically. Local folders stand
  in for the catalogs, and the browser changes the user's configuration.

  Scenario: Autoupdate turns on and off from the page of a marketplace
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
      """
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  on
      Browse plugins (1)
      Update marketplace
      ❯ Disable autoupdate
      ✓ Enabled autoupdate for tools.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      Browse plugins (1)
      Update marketplace
      ❯ Enable autoupdate
      ✓ Disabled autoupdate for tools.
      """
    When the user presses "Escape Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Disabled autoupdate for tools.
      Scope: [user]
      /claude:plugin marketplace noautoupdate tools --scope user
      ❯ Open marketplace
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
