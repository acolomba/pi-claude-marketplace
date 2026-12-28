Feature: Plugin TUI marketplace

  The page of a marketplace shows what the typed commands act on. Local and Base
  can both declare a marketplace, and a value that Local does not have comes from
  Base.

  Scenario: The page of a marketplace shows the autoupdate value that applies
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user] (Base, Local)
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  on (set in Base)
      ❯ Browse plugins (1)
      Update marketplace
      Disable autoupdate
      Remove marketplace
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |

  Scenario: Each record of a marketplace has a page of its own
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  on
      ❯ Browse plugins (1)
      Update marketplace
      Disable autoupdate
      Remove marketplace
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   app
      Autoupdate:  off
      ❯ Browse plugins (1)
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A marketplace that cannot be read keeps its page
    Given the marketplace "broken" is published as a dir source
    Given the marketplace "broken" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "broken" is added to the user scope
    Given the user has run "/claude:plugin install app@broken --scope user"
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ broken [user]
      Source:      {home}/marketplaces/broken
      Available:   unknown
      Installed:   app
      Autoupdate:  off
      ⊘ Catalog cannot be read: unparseable.
      ❯ Browse plugins
      Update marketplace
      Update plugins
      Reinstall plugins
      Enable autoupdate
      Remove marketplace
      """
    When the user presses "End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ broken [user]
      Source:      {home}/marketplaces/broken
      Available:   unknown
      Installed:   app
      Autoupdate:  on
      ⊘ Catalog cannot be read: unparseable.
      Browse plugins
      Update marketplace
      Update plugins
      Reinstall plugins
      ❯ Disable autoupdate
      Remove marketplace
      ✓ Enabled autoupdate for broken.
      """
    When the marketplace "broken" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    When the user presses "Home Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ broken [user]
      Source:      {home}/marketplaces/broken
      Available:   1 plugin
      Installed:   app
      Autoupdate:  on
      Browse plugins (1)
      ❯ Update marketplace
      Update plugins
      Reinstall plugins
      Disable autoupdate
      Remove marketplace
      ✓ Marketplace broken is already up to date.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: A record that no configuration declares offers no autoupdate
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with this text:
      """
      {"schemaVersion":1,"marketplaces":{}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Up" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   1 plugin
      Installed:   none
      Autoupdate:  off
      No configuration declares this marketplace.
      Browse plugins (1)
      ❯ Update marketplace
      Remove marketplace
      """
    When the user presses "Escape Ctrl+A" in the plugin browser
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
      No marketplace declarations in this scope
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
