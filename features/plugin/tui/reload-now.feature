Feature: Plugin TUI reload now

  Reload now makes Pi load what the browser changed, with no typed command and no restart.
  The scenarios install local plugins in a real Pi terminal and ask that Pi which skills it has. One of them reloads
  while a prompt runs, which Pi cannot do. The last two take plugins to skills that work, one from a git repository
  and two that the user checked.

  Scenario: Reload now activates the plugin that the browser installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "app-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"

  Scenario: A click on the reload notice reloads Pi
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the browser terminal loads the plugin registry probe
    Given the running pi has the skill "app-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ✓ Disabled app.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user clicks "Changes applied. Reload now ^R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has no skill "app-skill"

  Scenario: Settings offers Reload now when nothing has changed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "app-skill"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left" in the plugin browser
    Then the plugin browser has no search field
    Then the plugin browser shows these rows:
      """
      ❯ Autoapply
      Effective: Off · default
      Import
      Add marketplaces and plugins from Claude Code
      Reset
      Preview a rebuild from the existing configuration
      Reload now
      Reload Pi even when no plugin changes are pending
      Help
      Keys, plugin states and the command reference
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Enter select
      ← → tabs · Esc close · ? help
      """
    When the user presses "Ctrl+R" in the plugin browser, which changes nothing
    When the user types "app" in the plugin browser, which changes nothing
    When the user presses "Right" in the plugin browser
    Then the search field keeps "Search plugins…"
    When the user presses "Shift+Tab" in the plugin browser
    Then the plugin browser marks the row "Autoapply"
    When the user presses "Down" in the plugin browser
    Then the plugin browser marks the row "Import"
    When the user presses "Down" in the plugin browser
    Then the plugin browser marks the row "Reset"
    When the user presses "Down" in the plugin browser
    Then the plugin browser marks the row "Reload now"
    When the user presses "Enter" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged
    Then the running pi has the skill "app-skill"

  Scenario: A refused reload keeps the notice and says what to do
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given pi runs with the scripted model
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | bash | {"command": "until [ -e tool-may-end ]; do sleep 0.1; done"} |
      | Done. |      |                                                              |
    Given the user starts the prompt "Wait for the file" in pi's terminal, whose tool keeps running
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Enter" in the plugin browser
    When the user presses "Ctrl+R" in the plugin browser, which pi refuses with this message:
      """
      The session is busy, so plugins were not reloaded. Wait until it is idle, then use Reload now or /reload.
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    When the tool of the running prompt ends
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """

  Scenario: A remote plugin works after Fetch, Install and Reload now
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "ghp-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ○ available
      Marketplace:  gits
      Version:      1.0.0
      Components: Skills
      Install
      ❯ Fetch
      Info
      ✓ Fetched ghp.
      """
    Then the git host receives these requests:
      | method | path                                            | status |
      | GET    | /acme/ghp.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
      | POST   | /acme/ghp.git/git-upload-pack                   | 200    |
    When the user presses "Up Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ● installed
      Marketplace:  gits
      Scope:        project
      Version:      1.0.0
      Components: Skills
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
    When the user presses "Escape Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed ghp.  [project]
      /claude:plugin install ghp@gits --scope project
      ✓ Fetched ghp.  [project]
      /claude:plugin fetch ghp@gits --scope project
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "ghp-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """

  Scenario: Several plugins work after a search, an install and Reload now
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the browser terminal loads the plugin registry probe
    Given the running pi has no skill "app-skill"
    Given the running pi has no skill "kit-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space" in the plugin browser
    When the user types "kit" in the plugin browser
    When the user presses "Enter Space" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ○ kit (available)  @extras  [user]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 (1 hidden) · Enter details · type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      """
    When the user presses "Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Selected plugins
      ❯ ○ app@tools
      ○ kit@extras
      1\u20132 of 2
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins match \u201ckit\u201d. Esc clears the search.
      ✓ Installed 2 plugins.
      Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"
    Then the running pi has the skill "kit-skill"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      """
    Then the plugin browser shows these hints:
      """
      Ctrl+F filters
      ← → tabs · Esc close · ? help
      """
    When the user presses "Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """

  Scenario: Four operations in one browser need one Reload now
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | kit  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install kit@tools --scope project"
    Given the plugin "app@tools" has written the file "notes.txt" with the text "Notes of app" to its data directory in the project scope
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 2.0.0   |              |
      | kit  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the skill "extra" described as "Another skill" with this body:
      """
      New in 2.0.0.
      """
    Given the browser terminal loads the plugin registry probe
    Given the running pi has the skill "app-skill"
    Given the running pi has the skill "kit-skill"
    Given the running pi has the skill "lib-skill"
    Given the running pi has no skill "app-extra"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Components: Skills
      Disable plugin
      ❯ Update now
      Reinstall
      Uninstall
      Info
      ✓ Updated app: 1.0.0 → 2.0.0.
      Changes applied. Reload now ^R
      """
    When the user presses "Down Enter Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Components: Skills
      Disable plugin
      Update now
      ❯ Reinstall
      Uninstall
      Info
      ✓ Reinstalled app. Data kept.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Down Enter End Up Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall kit?
      Project / Base · kit
      Applies to this repository. User installations are unchanged.
      Delete saved plugin data, also of the unused dependencies.
      Will uninstall:
      kit@tools
      lib@tools (unused dependency)
      Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from
      both Base and Local.
      Reload after removal to update the active session.
      Cancel    Uninstall
      Changes applied. Reload now ^R
      """
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ✓ Uninstalled kit. Pruned: lib@tools.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+A End Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Plugin actions
      Update plugins
      Reinstall plugins
      ❯ Prune unused dependencies
      ✓ No unused dependencies to prune.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ No unused dependencies to prune.  [project]
      /claude:plugin prune --scope project
      ✓ Uninstalled kit. Pruned: lib@tools.  [project]
      /claude:plugin uninstall kit@tools --scope project --prune
      ✓ Reinstalled app. Data kept.  [project]
      /claude:plugin reinstall app@tools --scope project --keep-data
      ✓ Updated app: 1.0.0 → 2.0.0.  [project]
      /claude:plugin update app@tools --scope project
      1\u20134 of 4   Changes applied. Reload now ^R
      """
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"
    Then the running pi has the skill "app-extra"
    Then the running pi has no skill "kit-skill"
    Then the running pi has no skill "lib-skill"
    Then the reinstall has kept the file "notes.txt" with the text "Notes of app" of "app@tools" in the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No messages. Operation results appear here.
      """
