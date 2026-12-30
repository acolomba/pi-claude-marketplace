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
      Enable autoupdate
      Remove marketplace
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
      Enable autoupdate
      Remove marketplace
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
      Enable autoupdate
      Remove marketplace
      ✓ Marketplace tools is already up to date.
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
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
      Enable autoupdate
      Remove marketplace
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
      Enable autoupdate
      Remove marketplace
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
      ← → tabs · Esc close · ? help
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A successful automatic update warns about every omitted component
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lib@tools --scope user"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope user"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
      | lib  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has an output style
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
      | folder | CwdChanged   |         |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    When the user presses "Right Right Enter Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      Source:      {home}/marketplaces/tools
      Available:   2 plugins
      Installed:   app, lib
      Autoupdate:  on
      Browse plugins (2)
      ❯ Update marketplace
      Update plugins
      Reinstall plugins
      Disable autoupdate
      Remove marketplace
      """
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ ⚠ Content left out: app. Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0." and "❯ Update marketplace" with reload
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      ⚠ Content left out: app. Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0.
      app@tools [user]: 1.0.0 → 2.0.0. Content left out (unsupported component, unsupported hooks).
      lib@tools [user]: already up to date.
      Scope: [user]
      /claude:plugin marketplace update tools --scope user
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """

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
    Then the browser reports "✓ ⚠ Content left out: lib. Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0, lib 1.0.0 → 2.0.0. Also installed: extra@tools." and "❯ Update marketplace" with reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      ⚠ Content left out: lib. Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0, lib 1.0.0 → 2.0.0. Also installed: extra@tools.
      app@tools [user]: 1.0.0 → 2.0.0.
      extra@tools [user]: installed.
      lib@tools [user]: 1.0.0 → 2.0.0. Content left out (lsp).
      Scope: [user]
      /claude:plugin marketplace update tools --scope user
      ❯ Open marketplace
      Dismiss message
      Changes applied. Reload now ^R
      """

  @mcp
  Scenario: A marketplace update keeps staging and MCP warnings in Messages
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin marketplace autoupdate tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the published plugin "app" of the marketplace "tools" has an agent "helper" that sets a color
    Given the published plugin "app" of the marketplace "tools" declares the mcp server "app-server"
    Given the mcp-adapter.json file of the project scope holds a comment
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the browser reports "✓ Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0." and "❯ Update marketplace" with reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0.
      app@tools [project]: 1.0.0 → 2.0.0 (requires pi-subagents).
      Plugin "app" [project] updated; 2 staging warnings.
      [helper] tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before Pi's built-in MCP has listed the server's tools still fails
      [helper] dropped fields: color
      MCP config comments removed.
      The project-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.
      Scope: [project]
      /claude:plugin marketplace update tools --scope project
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
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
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
    When the user presses "Escape Ctrl+A Enter Enter" in the plugin browser
    Then the browser reports "✓ The marketplaces of both scopes are already up to date." and "❯ Update marketplaces" without reload
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |


  Scenario: Updating the marketplaces of both scopes
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update marketplaces
      Scope
      ❯ All
      Project
      User
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter update
      Esc back · ? help
      """
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      ✓ Updated 2 marketplaces: tools [project], tools [user]. Already up to date: beta.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Updating the marketplaces of one scope leaves the other alone
    Given the marketplace "beta" is published as a dir source
    Given the marketplace "beta" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Update marketplaces
      Scope
      ❯ All
      Project
      User
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter update
      Esc back · ? help
      """
    When the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    When the user presses "Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Marketplace actions
      ❯ Update marketplaces
      Autoupdate
      ✓ Updated 1 marketplace: tools [user]. Already up to date: beta.
      """
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "/claude:plugin marketplace update --scope user" and "tools [user]: updated." without reload
    Then the config and installation record bytes of the project scope are unchanged
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice


  Scenario: One marketplace that cannot be reached does not stop the others
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "ghm" is published as a url source
    Given the marketplace "ghm" offers these plugins:
      | name | version |
      | one  | 1.0.0   |
    Given the marketplace "ghm" is added to the user scope
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "ghm" offers these plugins:
      | name | version |
      | one  | 2.0.0   |
    Given the git host answers 500 for the marketplace "ghm"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the browser reports "⊘ Update marketplace failed for ghm: network error. See Messages." and "❯ Update marketplace" without reload
    When the user presses "Escape Ctrl+A Enter Enter" in the plugin browser
    Then the browser reports "⊘ Updated 1 marketplace: tools. Failed: ghm. See Messages." and "❯ Update marketplaces" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "ghm [user]: network error." and "500 on https://" without reload
    When the git host serves the marketplace "ghm" again
    When the user presses "Enter" in the plugin browser
    Then the browser reports "❯ ✓ Updated marketplace ghm." and "Updated 1 marketplace: tools." without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "/claude:plugin marketplace update ghm --scope user" and "❯ Open marketplace" without reload

  Scenario: A kept download says that the marketplace was not updated
    Given pi runs with the environment variable "CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE" set to "1"
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
      | new  | 1.0.0   |
    Given the git host drops the connection for the marketplace "tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the browser reports "⊘ Marketplace tools was not updated: network unreachable. See Messages." and "Browse plugins (1)" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Marketplace remote unreachable, keeping existing clone" and "❯ Retry" without reload
    When the git host serves the marketplace "tools" again
    When the user presses "Enter Enter" in the plugin browser
    Then the browser reports "Updated marketplace tools." and "❯ Open marketplace" without reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Available:   2 plugins" and "❯ Browse plugins (2)" without reload

  Scenario: Retry of several marketplaces goes on after the browser closes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "ghm" is published as a url source
    Given the marketplace "ghm" offers these plugins:
      | name | version |
      | one  | 1.0.0   |
    Given the marketplace "ghm" is added to the user scope
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "ghm" offers these plugins:
      | name | version |
      | one  | 2.0.0   |
      | two  | 1.0.0   |
    Given the marketplace "ghn" is published as a url source
    Given the marketplace "ghn" offers these plugins:
      | name | version |
      | six  | 1.0.0   |
    Given the marketplace "ghn" is added to the user scope
    Given the marketplace "ghn" offers these plugins:
      | name | version |
      | six  | 2.0.0   |
      | new  | 1.0.0   |
    Given the git host answers 500 for the marketplace "ghm"
    Given the git host answers 500 for the marketplace "ghn"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Enter Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Updated 1 marketplace: tools. Failed: ghm, ghn. See Messages."
    When the git host serves the marketplace "ghm" again
    When the git host serves the marketplace "ghn" again
    When the git host holds its answer for the marketplace "ghm"
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    When the user presses "Enter", which reads the lists and then says "Updating marketplaces…"
    Then the git host is holding a request for "ghm"
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the git host gives its answer for the marketplace "ghm"
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the browser reports "new (available)  @ghn" and "two (available)  @ghm" without reload
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated 2 marketplaces: ghm, ghn.  [user]
      /claude:plugin marketplace update ghm --scope user  +1 more
      ⊘ Updated 1 marketplace: tools. Failed: ghm, ghn.  [project] [user]
      /claude:plugin marketplace update
      1\u20132 of 2
      """

  Scenario: A marketplace that another terminal removes during an update is named
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "gone" is published as a dir source
    Given the marketplace "gone" is added to the user scope
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the git host holds its answer for the marketplace "tools"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Enter" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Updating marketplaces…"
    Then the git host is holding a request for "tools"
    When the user presses "Escape" while the browser works and sees "Updating marketplaces…"
    When the user presses "Escape" while the browser works and sees "Updating marketplaces…"
    When the user presses "Left" while the browser works and sees "Updating marketplaces…"
    When the user presses "Left" while the browser works and sees "Updating marketplaces…"
    When the user has run "/claude:plugin marketplace remove gone --scope user"
    When the git host gives its answer for the marketplace "tools"
    Then the plugin browser waits until it says "✓ Updated 1 marketplace: tools. No longer added: gone."
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ✓ Updated 1 marketplace: tools. No longer added: gone.
      1\u20131 of 1
      """
    When the user presses "Right Right Enter" in the plugin browser
    When the user has run "/claude:plugin marketplace remove tools --scope project"
    When the user presses "Down Enter" in the plugin browser
    Then the browser reports "⊘ Marketplace tools is no longer added." and "No marketplaces." without reload
    When the user presses "Left Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Marketplace tools is no longer added.
      Scope: [project]
      /claude:plugin marketplace update tools --scope project
      ❯ Dismiss message
      """

  Scenario: Retry leaves a replacement marketplace alone
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given a second marketplace declaring the name "tools" is ready to add from "other/tools"
    Given another process holds the state lock of the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter Down Enter" in the plugin browser
    Then the browser reports "⊘ Update marketplace failed for tools: lock held. See Messages." and "❯ Update marketplace" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "Another pi-claude-marketplace operation is in progress" and "❯ Retry" without reload
    When the other process releases the state lock of the user scope
    When the user has run "/claude:plugin marketplace remove tools --scope user"
    When the user has run "/claude:plugin marketplace add {home}/marketplaces/other/tools --scope user"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Nothing left to retry." and "Update marketplace failed for tools" without reload

  Scenario: A refused update of all marketplaces names the reset and the untouched record
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Ctrl+A Enter" in the plugin browser
    When the installation record of the project scope is rewritten as release "0.23.0" wrote it
    When the user presses "Enter" in the plugin browser
    Then the browser reports "⊘ See Messages. project scope refused:" and "❯ Update marketplaces" without reload
    When the user presses "Escape Left Left Left Left Enter" in the plugin browser
    Then the browser reports "/claude:plugin reset --scope project --keep-data" and "tools [project]: not started." without reload
