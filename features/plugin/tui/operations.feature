Feature: Plugin TUI operations

  The browser stays usable while one command runs, says above its hints what runs, and starts no second command.
  The scenarios hold a real installation while it owns the lock of the project scope, or the read that a toggle needs
  first. A result shows where the user is and never takes them to another page.

  Scenario: Closing during a marketplace change leaves its result in Messages
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the config bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Right Enter End Up" in the plugin browser
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the browser reports "❯ Enable autoupdate" and "‹ tools [project]" without reload
    When the user starts the marketplace command while its first read is pending
    Then the browser reports "Work continues after close. See Messages." and "Enabling autoupdate for tools…" without reload
    When the user presses "Ctrl+X" while the browser works and sees "Enabling autoupdate for tools…"
    Then the browser says "Enabling autoupdate for tools…" above its hints
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config bytes of the project scope are unchanged
    When the pending browser read finishes
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the browser reports "✓ Enabled autoupdate for tools." and "[project]" without reload
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | true       |

  Scenario: Users can move, search and read Info while an installation runs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    Then the browser says "Installing app…" above its hints
    When the user presses "Escape" while the browser works and sees "‹ app"
    When the user presses "Escape" while the browser works and sees "❯ ○ app (available)  @tools  [project]"
    When the user types "/" while the browser works and sees "❯ ⌕ Search plugins…"
    When the user types "li" while the browser works and sees "❯ ⌕ li"
    When the user presses "Enter" while the browser works and sees "❯ ○ lib (available)  @tools  [project]"
    Then the browser says "Installing app…" above its hints
    When the user presses "Enter" while the browser works and sees "‹ lib"
    When the user presses "Down" while the browser works and sees "❯ Info"
    When the user presses "Enter" while the browser works and sees "‹ Info"
    Then the browser says "Installing app…" above its hints
    When the user presses "Escape" while the browser works and sees "‹ lib"
    When the user presses "Escape" while the browser works and sees "❯ ○ lib (available)  @tools  [project]"
    When the user presses "Right" while the browser works and sees "No plugins installed. Install one from Browse."
    Then the browser says "Installing app…" above its hints
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ✓ Installed app.
      1\u20131 of 1   Changes applied. Reload now ^R
      """

  Scenario: A second action during an installation only says what still runs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
    Given the marketplace "spare" is added to the user scope
    Given the user has run "/claude:plugin install kit@spare --scope user"
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space Left Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user presses "Enter" while the browser works and sees "Still installing app. Wait for it to finish."
    When the user presses "Escape" while the browser works and sees "Installing app…"
    When the user presses "Escape" while the browser works and sees "❯ ○ app (available)  @tools  [project]"
    When the user presses "Down" while the browser works and sees "❯ ○ lib (available)  @tools  [project]"
    When the user presses "Enter" while the browser works and sees "❯ Install"
    When the user presses "Enter" while the browser works and sees "Still installing app. Wait for it to finish."
    Then the browser says "Still installing app. Wait for it to finish." above its hints
    When the user presses "Down" while the browser works and sees "Installing app…"
    Then the browser says "Installing app…" above its hints
    When the user presses "Ctrl+R" while the browser works and sees "Still installing app. Wait for it to finish."
    When the user presses "Escape" while the browser works and sees "Installing app…"
    When the user presses "Right" while the browser works and sees "❯ ◍ kit (disabled)  @spare  [user]"
    When the user presses "Space" while the browser works and sees "Still installing app. Wait for it to finish."
    When the user presses "Right" while the browser works and sees "Installing app…"
    When the user clicks "Changes applied. Reload now ^R" while the browser works and sees "Still installing app. Wait for it to finish."
    When the user presses "Right" while the browser works and sees "No pending changes."
    When the user presses "Enter" while the browser works and sees "Still installing app. Wait for it to finish."
    When the user presses "Right" while the browser works and sees "❯ ✓ Disabled kit.  [user]"
    When the user presses "Right" while the browser works and sees "❯ Autoapply"
    When both scopes' declarations and staged files are remembered
    When the user presses "Down" while the browser works and sees "❯ Import"
    When the user presses "Down" while the browser works and sees "❯ Reset"
    When the user presses "Down" while the browser works and sees "❯ Reload now"
    When the user presses "Enter" while the browser works and sees "Still installing app. Wait for it to finish."
    Then both scopes' declarations and staged files are unchanged
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      ❯ Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: A result never takes the page of a user who went elsewhere
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | cli  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user presses "Escape" while the browser works and sees "‹ app"
    When the user presses "Escape" while the browser works and sees "❯ ○ app (available)  @tools  [project]"
    When the user types "li" while the browser works and sees "❯ ⌕ li"
    When the user presses "Left" while the browser works and sees "❯ ⌕ li"
    Then the browser says "Installing app…" above its hints
    Then the search field shows "l|i"
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ○ cli (available)  @tools  [project]
      ○ lib (available)  @tools  [project]
      ✓ Installed app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the search field shows "l|i"
    Then the tab strip names "Messages (1)"

  Scenario: A result after closing waits for the next browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the pending browser read finishes
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @tools  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Left Left" in the plugin browser
    Then the tab strip names "Messages (1)"
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed app.  [project]
      /claude:plugin install app@tools --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """

  Scenario: An update ends by itself after the browser closes
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | github      | app        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install app@gits --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 2.0.0   |      |
    Given the user has run "/claude:plugin fetch app@gits --scope project"
    Given the git host holds its answer for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Updating app…"
    Then the git host is holding a request for "app"
    Then the browser says "Updating app…" above its hints
    When the user presses "Enter" while the browser works and sees "Still updating app. Wait for it to finish."
    When the user presses "Ctrl+X" while the browser works and sees "Updating app…"
    When the user presses "Escape" while the browser works and sees "‹ app"
    When the user presses "End" while the browser works and sees "❯ Info"
    When the user presses "Enter" while the browser works and sees "‹ Info"
    Then the browser says "Updating app…" above its hints
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 1.0.0   | true    |
    When the git host gives its answer for the plugin "app"
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Updated app: 1.0.0 → 2.0.0.  [project]
      /claude:plugin update app@gits --scope project
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | app@gits | 2.0.0   | true    |

  Scenario: Space changes a plugin without leaving the list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install app@extras --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down" in the plugin browser
    When the user presses "Space" while the read of the plugin is pending
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @extras  [project]
      ❯ ● lib (installed)  @tools  [project]
      Closing stops this change before it starts.
      Disabling lib…
      1\u20132 of 2
      """
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @extras  [project]
      ❯ ◍ lib (disabled)  @tools  [project]
      ✓ Disabled lib.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@extras | 1.0.0   | true    |
      | lib@tools  | 1.0.0   | false   |

  Scenario: A toggle lets the user go elsewhere
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@extras --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    When the user presses "Space" while the read of the plugin is pending
    When the user presses "Down" while the browser works and sees "❯ ● lib (installed)  @extras  [project]"
    When the user presses "Right" while the browser works and sees "❯ extras [project]"
    Then the browser says "Disabling app…" above its hints
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ❯ extras [project]
      1 available • 1 installed -- {home}/marketplaces/extras
      tools [project]
      1 available • 1 installed -- {home}/marketplaces/tools
      ✓ Disabled app.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ● lib (installed)  @extras  [project]
      1\u20132 of 2   Changes applied. Reload now ^R
      """

  Scenario: A plugin that cannot be read keeps its row and its state
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Down" in the plugin browser
    When the marketplace "tools" update source contains this manifest:
      """
      {
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ● app (installed)  @tools  [project]
      ❯ ● lib (installed)  @tools  [project]
      ⊘ Disable failed for lib [project]. Cannot inspect this plugin. See Messages.
      1\u20132 of 2
      """
    Then both scopes' declarations and staged files are unchanged
    Then the tab strip names "Messages (1)"
    When the user presses "Left Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Disable failed for lib [project]. Cannot inspect this plugin.
      A plugin operation has failed.
      ● tools [project] <no autoupdate>
      │ ⊘ lib (failed) {unparseable}
      Scope: [project]
      /claude:plugin disable lib@tools --scope project
      ❯ Retry
      Dismiss message
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ⊘ Disable failed for lib [project]. Cannot inspect this plugin.  [project]
      /claude:plugin disable lib@tools --scope project
      ⊘ Cannot read tools [project].
      1\u20131 of 1
      """
    Then both scopes' declarations and staged files are unchanged
    When the marketplace "tools" update source contains this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "tools" },
        "plugins": [
          { "name": "app", "source": "./plugins/app" },
          { "name": "lib", "source": "./plugins/lib" }
        ]
      }
      """
    When the user presses "Enter" in the plugin browser
    Then the message offers these actions:
      """
      Open plugin
      ❯ Retry
      Dismiss message
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Disabled lib.  [project]
      /claude:plugin disable lib@tools --scope project
      ⊘ Disable failed for lib [project]. Cannot inspect this plugin.  [project]
      /claude:plugin disable lib@tools --scope project
      ✓ Disabled lib.
      1\u20132 of 2   Changes applied. Reload now ^R
      """

  Scenario: Install works on a page whose marketplace left the scope meanwhile
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "extras" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install fmt@extras --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    When the user presses "Space" while the read of the plugin is pending
    When the user presses "Right" while the browser works and sees "❯ extras [project]"
    When the user presses "Enter" while the browser works and sees "❯ Browse plugins (1)"
    When the user presses "Enter" while the browser works and sees "❯ ○ fmt (available)  [project]"
    When the user presses "Enter" while the browser works and sees "❯ Install"
    When the user runs "/claude:plugin marketplace remove extras --scope project"
    Then the result lists these marketplaces:
      | name   | scope   | status  |
      | extras | project | removed |
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ‹ fmt
      Status:       ○ available
      Marketplace:  extras
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      ✓ Disabled app.
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · fmt
      ○ fmt@extras
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | false   |
      | fmt@extras | 1.0.0   | true    |

  Scenario: A browser that opens during an installation says what still runs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | bash | {"command": "until [ -e tool-may-end ]; do sleep 0.1; done"} |
      | Done. |      |                                                              |
    Given the user starts the prompt "Wait for the file" in pi's terminal, whose tool keeps running
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user presses "Ctrl+C" in the plugin browser
    When the user opens the plugin picker with "/claude:plugin browse" while an operation runs and sees "Installing app…"
    When the user presses "Down" while the browser works and sees "❯ ○ lib (available)  @tools  [project]"
    When the user presses "Enter" while the browser works and sees "❯ Install"
    When the user presses "Enter" while the browser works and sees "Still installing app. Wait for it to finish."
    When the user presses "Escape" while the browser works and sees "❯ ○ lib (available)  @tools  [project]"
    When the user presses "Left" while the browser works and sees "❯ Autoapply"
    When both scopes' declarations and staged files are remembered
    When the user presses "Down" while the browser works and sees "❯ Import"
    When the user presses "Down" while the browser works and sees "❯ Reset"
    When the user presses "Down" while the browser works and sees "❯ Reload now"
    When the user presses "Enter" while the browser works and sees "Still installing app. Wait for it to finish."
    Then both scopes' declarations and staged files are unchanged
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      ❯ Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ lib (available)  @tools  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the tab strip names "Messages (1)"
    When the user presses "Escape" in the plugin browser
    When the tool of the running prompt ends

  Scenario: A browser below another one knows what the other one started
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given another process holds the state lock of the project scope
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | bash | {"command": "until [ -e tool-may-end ]; do sleep 0.1; done"} |
      | Done. |      |                                                              |
    Given the user starts the prompt "Wait for the file" in pi's terminal, whose tool keeps running
    When the user runs "/claude:plugin browse", and its first read of the project scope is pending
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      ⊘ Install failed for app: lock held. See Messages.
      """
    When the other process releases the state lock of the project scope
    When the pending read finishes, and a browser opens on "❯ ○ app (available)  @tools  [project]"
    When the user presses "Down Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user presses "Ctrl+C" while the browser works and sees "❯ Install"
    When the user presses "Escape" while the browser works and sees "❯ ○ app (available)  @tools  [project]"
    Then the browser says "Installing lib…" above its hints
    When the user presses "Enter" while the browser works and sees "❯ Install"
    When the user presses "Enter" while the browser works and sees "Still installing lib. Wait for it to finish."
    When the pending browser read finishes
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      ✓ Installed lib.
      Changes applied. Reload now ^R
      """
    Then the tab strip names "Messages (2)"
    When the user presses "Escape Escape" in the plugin browser
    When the tool of the running prompt ends
