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
      Remove marketplace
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
      Remove marketplace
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
      Remove marketplace
      ✓ Disabled autoupdate for tools.
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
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

  Scenario: Enable keeps a marketplace name with spaces together in Messages
    Given the marketplace "team tools" is published as a dir source
    Given the marketplace "team tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the user has run "/claude:plugin marketplace add '{home}/marketplaces/team tools' --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Up Enter" in the plugin browser
    Then the browser reports "✓ Enabled autoupdate for team tools." and "❯ Disable autoupdate" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Enabled autoupdate for team tools.
      Scope: [user]
      /claude:plugin marketplace autoupdate "team tools" --scope user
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
      Remove marketplace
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
      Remove marketplace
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
      Remove marketplace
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
      Remove marketplace
      ✓ Autoupdate for tools is already on in Base. Local keeps it off.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config bytes of the user scope are unchanged

  Scenario: Autoupdate of several marketplaces counts what would change
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the user scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoupdate
      ❯ Scope: (x) All  ( ) Project  ( ) User
      Configurations: (x) All  ( ) Local only
      Enable autoupdate (3)
      3 marketplaces currently off; set them on.
      Disable autoupdate (1)
      1 marketplace currently on; set it off.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoupdate
      ❯ Scope: ( ) All  (x) Project  ( ) User
      Configurations: (x) All  ( ) Local only
      Enable autoupdate (1)
      1 marketplace currently off; set it on.
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoupdate
      ❯ Scope: ( ) All  ( ) Project  (x) User
      Configurations: (x) All  ( ) Local only
      Enable autoupdate (2)
      2 marketplaces currently off; set them on.
      Disable autoupdate (1)
      1 marketplace currently on; set it off.
      """
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      Update marketplaces
      ❯ Autoupdate
      ✓ Enabled autoupdate in User scope.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Autoupdate of the Local configurations leaves Base alone
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the config bytes of the user scope are remembered
    Given the config bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      """
    When the user presses "Down Enter Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoupdate
      Scope: ( ) All  (x) Project  ( ) User
      ❯ Configurations: ( ) All  (x) Local only
      No marketplace declarations in Local configuration
      """
    When the user presses "Up Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoupdate
      ❯ Scope: (x) All  ( ) Project  ( ) User
      Configurations: ( ) All  (x) Local only
      Enable autoupdate (1)
      1 marketplace currently off; set it on.
      """
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      Update marketplaces
      ❯ Autoupdate
      ✓ Enabled autoupdate in both scopes (Local).
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Enabled autoupdate in both scopes (Local).
      Scope: [project] [user]
      /claude:plugin marketplace autoupdate --local
      ❯ Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the base config bytes of the user scope are unchanged
    Then the config bytes of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |

  Scenario: A switch of all marketplaces writes only what changes a value
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project --local"
    Given the user has run "/claude:plugin marketplace noautoupdate tools --scope project --local"
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the user has run "/claude:plugin marketplace autoupdate spare --scope user"
    Given the marketplace "beta" is published as a dir source
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/beta --scope user --local"
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoupdate
      ❯ Scope: (x) All  ( ) Project  ( ) User
      Configurations: (x) All  ( ) Local only
      Enable autoupdate (2)
      2 marketplaces currently off; set them on.
      Disable autoupdate (1)
      1 marketplace currently on; set it off.
      """
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      Update marketplaces
      ❯ Autoupdate
      ✓ Enabled autoupdate in both scopes.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | beta  | {home}/marketplaces/beta  | true       |
    Then the base config bytes of the user scope are unchanged

  Scenario: A scope that fails is named beside the one that is done
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      """
    When the user presses "Down Enter Down Down Enter" in the plugin browser
    Then the browser reports "⊘ Enabled autoupdate in Project scope. Failed in User scope: lock held. See Messages." and "‹ Autoupdate" without reload
    When the user presses "Escape Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "/claude:plugin marketplace autoupdate" and "❯ Retry" without reload
    When the other process releases the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ ✓ Enabled autoupdate in User scope.  [user]" and "Failed in User scope: lock held." without reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |

  Scenario Outline: Autoupdate Retry skips a successful scope that changed again
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project --local"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user --local"
    Given the user has run "/claude:plugin marketplace <initial> tools --scope project --local"
    Given the user has run "/claude:plugin marketplace <initial> tools --scope user --local"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    Given the user has run "/claude:plugin marketplace <initial> tools --scope project"
    Given the user has run "/claude:plugin marketplace <initial> tools --scope user"
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Down Enter Down <keys>" in the plugin browser
    Then the browser reports "❯ <action> autoupdate (2)" and "Scope: (x) All" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "<change> autoupdate in Project scope" and "Failed in User scope: lock held." without reload
    When the user presses "Escape Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Scope: [project] [user]" and "❯ Retry" without reload
    When the user has run "/claude:plugin marketplace <initial> --scope project"
    When the config bytes of the project scope are remembered
    When the other process releases the state lock of the user scope
    When the user presses "Enter" in the plugin browser
    Then the config bytes of the project scope are unchanged
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      <change> autoupdate in User <where>.
      Scope: [user]
      /claude:plugin marketplace <command> --scope <flags>
      ❯ Dismiss message
      """
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | <base>     |
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | <local>    |

    Examples:
      | initial      | keys       | action  | change   | base  | local | where         | command      | flags        |
      | noautoupdate | Down       | Enable  | Enabled  | true  | true  | scope         | autoupdate   | user         |
      | noautoupdate | Enter Down | Enable  | Enabled  | false | true  | scope (Local) | autoupdate   | user --local |
      | autoupdate   | Down       | Disable | Disabled | false | false | scope         | noautoupdate | user         |
      | autoupdate   | Enter Down | Disable | Disabled | true  | false | scope (Local) | noautoupdate | user --local |

  Scenario: A switch of autoupdate that ends late leaves the page of another marketplace alone
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Up" in the plugin browser
    When the user starts the marketplace command while its first read is pending
    Then the browser says "Enabling autoupdate for tools…" above its hints
    When the user presses "Escape" while the browser works and sees "❯ tools [project]"
    When the user presses "Up" while the browser works and sees "❯ extras [project]"
    When the user presses "Enter" while the browser works and sees "‹ extras [project]"
    When the user presses "End" while the browser works and sees "❯ Remove marketplace"
    When the user presses "Up" while the browser works and sees "❯ Enable autoupdate"
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ‹ extras [project]
      Source:      {home}/marketplaces/extras
      Available:   0 plugins
      Installed:   none
      Autoupdate:  off
      Browse plugins (0)
      Update marketplace
      ❯ Enable autoupdate
      Remove marketplace
      ✓ Enabled autoupdate for tools.
      """
    Then the tab strip names "Messages (1)"
    When the user presses "Escape Down Enter End Up" in the plugin browser
    Then the browser reports "Autoupdate:  on" and "❯ Disable autoupdate" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Local only succeeds without Retry when the last declaration disappears
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Down Enter Down Enter Down" in the plugin browser
    When the user has run "/claude:plugin marketplace remove tools --scope user --local"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ No marketplace declarations to change in both scopes (Local)." and "❯ Autoupdate" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the message offers these actions:
      """
      ❯ Dismiss message
      """

  Scenario: A Local write failure names the marketplace already changed in Base
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "beta" is published as a dir source
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/beta --scope project --local"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/beta --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate beta --scope project"
    Given the user has run "/claude:plugin marketplace noautoupdate beta --scope project --local"
    Given the user has run "/claude:plugin marketplace noautoupdate beta --scope project"
    Given the project local configuration is a link to the same contents
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Down Enter Down Down Enter" in the plugin browser
    Then the browser reports "Enabled autoupdate in Project scope: tools." and "Failed in Project scope: unreadable. Not started: User scope." without reload
    When the user presses "Escape Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Base enabled autoupdate for beta." and "Local still keeps it off." without reload
    Then the browser reports "saveConfig contains symlink" and "❯ Retry" without reload
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |
      | beta  | {home}/marketplaces/beta  | true       |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name | source                   | autoupdate |
      | beta | {home}/marketplaces/beta | false      |

  Scenario: All configurations warn when an override hides another Base write
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/beta --scope project --local"
    Given the user has run "/claude:plugin marketplace autoupdate beta --scope project --local"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Down Enter" in the plugin browser
    Then the browser reports "Also set Base for 1 more." and "Enable autoupdate (1)" without reload
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Autoupdate
      Scope: (x) All  ( ) Project  ( ) User
      ❯ Configurations: ( ) All  (x) Local only
      Disable autoupdate (1)
      1 marketplace currently on; set it off.
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the browser reports "✓ Enabled autoupdate in both scopes." and "❯ Autoupdate" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |
      | beta  | {home}/marketplaces/beta  | true       |

  Scenario: A failed refresh after enabling Base leaves the Local value unknown
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Up Enter Down" in the plugin browser
    When a config in scope user and layer base, with this text:
      """
      {
      """
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Enabled autoupdate for tools in Base. Could not refresh" and "Close it and try again." without reload
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |

  Scenario: Retry leaves autoupdate off for a replacement marketplace
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given a second marketplace declaring the name "tools" is ready to add from "other/tools"
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Up Enter" in the plugin browser
    Then the browser reports "⊘ Enable autoupdate failed for tools: lock held. See Messages." and "❯ Enable autoupdate" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Another pi-claude-marketplace operation is in progress" and "❯ Retry" without reload
    When the other process releases the state lock of the user scope
    When the user has run "/claude:plugin marketplace remove tools --scope user"
    When the user has run "/claude:plugin marketplace add {home}/marketplaces/other/tools --scope user"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Nothing left to retry." and "Enable autoupdate failed for tools" without reload
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                          |
      | tools | {home}/marketplaces/other/tools |

  Scenario: Retry leaves a replacement declaration alone when the record did not change
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Up Enter" in the plugin browser
    Then the browser reports "⊘ Enable autoupdate failed for tools: lock held. See Messages." and "❯ Enable autoupdate" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Another pi-claude-marketplace operation is in progress" and "❯ Retry" without reload
    When the other process releases the state lock of the user scope
    When a config in scope user and layer base, with this text:
      """
      {"schemaVersion":1,"marketplaces":{"tools":{"source":"./second"}}}
      """
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Nothing left to retry." and "Enable autoupdate failed for tools" without reload
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source   |
      | tools | ./second |
