Feature: Plugin TUI install many

  One form installs every checked plugin, each with its own typed command.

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
      [ ] Map model (Claude to Pi)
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
      ← → tabs · Esc close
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
      [ ] Map model (Claude to Pi)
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
      ← → tabs · Esc close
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
