Feature: Plugin TUI install

  An install runs once after confirmation and leaves both scopes unchanged on cancellation.
  Local marketplaces provide skills and an MCP server for an isolated Pi session. A loopback https git host serves a
  plugin that was not fetched yet, and logs the requests that Pi makes.

  Scenario: Add a local marketplace and install through a resized browser
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name                                | version |
      | formatter-with-a-long-readable-name | 1.0.0   |
      | lint                                | 2.0.0   |
    Given the marketplace "user-tools" is published as a dir source
    Given the marketplace "user-tools" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the browser terminal loads the plugin registry probe
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/extras --scope project" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● extras [project] (added)
      """
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name   | source                     |
      | extras | {home}/marketplaces/extras |
    When the user installs "lint@extras" version "2.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ formatter-with-a-long-readable-name  @extras  [project]
      ❯ ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Up" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ formatter-with-a-long-readable-name  @extras  [project]
      ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ○ available
      Marketplace:  extras
      Version:      2.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · lint
      ○ lint@extras
      Status: available · Version: 2.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed lint.
      Changes applied. Reload now ^R
      """
    Then the git host receives no request
    Then the installation record of the project scope holds these plugins:
      | id          | version | enabled |
      | lint@extras | 2.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id          |
      | lint@extras |
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the staged skills directory of the project scope holds these files:
      | file                | text |
      | lint-skill/         |      |
      | lint-skill/SKILL.md | ---\nname: lint-skill\ndescription: A skill of lint 2.0.0.\npi-claude-marketplace: {"names":["lint:lint-skill","lint-skill"],"pluginRoot":"{home}/marketplaces/extras/plugins/lint","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/extras/lint"}\n---\n\nVersion 2.0.0.\n |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lint@extras [project]
      Version: 2.0.0
      Status: installed
      No description provided.
      Skills · supported
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lint (installed)  @extras  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then pi's terminal shows this result of the command:
      """
      ● extras [project]
        ● lint v2.0.0 (installed)

      ● user-tools [user]

      Plugin list: 1 success
      """
    Then the plugin picker is closed without a duplicate notice
    Then the browser and typed installations match before and after reload

  Scenario: Repeated confirmation installs the plugin once
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name                                | version |
      | formatter-with-a-long-readable-name | 1.0.0   |
      | lint                                | 2.0.0   |
    Given the marketplace "user-tools" is published as a dir source
    Given the marketplace "user-tools" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the marketplace "extras" is added to the project scope
    Given pi traces plugin picker file operations
    Given the browser terminal loads the plugin registry probe
    When the user installs "lint@extras" version "2.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ formatter-with-a-long-readable-name  @extras  [project]
      ❯ ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Up" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ formatter-with-a-long-readable-name  @extras  [project]
      ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ○ available
      Marketplace:  extras
      Version:      2.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · lint
      ○ lint@extras
      Status: available · Version: 2.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user confirms "Install" twice in one burst in the plugin picker
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed lint.
      Changes applied. Reload now ^R
      """
    Then the git host receives no request
    Then the installation record of the project scope holds these plugins:
      | id          | version | enabled |
      | lint@extras | 2.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id          |
      | lint@extras |
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the staged skills directory of the project scope holds these files:
      | file                | text |
      | lint-skill/         |      |
      | lint-skill/SKILL.md | ---\nname: lint-skill\ndescription: A skill of lint 2.0.0.\npi-claude-marketplace: {"names":["lint:lint-skill","lint-skill"],"pluginRoot":"{home}/marketplaces/extras/plugins/lint","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/extras/lint"}\n---\n\nVersion 2.0.0.\n |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● lint@extras [project]
      Version: 2.0.0
      Status: installed
      No description provided.
      Skills · supported
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lint (installed)  @extras  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then pi's terminal shows this result of the command:
      """
      ● extras [project]
        ● lint v2.0.0 (installed)

      ● user-tools [user]

      Plugin list: 1 success
      """
    Then the plugin picker is closed without a duplicate notice
    Then the browser and typed installations match before and after reload
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: Cancelling at the install form leaves both scopes unchanged
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0 |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Home Right Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ○ available
      Marketplace:  extras
      Version:      2.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

  @mcp
  Scenario: An installed server is available through the active MCP implementation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the stub mcp server "stub"
    Given the marketplace "tools" is added to the user scope
    Given the browser terminal uses the active mcp implementation
    When the user installs "app@tools" version "1.0.0" in the user scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills, MCP servers
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      MCP servers · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Installed components: Skills, MCP servers
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in Project scope
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the browser saves the stub server for the active mcp implementation
    Then the browser and typed installations match before and after reload

  Scenario: Closing during installation lets the real command finish once
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the pending browser read finishes
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: Installing a remote plugin downloads it first
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      ❯ Install
      Fetch
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · ghp
      ◌ ghp@gits
      Status: remote · Version: unknown
      Compatibility unknown until the source is fetched.
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    Then the git host receives no request
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ● installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Fetch
      ❯ Info
      ✓ Installed ghp.
      Changes applied. Reload now ^R
      """
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed ghp.
      Scope: [project]
      /claude:plugin install ghp@gits --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | ghp-skill |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id       |
      | ghp@gits |
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | ghp@gits | 1.0.0   | true    |

  @mcp
  Scenario: A download that finds a broken plugin installs nothing
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" adds this file ".claude-plugin/plugin.json" to the plugin "ghp":
      """
      {"name": "ghp", "version": "1.0.0", "mcpServers": {"broken": {"type": "bogus"}}}
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ⊘ ghp@gits [project]
      Version: 1.0.0
      Status: unavailable
      No description provided.
      Skills · supported
      ⊘ malformed mcp
      Partial cannot override this unavailable result.
      ⊘ This plugin is unavailable and cannot be installed.
      """
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ⊘ unavailable
      Marketplace:  gits
      Version:      1.0.0
      malformed mcp
      Components: Skills
      ❯ Fetch
      Info
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Cancel stops an install while it downloads
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds the response body for the plugin "ghp"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Fetching ghp…   Cancel ^X"
    Then the browser says "Fetching ghp…   Cancel ^X" above its hints
    Then the git host is holding a request for "ghp"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the git host sees the request for "ghp" end early
    Then the plugin browser waits until it says "⊘ Install canceled for ghp. See Messages."
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ◌ remote
      Marketplace:  gits
      Version:      unknown
      ❯ Install
      Fetch
      Info
      ⊘ Install canceled for ghp. See Messages.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Install canceled for ghp.
      Scope: [project]
      /claude:plugin install ghp@gits --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
