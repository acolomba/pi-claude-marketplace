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
      ❯ [x] ○ app (available)  @tools  [user]
        [ ] ○ more (available)  @tools  [user]
        [ ] ○ new (available)  @tools  [user]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 1 · Enter details · type to search
      ← → tabs · Esc close
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A marketplace update names what happened to its plugins
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lib@tools --scope user"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name  | version | dependencies |
      | app   | 2.0.0   | extra        |
      | lib   | 2.0.0   |              |
      | extra | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".lsp.json" with this text:
      """
      {"go": {"command": "gopls", "extensionToLanguage": {".go": "go"}}}
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the browser reports "✓ Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0, lib 1.0.0 → 2.0.0. Content left out: lib. Also installed: extra@tools." and "❯ Update marketplace" with reload
    When the user presses "Escape Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0, lib 1.0.0 → 2.0.0. Content left out: lib. Also installed: extra@tools.
      app@tools [user]: 1.0.0 → 2.0.0.
      extra@tools [user]: installed.
      lib@tools [user]: 1.0.0 → 2.0.0. Content left out (lsp).
      Scope: [user]
      /claude:plugin marketplace update tools --scope user
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: A marketplace update ends by itself after the browser closes
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the git host holds its answer for the marketplace "tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Updating marketplace tools…"
    Then the git host is holding a request for "tools"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the git host gives its answer for the marketplace "tools"
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0.  [user]
      /claude:plugin marketplace update tools --scope user
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |

  Scenario: A marketplace update names the plugins that stayed behind
    Given the git repository "far" holds these plugins:
      | name | version | path |
      | far  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.0.0   |              |
      | top  | 1.0.0   | lib@^1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | far  | github      | far        | false  |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install top@tools --scope user"
    Given the user has run "/claude:plugin install far@tools --scope user"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 2.0.0   |              |
      | top  | 1.0.0   | lib@^1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | far  | github      | far        | false  |
    Given the git repository "far" holds these plugins:
      | name | version | path |
      | far  | 2.0.0   |      |
    Given the git host answers 404 for the plugin "far"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the browser reports "⊘ Updated marketplace tools. Plugins held: lib. Plugins failed: far. See Messages." and "❯ Update marketplace" without reload
    When the user presses "Escape Right Enter" in the plugin browser
    Then the browser reports "lib@tools [user]: stays installed." and "❯ Retry" without reload
    When the git host serves the plugin "far" again
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ ⊘ Updated marketplace tools. Plugins updated: far 1.0.0 → 2.0.0. Plugins held: lib." and "Plugins failed: far." with reload

  Scenario: An update that finds nothing new asks for no reload
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the browser reports "✓ Marketplace tools is already up to date." and "❯ Update marketplace" without reload
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
