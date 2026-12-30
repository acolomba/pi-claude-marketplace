Feature: Plugin TUI install many

  One form installs every checked plugin, each with its own typed command.

  Scenario: Space removes a plugin from Selected plugins
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space" in the plugin browser
    When the user types "/" in the plugin browser
    When the user types "i" in the plugin browser
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 3 (1 hidden) · Enter details · type to search
      ← → tabs · Esc clear search · ? help
      """
    When the user presses "i Up Enter Down" in the plugin browser
    Then the plugin browser marks the row "○ kit@tools"
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Selected plugins
      ○ app@tools
      ❯ ○ lint@tools
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Selected plugins (2)
      Install 2 plugins
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ kit (available)  @tools  [user]
      """
    Then the installation record of the user scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | lint@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope does not exist
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Two checked plugins install one after the other
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kit  | 2.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space" in the plugin browser
    Then the plugin browser shows these boxes:
      """
        [x] ○ app (available)  @tools  [user]
      ❯ [x] ○ kit (available)  @extras  [user]
        [ ] ○ lint (available)  @extras  [user]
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
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [user]
      ✓ Installed 2 plugins.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space select · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    Then the installation record of the user scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | kit@extras | 2.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id         |
      | app@tools  |
      | kit@extras |
    Then the staged skills directory of the user scope holds these files:
      | file               | text |
      | app-skill/         |      |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 1.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/app","pluginData":"{agent dir}/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 1.0.0.\n |
      | kit-skill/         |      |
      | kit-skill/SKILL.md | ---\nname: kit-skill\ndescription: A skill of kit 2.0.0.\npi-claude-marketplace: {"names":["kit:kit-skill","kit-skill"],"pluginRoot":"{home}/marketplaces/extras/plugins/kit","pluginData":"{agent dir}/pi-claude-marketplace/data/extras/kit"}\n---\n\nVersion 2.0.0.\n |
    Then the "claude-plugins.json" file of the project scope does not exist
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed 2 plugins.
      Scope: [user]
      /claude:plugin install app@tools --scope user
      /claude:plugin install kit@extras --scope user
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: One checked plugin shows its offer and loses its check after the install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (1)
      ❯ Install 1 plugin
      """
    When the user presses "Home Left End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed app in Project scope.
      Changes applied. Reload now ^R
      """
    Then the plugin browser shows these hints:
      """
      Ctrl+F filters
      ← → tabs · Esc close · ? help
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Right Right Down Enter Enter" in the plugin browser
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  [user]
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The form of several plugins offers only a scope that fits all
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      """
    When the user presses "Escape Space i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (1)
      ❯ Install 1 plugin
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The form of several plugins leaves out a scope that lacks one of them
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the marketplace "tools" and a separate info source "project-tools" are added to the user and project scopes
    Given the separate source "project-tools" offers app version "2.0.0" with a command
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Down Space i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed 2 plugins in User scope."
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | kit@tools | 1.0.0   | true    |

  Scenario: A plugin that the scope does not have is named and gets no Partial
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
    Given the marketplace "tools" and a separate info source "project-tools" are added to the user and project scopes
    Given the separate source "project-tools" offers app version "2.0.0" with a command
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Home Down Down Space Home" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      Selected plugins (2)
      Install 2 plugins
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ Installed kit in User scope. Failed: app."
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed kit in User scope. Failed: app.
      app@tools: not in manifest.
      Plugin "app" not found in marketplace "tools".
      Scope: [user]
      /claude:plugin install app@tools --scope user
      /claude:plugin install kit@tools --scope user --partial
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: Quick keys install into the scope that they chose
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Home" in the plugin browser
    When the user presses "Left End Enter" before the next frame of the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed 2 plugins in Project scope.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | kit@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Selected plugins lists the plugins and opens their pages
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name | version | description                                                                                                                                                                                                                                                                                             |
      | app  | 1.0.0   | Runs before lint.                                                                                                                                                                                                                                                                                       |
      | kit  | 1.0.0   | Checks each file of a repository against the rules of its team, names the first line that breaks a rule, and writes one report for the whole run. The report groups what it found by rule and by folder, and it keeps the reports of earlier runs, so that a team can see whether its code gets better. |
      | lint | 1.0.0   |                                                                                                                                                                                                                                                                                                         |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i Home Down Down Space Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Selected plugins
      ❯ ○ app@tools
      Runs before lint.
      ○ kit@tools
      Checks each file of a repository against the rules of its team, names the first line that breaks a rule, and
      writes one report for the whole run. The report groups what it found by rule and by folder, and it keeps the…
      ○ lint@tools
      1\u20133 of 3
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · Enter details
      Esc back · ? help
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ kit
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Checks each file of a repository against the rules of its team, names the first line that breaks a rule, and writes
      one report for the whole run. The report groups what it found by rule and by folder, and it keeps the reports of
      earlier runs, so that a team can see whether its code gets better.
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ kit@tools [user]
      Version: 1.0.0
      Status: available
      Checks each file of a repository against the rules of its team, names the first line that breaks a rule, and
      writes one report for the whole run. The report groups what it found by rule and by folder, and it keeps the
      reports of earlier runs, so that a team can see whether its code gets better.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser marks the row "○ kit@tools"
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 3 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      ❯ Selected plugins (3)
      Install 3 plugins
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Selected plugins shows what the scope of the form offers
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" and a separate info source "project-tools" are added to the user and project scopes
    Given the separate source "project-tools" offers app version "2.0.0" with a command
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space i End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Selected plugins
      ❯ ⊖ app@tools
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ⊖ partially available
      Marketplace:  tools
      Version:      1.0.0
      Install shows what Partial will omit.
      Components: Skills · unsupported: Hook: ConfigChange
      ❯ Install
      Info
      """
    When the user presses "Escape Escape Home Left End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Selected plugins
      ❯ ○ app@tools
      Project app.
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      2.0.0
      Project app.
      Components: Skills, Commands
      ❯ Install
      Info
      """
    When the user presses "Escape Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The form follows what the user installs from its list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i Home Down Down Space Down Enter" in the plugin browser
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in Project scope
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Selected plugins
      ❯ ○ kit@tools
      ○ lint@tools
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      ❯ Selected plugins (2)
      Install 2 plugins
      Changes applied. Reload now ^R
      """
    When the user presses "Enter Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ kit
      Status:       ● installed
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in Project scope
      ❯ Info
      ✓ Installed kit.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ○ lint@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      ❯ Selected plugins (1)
      Install 1 plugin
      Changes applied. Reload now ^R
      """
    When the user presses "Enter Enter Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ● installed
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in Project scope
      ❯ Info
      ✓ Installed lint.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      Changes applied. Reload now ^R
      """
    Then the installation record of the user scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | kit@tools  | 1.0.0   | true    |
      | lint@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: A batch installs what it can and names the rest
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
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | part | 1.0.0   |
    Given the published plugin "part" of the marketplace "tools" has an output style
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ [x] ⊖ part (partially-available)  @tools  [project]
      ✓ Installed app. Needs Partial: part. Unavailable: ghp.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ⊖ part (partially-available)  @tools  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A batch that only lacks Partial keeps its form
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has an output style
    Given the published plugin "kit" of the marketplace "tools" has an output style
    Given the marketplace "tools" is added to the user scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Right End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: ( ) Base  (x) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      ⊘ Needs Partial: app, kit. See Selected plugins.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Up Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ ⚠ Content left out. Installed 2 plugins.
      Changes applied. Reload now ^R
      """
    Then the "claude-plugins.local.json" file of the user scope declares these plugins:
      | id        |
      | app@tools |
      | kit@tools |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: A batch without an available plugin installs nothing
    Given the git repository "fmt" holds these plugins:
      | name | version | path |
      | fmt  | 1.0.0   |      |
    Given the git repository "fmt" adds this file ".claude-plugin/plugin.json" to the plugin "fmt":
      """
      {"name": "fmt", "version": "1.0.0", "mcpServers": {"broken": {"type": "bogus"}}}
      """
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
      | fmt  | github      | fmt        | false  |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Space Down Space i Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      ⊘ Nothing installed. Unavailable: fmt, ghp.
      1\u20131 of 1
      """
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A long result names three plugins and counts the rest
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | fmt  | 1.0.0   |
      | kit  | 1.0.0   |
      | lint | 1.0.0   |
      | wiki | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has an output style
    Given the published plugin "fmt" of the marketplace "tools" has an output style
    Given the published plugin "kit" of the marketplace "tools" has an output style
    Given the published plugin "lint" of the marketplace "tools" has an output style
    Given the published plugin "wiki" of the marketplace "tools" has an output style
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Space Down Space Down Space Down Space Down Space i End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 5 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (5)
      ❯ Install 5 plugins
      ⊘ Needs Partial: app, fmt, kit and 2 more. See Selected
      plugins.
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The message of a batch lists the command of each plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Enter" in the plugin browser
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed 2 plugins.
      Scope: [user]
      /claude:plugin install app@tools --scope user
      /claude:plugin install kit@tools --scope user
      ❯ Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: A plugin that fails does not stop the others
    Given the git repository "bad" holds these plugins:
      | name | version | path |
      | bad  | 1.0.0   |      |
    Given the git repository "bad" adds this file ".claude-plugin/plugin.json" to the plugin "bad":
      """
      {"name": "bad", "version": "1.0.0", "mcpServers": {"broken": {"type": "bogus"}}}
      """
    Given the git repository "gone" holds these plugins:
      | name | version | path |
      | gone | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | bad  | github      | bad        | false  |
      | gone | github      | gone       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
      | part | 1.0.0   |
    Given the published plugin "part" of the marketplace "tools" has an output style
    Given the marketplace "tools" is added to the project scope
    Given the git host answers 404 for the plugin "gone"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space Down Space i End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      [x] ◌ gone (remote)  @gits  [project]
      ❯ [x] ⊖ part (partially-available)  @tools  [project]
      ⊘ Installed kit. Failed: gone. Needs Partial: part. Unavailable: bad. See Messages.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the plugin browser shows these boxes:
      """
        [x] ◌ gone (remote)  @gits  [project]
      ❯ [x] ⊖ part (partially-available)  @tools  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 2 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | kit@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | kit-skill |
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed kit. Failed: gone. Needs Partial: part. Unavailable: bad.
      bad@gits: unavailable (malformed mcp).
      gone@gits: source missing.
      git clone --depth failed: repository-not-found, exit code 128
      git printed: Cloning into 'mirror-6fc77ecb5248'...; fatal: repository 'https://{git host}/acme/gone.git/'
      not found
      fetched https://{git host}/acme/gone.git
      part@tools: needs Partial.
      Scope: [project]
      /claude:plugin install bad@gits --scope project
      /claude:plugin install gone@gits --scope project
      /claude:plugin install kit@tools --scope project
      /claude:plugin install part@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser marks the row "Disable plugin"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: One checked remote plugin is fetched before it is installed
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" adds this .mcp.json to the plugin "ghp":
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds the response body for the plugin "ghp"
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space i" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Fetching ghp…   Cancel ^X"
    Then the browser says "Fetching ghp…   Cancel ^X" above its hints
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    Then the plugin browser waits until it says "⊘ Install canceled for ghp. See Messages."
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ◌ ghp (remote)  @gits  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    Then both scopes' declarations and staged files are unchanged
    When the git host stops holding the response body for the plugin "ghp"
    When the user presses "i Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ⊖ ghp@gits
      Status: partially available · Version: 1.0.0
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (1)
      ❯ Install 1 plugin
      ⊘ ghp needs Partial.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user presses "Up Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed ghp. Omitted: unsupported mcp.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id       | version | enabled |
      | ghp@gits | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  @mcp
  Scenario: Partial covers only the plugins whose content was known
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the git repository "ghp" adds this .mcp.json to the plugin "ghp":
      """
      {"mcpServers": {"live": {"type": "ws", "url": "ws://127.0.0.1:9/"}}}
      """
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | part | 1.0.0   |
    Given the published plugin "part" of the marketplace "tools" has an output style
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ [x] ⊖ ghp (partially-available)  @gits  [project]
      ✓ ⚠ Content left out. Installed part. Needs Partial: ghp.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | part@tools | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | part-skill |
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      ⚠ Content left out. Installed part. Needs Partial: ghp.
      ghp@gits: needs Partial (unsupported mcp).
      part@tools: Omitted: unsupported component.
      Scope: [project]
      /claude:plugin install ghp@gits --scope project
      /claude:plugin install part@tools --scope project --partial
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right Right i" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 1 plugin
      ⊖ ghp@gits
      Status: partially available · Version: 1.0.0
      ⊖ MCP server: live · unsupported \u2014 ws
      Skills · supported
      ⊘ unsupported mcp
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      ❯ Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      Selected plugins (1)
      Install 1 plugin
      Changes applied. Reload now ^R
      """
    When the user presses "End Up Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed ghp. Omitted: unsupported mcp.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | ghp@gits   | 1.0.0   | true    |
      | part@tools | 1.0.0   | true    |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A dependency that is also checked becomes an explicit installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed 2 plugins.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope gives "lib@tools" the provenance "explicit"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user has run "/claude:plugin uninstall app@tools --scope project"
    When the user runs "/claude:plugin prune --scope project"
    Then the result has these fields:
      | kind         | prune-empty |
      | severity     | info        |
      | needs reload | false       |
      | scope        | project     |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |

  Scenario: A dependency from another marketplace does not stop the plugins of that marketplace
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@extras   |
    Given the marketplace "tools" allows dependencies on the marketplace "extras"
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i Home Left End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed 3 plugins in Project scope.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | kit@extras | 1.0.0   | true    |
      | lib@extras | 1.0.0   | true    |
    Then the installation record of the project scope gives "lib@extras" the provenance "explicit"
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The row above the hints counts the plugins that are done
    Given the git repository "one" holds these plugins:
      | name  | version | path |
      | one   | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name  | version | path |
      | two   | 1.0.0   |      |
    Given the git repository "three" holds these plugins:
      | name  | version | path |
      | three | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
      | two   | github      | two        | false  |
      | three | github      | three      | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds its answer for the plugin "three"
    Given the git host holds its answer for the plugin "two"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing three@gits: 1 of 3 done   Cancel ^X"
    Then the git host is holding a request for "three"
    Then the browser says "Installing three@gits: 1 of 3 done   Cancel ^X" above its hints
    When the user presses "Enter" while the browser works and sees "Still installing. Wait for it to finish.   Cancel ^X"
    When the user presses "Up" while the browser works and sees "Installing three@gits: 1 of 3 done   Cancel ^X"
    When the git host gives its answer for the plugin "three"
    Then the plugin browser waits until it says "Installing two@gits: 2 of 3 done"
    Then the git host is holding a request for "two"
    When the user presses "Down" while the browser works and sees "Installing two@gits: 2 of 3 done"
    When the user presses "Enter" while the browser works and sees "Still installing 3 plugins. Wait for it to finish."
    When the user presses "Ctrl+X" while the browser works and sees "Installing two@gits: 2 of 3 done"
    When the git host gives its answer for the plugin "two"
    Then the plugin browser waits until it says "✓ Installed 3 plugins."
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ✓ Installed 3 plugins.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | one@gits   | 1.0.0   | true    |
      | three@gits | 1.0.0   | true    |
      | two@gits   | 1.0.0   | true    |

  Scenario: Cancel stops a batch before the next plugin
    Given the git repository "one" holds these plugins:
      | name  | version | path |
      | one   | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name  | version | path |
      | two   | 1.0.0   |      |
    Given the git repository "three" holds these plugins:
      | name  | version | path |
      | three | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
      | two   | github      | two        | false  |
      | three | github      | three      | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds its answer for the plugin "three"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing three@gits: 1 of 3 done   Cancel ^X"
    Then the git host is holding a request for "three"
    Then the browser says "Installing three@gits: 1 of 3 done   Cancel ^X" above its hints
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/one.git/info/refs?service=git-upload-pack   | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | POST   | /acme/one.git/git-upload-pack                     | 200     |
      | GET    | /acme/three.git/info/refs?service=git-upload-pack | pending |
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the user presses "Enter" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "three"
    Then the plugin browser waits until it says "⊘ Installed 2 plugins. Not started: two. See Messages."
    Then the plugin browser shows these boxes:
      """
      ❯ [x] ◌ two (remote)  @gits  [project]
      """
    Then the plugin browser shows these hints:
      """
      ↑ ↓ navigate · Space deselect · i install 1 · Enter details · type to search
      ← → tabs · Esc close · ? help
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | one@gits   | 1.0.0   | true    |
      | three@gits | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name        |
      | skill | one-skill   |
      | skill | three-skill |

  Scenario: Cancel names a plugin that came in as a dependency
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the git repository "lib" holds these plugins:
      | name | version | path |
      | lib  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned | dependencies |
      | app  | github      | app        | false  | lib          |
      | lib  | github      | lib        | false  |              |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds its answer for the plugin "app"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing app@gits: 0 of 2 done   Cancel ^X"
    Then the git host is holding a request for "app"
    When the user presses "Ctrl+X" while the browser works and sees "Canceling…"
    When the git host gives its answer for the plugin "app"
    Then the plugin browser waits until it says "⊘ Installed app. Installed as a dependency: lib. See Messages."
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      ⊘ Installed app. Installed as a dependency: lib. See Messages.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope gives "lib@gits" the provenance "dependency"
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app. Installed as a dependency: lib.
      app@gits: lib@gits installed
      lib@gits: installed as a dependency of another plugin.
      Scope: [project]
      /claude:plugin install app@gits --scope project
      /claude:plugin install lib@gits --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed lib."
    Then the installation record of the project scope gives "lib@gits" the provenance "explicit"

  Scenario: A plugin that needs Partial and came in as a dependency is named as installed
    Given the git repository "fan" holds these plugins:
      | name | version | path |
      | fan  | 1.0.0   |      |
    Given the git repository "fan" adds this file "hooks/hooks.json" to the plugin "fan":
      """
      { "hooks": { "ConfigChange": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | fan          |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | fan  | github      | fan        | false  |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Up Up Space End Enter" in the plugin browser
    Then the plugin browser waits until it says "⊘ ⚠ Content left out. Installed app. Installed as a dependency: fan. See Messages."
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      ⚠ Content left out. Installed app. Installed as a dependency: fan.
      app@tools: fan@tools: Omitted: unsupported hooks.
      fan@tools: installed as a dependency of another plugin.
      fan@tools: needs Partial.
      Scope: [project]
      /claude:plugin install app@tools --scope project --partial
      /claude:plugin install fan@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ Installed fan. It stays partially installed at version 1.0.0."
    Then the installation record of the project scope gives "fan@tools" the provenance "explicit"

  Scenario: A plugin that turns out to need Partial is not brought in by the next one
    Given the git repository "fan" holds these plugins:
      | name | version | path |
      | fan  | 1.0.0   |      |
    Given the git repository "fan" adds this file "hooks/hooks.json" to the plugin "fan":
      """
      { "hooks": { "ConfigChange": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | kit  | 1.0.0   | fan          |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | fan  | github      | fan        | false  |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Up Up Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      ⊘ Nothing installed. Failed: kit. Needs Partial: fan. See Messages.
      """
    Then the project scope has no installed plugins
    When the user presses "Enter" in the plugin browser
    Then the plugin browser waits until it says "✓ ⚠ Content left out. Installed 2 plugins."
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | fan@tools | 1.0.0   | true    |
      | kit@tools | 1.0.0   | true    |

  Scenario: A plugin that itself needs Partial brings in no plugin that turns out to need it
    Given the git repository "fan" holds these plugins:
      | name | version | path |
      | fan  | 1.0.0   |      |
    Given the git repository "fan" adds this file "hooks/hooks.json" to the plugin "fan":
      """
      { "hooks": { "ConfigChange": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | kit  | 1.0.0   | fan          |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | fan  | github      | fan        | false  |
    Given the published plugin "kit" of the marketplace "tools" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | moved | CwdChanged |         |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space i Down Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · 2 plugins
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      Selected plugins (2)
      ❯ Install 2 plugins
      ⊘ Needs Partial: fan, kit. See Selected plugins.
      """
    Then the project scope has no installed plugins

  Scenario: Closing the browser lets the running plugin finish and starts no other
    Given the git repository "one" holds these plugins:
      | name  | version | path |
      | one   | 1.0.0   |      |
    Given the git repository "two" holds these plugins:
      | name  | version | path |
      | two   | 1.0.0   |      |
    Given the git repository "three" holds these plugins:
      | name  | version | path |
      | three | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name  | source kind | repository | pinned |
      | one   | github      | one        | false  |
      | two   | github      | two        | false  |
      | three | github      | three      | false  |
    Given the marketplace "gits" is added to the project scope
    Given the git host holds its answer for the plugin "three"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space i" in the plugin browser
    When the user presses "Enter" while the browser works and sees "Installing three@gits: 1 of 3 done   Cancel ^X"
    Then the git host is holding a request for "three"
    Then the browser reports "Closing lets this plugin finish and skips the rest." and "Installing three@gits: 1 of 3 done" without reload
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the git host gives its answer for the plugin "three"
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ◌ two (remote)  @gits  [project]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | one@gits   | 1.0.0   | true    |
      | three@gits | 1.0.0   | true    |
    When the user presses "Left Left Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed 2 plugins. Not started: two.
      two@gits: not started.
      Scope: [project]
      /claude:plugin install one@gits --scope project
      /claude:plugin install three@gits --scope project
      /claude:plugin install two@gits --scope project
      ❯ Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Installed two.  [project]
      /claude:plugin install two@gits --scope project
      ⊘ Installed 2 plugins. Not started: two.  [project]
      /claude:plugin install one@gits --scope project  +2 more
      ✓ Installed two.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | one@gits   | 1.0.0   | true    |
      | three@gits | 1.0.0   | true    |
      | two@gits   | 1.0.0   | true    |

  Scenario: A batch identifies the plugins Apply would disable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | kit  | 1.0.0   |
      | lint | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given a config in scope user and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope user and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
      | tools       | kit    | false   |
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | lint   | false   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Space Down Space Down Space" in the plugin browser
    When the user types "/" in the plugin browser
    When the user types "i" in the plugin browser
    When the user presses "Down i" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install anyway?
      Apply will disable these plugins in User scope.
      app@tools (Local)
      kit@tools (Local)
      Cancel    Install
      """
    When the user presses "Escape Home Right End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install anyway?
      Apply will disable these plugins in Project scope.
      lint@tools (Base)
      Cancel    Install
      """
    When the user presses "Escape Home Left End Up Enter Down Space Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install anyway?
      Apply will disable these plugins in User scope.
      app@tools (Local)
      Cancel    Install
      """
    When the user presses "Right Enter Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | lint@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id         |
      | app@tools  |
      | lint@tools |
    Then the "claude-plugins.local.json" file of the user scope declares these plugins:
      | id        | enabled |
      | app@tools | false   |
      | kit@tools | false   |
    Then the project scope has no browser installation record
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id         | enabled |
      | lint@tools | false   |
