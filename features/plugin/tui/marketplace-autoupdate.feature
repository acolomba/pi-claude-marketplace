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

  Scenario: Two configurations ask which one takes the value
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user] (Base, Local)
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off (default)
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
      """
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Enable autoupdate · tools
      Scope: User (all projects)
      ❯ Configuration: (x) Base  ( ) Local
      Enable autoupdate
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user] (Base, Local)
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  on (set in Local)
      Browse plugins (1)
      Update marketplace
      ❯ Disable autoupdate
      ✓ Enabled autoupdate for tools in Local.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Disable autoupdate · tools
      Scope: User (all projects)
      ❯ Configuration: ( ) Base  (x) Local
      Disable autoupdate
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the base config bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |

  Scenario: A value that Local overrides is named in the result
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user --local"
    Given the user has run "/claude:plugin marketplace noautoupdate tools --scope user --local"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Enable autoupdate · tools
      Scope: User (all projects)
      ❯ Configuration: ( ) Base  (x) Local
      Enable autoupdate
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user] (Base, Local)
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off (set in Local)
      Browse plugins (1)
      Update marketplace
      ❯ Enable autoupdate
      ✓ Enabled autoupdate for tools in Base. Local keeps it off.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |

  Scenario: A value that Base has already is still overridden by Local
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the user has run "/claude:plugin marketplace noautoupdate tools --scope user --local"
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Enable autoupdate · tools
      Scope: User (all projects)
      ❯ Configuration: ( ) Base  (x) Local
      Enable autoupdate
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user] (Base, Local)
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off (set in Local)
      Browse plugins (1)
      Update marketplace
      ❯ Enable autoupdate
      ✓ Autoupdate for tools is already on in Base. Local keeps it off.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config bytes of the user scope are unchanged
