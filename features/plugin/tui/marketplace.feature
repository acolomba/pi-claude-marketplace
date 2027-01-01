Feature: Plugin TUI marketplace

  The page of a marketplace shows what the typed commands act on. Local and Base
  can both declare a marketplace. The Local entry replaces Base and uses the
  marketplace default when it omits autoupdate.

  Scenario: A Local declaration without autoupdate uses the marketplace default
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
      Autoupdate:  off (default)
      ❯ Browse plugins (1)
      Update marketplace
      Enable autoupdate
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

  Scenario: An undeclared marketplace names the plugin that keeps it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins with dependencies:
      | name | version | dependencies |
      | top  | 1.0.0   | lib@tools    |
    Given the marketplace "spare" allows dependencies on the marketplace "tools"
    Given the marketplace "spare" is added to the project scope
    Given the user has run "/claude:plugin install top@spare --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter End Enter" in the plugin browser
    When the user presses "Right Enter" in the plugin browser
    Then the browser reports "✓ Removed the declaration of tools and uninstalled app." and "It stays listed while top@spare needs lib@tools." with reload
    Then the result of the browser disappears without input
    Then the browser reports "Kept because top@spare needs lib@tools." and "❯ Remove marketplace" with reload
    When the user presses "Escape Left Left Left Left Ctrl+L Right Enter" in the plugin browser
    Then the tab strip names "Messages"
    When the user presses "Right Right Right Right Down Enter" in the plugin browser
    Then the browser reports "‹ tools [project]" and "Kept because top@spare needs lib@tools." with reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   lib
      Autoupdate:  off
      No configuration declares this marketplace.
      Kept because top@spare needs lib@tools.
      ❯ Browse plugins (2)
      Update marketplace
      Update plugins
      Reinstall plugins
      Remove marketplace
      Changes applied. Reload now ^R
      """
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

  @mcp
  Scenario: One session fills an empty browser and empties it again
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" offers these plugins with descriptions:
      | name            | version | description                      |
      | frontend-design | 1.0.0   | Design and implement interfaces. |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the stub mcp server "stub"
    Given the browser terminal uses the active mcp implementation
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser has no search field
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "✓ Added marketplace claude-plugins-official." and "❯ ○ frontend-design (available)" without reload
    When the user presses "Right Right Ctrl+N" in the plugin browser
    When the user types "../home/marketplaces/tols" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "⊘ Add marketplace failed: source missing. See Messages." and "❯ Source: ../home/marketplaces/tols" without reload
    When the user presses "Alt+Backspace" in the source field
    When the user types "tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Added marketplace tools." and "❯ tools [user]" without reload
    When the user presses "Left Left Enter Enter Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "Components: Skills, MCP servers" with reload
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    When the published plugin "app" of the marketplace "tools" has the skill "extra" described as "Another skill" with this body:
      """
      New in 2.0.0.
      """
    When the user presses "Escape Right Right End Enter End Up Enter" in the plugin browser
    Then the browser reports "✓ Enabled autoupdate for tools." and "❯ Disable autoupdate" with reload
    When the user presses "Home Down Enter" in the plugin browser
    Then the browser reports "✓ Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0." and "❯ Update marketplace" with reload
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-extra"
    Then the running pi can call the stub mcp server of app
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right" in the plugin browser
    When the user types "tools" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ tools [user]
      1 available • 1 installed -- ../home/marketplaces/tools
      1\u20131 of 1
      """
    When the user presses "Enter End Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No marketplaces match \u201ctools\u201d. Esc clears the search.
      ✓ Removed marketplace tools and uninstalled app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Enter End Enter" in the plugin browser
    Then the removal question highlights "Cancel"
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser has no search field
    Then the plugin browser shows these controls:
      """
      ❯ Add marketplace ^N   Bootstrap ^B
      """
    Then the plugin browser shows these rows:
      """
      No marketplaces. Add one or run Bootstrap.
      ✓ Removed marketplace claude-plugins-official.
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has no skill "app-extra"
    Then the running pi has no skill "app-skill"
    Then the running pi offers no mcp servers
    Then the user scope holds no marketplace record
    Then the user scope has no installed plugins
    Then the project scope holds no marketplace record
    Then the project scope has no browser installation record
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the "claude-plugins.local.json" file of the project scope does not exist

  Scenario: A resize keeps the marked action of a marketplace
    Given the git repository "zed" holds these plugins:
      | name | version | path |
      | zed  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | zed  | github      | zed        | false  |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" has the stored url source "https://example.test/teams/marketplaces/development-tools/marketplace.json" in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Right Right Enter End Up" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source: https://example.test/teams/marketplaces/developm…
      Available: 2 plugins · Installed: app · Autoupdate: off
      Browse plugins (2)
      Info
      Update marketplace
      Update plugins
      Fetch plugins
      Reinstall plugins
      ❯ Enable autoupdate
      Remove marketplace
      """
    When the user resizes pi's terminal to 100 columns and 32 rows
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      https://example.test/teams/marketplaces/development-tools/marketplace.json
      Available:   2 plugins
      Installed:   app
      Autoupdate:  off
      Browse plugins (2)
      Update marketplace
      Update plugins
      Fetch plugins
      Reinstall plugins
      ❯ Enable autoupdate
      Remove marketplace
      """
    When the user resizes pi's terminal to 59 columns and 20 rows
    Then the browser shows the resize message for 59 columns and 20 rows
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin browser marks the row "Enable autoupdate"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source: https://example.test/teams/marketplaces/developm…
      Available: 2 plugins · Installed: app · Autoupdate: on
      Browse plugins (2)
      Info
      Update marketplace
      Update plugins
      Fetch plugins
      Reinstall plugins
      ❯ Disable autoupdate
      Remove marketplace
      ✓ Enabled autoupdate for tools.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A resize keeps the action under a marketplace form and safely leaves Info
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the marketplace "tools" has the stored url source "https://example.test/teams/marketplaces/development-tools/marketplace.json" in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Right Right Enter End Up Enter" in the plugin browser
    When the user resizes pi's terminal to 100 columns and 20 rows
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Enable autoupdate"
    When the user presses "Enter" in the plugin browser
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Enable autoupdate"
    When the user presses "Home Down Enter" in the plugin browser
    When the user resizes pi's terminal to 100 columns and 20 rows
    When the user presses "Escape" in the plugin browser
    Then the plugin browser marks the row "Browse plugins (1)"
