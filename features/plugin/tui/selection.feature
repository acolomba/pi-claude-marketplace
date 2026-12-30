Feature: Plugin TUI selection

  A box stands before each plugin that the browser can install, and `i` installs the checked ones.

  Scenario: Removing the last selected plugin leaves no install action
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user types "app" in the plugin browser
    When the user presses "Down Space Down Space i Up Up Space Down Enter" in the plugin browser
    Then the plugin browser marks the row "○ app@tools"
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Selected plugins
      ❯ ○ app@extras
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ○ app@extras
      Status: available · Version: 2.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: (x) Project (this repository)  ( ) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Selected plugins (1)
      Install 1 plugin
      """
    When the user presses "Enter Space" in the plugin browser
    Then the search field keeps "app"
    Then the plugin browser shows these boxes:
      """
        [ ] ○ app (available)  @extras  [user]
      ❯ [ ] ○ app (available)  @tools  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · Enter details · type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "Install"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A box stands before each plugin that can be installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | app       | 1.0.0   |
      | formatter | 1.0.0   |
      | lib-02    | 1.0.0   |
      | lint      | 1.0.0   |
    Given the published plugin "formatter" of the marketplace "tools" has an output style
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0" },
          { "name": "formatter", "source": "./plugins/formatter", "version": "1.0.0" },
          { "name": "lib", "source": { "source": "github", "repo": "example/lib" } },
          { "name": "lib-02", "source": "./plugins/lib-02", "version": "1.0.0" },
          { "name": "lint", "source": "./plugins/lint", "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" no longer holds the files of the plugin "lib-02"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Ctrl+F Space Down Down Space Escape" in the plugin browser
    Then the plugin browser shows these boxes:
      """
            ● app (installed)  @tools  [project]
      ❯ [ ] ⊖ formatter (partially-available)  @tools  [project]
        [ ] ◌ lib (remote)  @tools  [project]
            ⊘ lib-02 (unavailable)  @tools  [project]
        [ ] ○ lint (available)  @tools  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser marks the row "[x] ⊖ formatter (partially-available)  @tools  [project]"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Down Down" in the plugin browser
    When the user presses "Space" in the plugin browser, which changes nothing
    Then the plugin browser marks the row "⊘ lib-02 (unavailable)  @tools  [project]"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right Right Enter End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      Source:      {home}/marketplaces/tools
      Available:   5 plugins
      Installed:   app
      Autoupdate:  off
      Browse plugins (5)
      Update marketplace
      Update plugins
      Fetch plugins
      Reinstall plugins
      Enable autoupdate
      ❯ Remove marketplace
      """
    When the user presses "Home" in the plugin browser
    Then the plugin browser marks the row "Browse plugins (5)"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯     ● app (installed)  [project]
        [x] ⊖ formatter (partially-available)  [project]
        [ ] ◌ lib (remote)  [project]
            ⊘ lib-02 (unavailable)  [project]
        [ ] ○ lint (available)  [project]
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: A click on the box checks a plugin and a click on its name marks it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space" in the plugin browser
    When the user clicks "[ ]" in the plugin browser
    Then the plugin browser shows these boxes:
      """
        [x] ○ app (available)  @tools  [project]
      ❯ [x] ○ lint (available)  @tools  [project]
      """
    When the user clicks "app" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ○ app (available)  @tools  [project]
        [x] ○ lint (available)  @tools  [project]
      """
    When the user clicks "app" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Checked plugins stay checked behind a search, a filter and another tab
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | old  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install old@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space" in the plugin browser
    When the user types "kit" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "[x] ○ kit (available)  @tools  [project]"
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 (1 hidden) · Enter details · type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "Escape Ctrl+F Down Space Escape" in the plugin browser
    Then the plugin browser shows these hints:
      """
      i install 2 (2 hidden) · Ctrl+F filters
      ← → tabs · Esc close · ? help
      """
    When the user presses "Ctrl+F Down Space Escape Right Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ old
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Components: Skills
      ❯ Enable plugin
      Update now
      Uninstall
      Info
      ✓ Disabled old.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Left" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ○ app (available)  @tools  [project]
        [x] ○ kit (available)  @tools  [project]
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A search without matches still offers the checked plugins
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space" in the plugin browser
    When the user types "zzzi" in the plugin browser
    Then the search field shows "zzzi|"
    Then the plugin browser shows these hints:
      """
      Type to search · ← → caret
      Esc clear
      """
    When the user types "\u0008" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins match \u201czzz\u201d. Esc clears the search.
      """
    Then the plugin browser shows these hints:
      """
      i install 1 (1 hidden) · type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (1)
      ❯ Install 1 plugin
      """
    When the user presses "Escape Escape Ctrl+F Down Space Escape" in the plugin browser
    Then the plugin browser shows these hints:
      """
      i install 1 (1 hidden) · Ctrl+F filters
      ← → tabs · Esc close · ? help
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The page of a marketplace installs only its own plugins
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right Right Down Enter Enter" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ○ app (available)  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 1 · Enter details · type to search
      Esc back · ? help
      """
    When the user presses "i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (1)
      ❯ Install 1 plugin
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: A plugin that turns out unavailable is no longer checked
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
      | ghp  | github      | ghp        | true   |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ ghp
      Status:       ⊘ unavailable
      Marketplace:  gits
      Version:      1.0.0
      malformed mcp
      Components: Skills
      ❯ Info
      ✓ Fetched ghp.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Ctrl+F Down Down Space Escape" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ○ app (available)  @tools  [project]
            ⊘ ghp (unavailable)  @gits  [project]
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Plugins of a removed marketplace are no longer checked
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the git host answers 404 for the plugin "ghp"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Enter Down Enter" in the plugin browser
    Then the plugin browser marks the row "Fetch"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these boxes:
      """
        [x] ○ app (available)  @gits  [project]
        [x] ○ fmt (available)  @extras  [project]
      ❯ [ ] ◌ ghp (remote)  @gits  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · i install 2 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user runs "/claude:plugin marketplace remove extras --scope project"
    Then the result lists these marketplaces:
      | name   | scope   | status  |
      | extras | project | removed |
    When the git host serves the plugin "ghp" again
    When the user presses "Enter Down Enter Escape" in the plugin browser
    Then the plugin browser shows these boxes:
      """
        [x] ○ app (available)  @gits  [project]
      ❯ [ ] ○ ghp (available)  @gits  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/extras --scope project"
    Then the result lists these marketplaces:
      | name   | scope   | status |
      | extras | project | added  |
    When the user presses "Enter Down Enter Escape" in the plugin browser
    Then the plugin browser shows these boxes:
      """
        [x] ○ app (available)  @gits  [project]
        [ ] ○ fmt (available)  @extras  [project]
      ❯ [ ] ○ ghp (available)  @gits  [project]
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A plugin installed into the other scope is no longer checked
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | fmt  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 3 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right Right Down Enter Enter Enter Enter" in the plugin browser
    When the user presses "Home Left End Enter" in the plugin browser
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
      Install in User scope
      ❯ Info
      ✓ Installed app in Project scope.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape Escape Left Left" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ○ fmt (available)  @extras  [user]
        [x] ○ kit (available)  @extras  [user]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    When the user presses "i Home Left End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed 2 plugins in Project scope.
      Changes applied. Reload now ^R
      """
    Then the plugin browser shows these hints:
      """
      Ctrl+F filters
      ← → tabs · Esc close · ? help
      """
    When the user presses "Right Right Down Enter Enter" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ fmt (available)  [user]
        [ ] ○ kit (available)  [user]
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | fmt@extras | 1.0.0   | true    |
      | kit@extras | 1.0.0   | true    |
