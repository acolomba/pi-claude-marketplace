Feature: Plugin TUI install scope

  The selected scope determines which marketplace supplies the plugin.
  Local User and Project catalogs offer different versions and overlapping names.

  Scenario: A project installation uses a user marketplace only when the project lacks it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Home Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: (x) Project (this repository)  ( ) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Install
      """
    When the user presses "End Enter Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. Ctrl+F shows installed and unavailable plugins.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the browser and typed installations match before and after reload

  Scenario: A scope change replaces the offer before confirmation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" and a separate info source "project-tools" are added to the user and project scopes
    Given the separate source "project-tools" offers app version "2.0.0" with a command
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "2.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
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
      ❯ Install
      """
    When the user presses "Home Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 2.0.0
      Skills · supported
      Commands · supported
      Project app.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: (x) Project (this repository)  ( ) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Install
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Install
      """
    When the user presses "Right End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Project app.
      Installed components: Skills, Commands
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in User scope
      ❯ Info
      ✓ Installed app.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the browser and typed installations match before and after reload

  Scenario: A missing offer in an existing project marketplace prevents fallback
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" and a separate info source "project-tools" are added to the user and project scopes
    Given the config and installation record bytes of the project scope are remembered
    Given the config and installation record bytes of the user scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Home Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: User (all projects)
      ❯ Configuration: ( ) Base  (x) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      Install
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ app@tools [user]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the project scope are unchanged
    Then the config and installation record bytes of the user scope are unchanged
    Then both scopes' declarations and staged files are unchanged

  Scenario Outline: A second install keeps the original scoped page
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope <first> <flag>"
    Given the config and installation record bytes of the <first> scope are remembered
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the <second> scope in "<config>" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: <target>
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user presses "<keys>" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        <original>
      Version:      1.0.0
      Installed components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      ❯ Info
      ✓ Installed app in <destination> scope.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      <project>
      <user>
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the <first> scope are unchanged
    Then the "<config>" file of the <second> scope declares these plugins:
      | id        |
      | app@tools |
    Then the browser and typed installations match before and after reload

    Examples:
      | first | flag | original | target | keys | destination | project | user | second | config |
      | user | | user | Project (this repository) | Enter | Project | ● app (installed)  @tools  [project] | ❯ ● app (installed)  @tools  [user] | project | claude-plugins.json |
      | user | --local | user (Local) | Project (this repository) | Home Right End Enter | Project | ● app (installed)  @tools  [project] | ❯ ● app (installed)  @tools  [user] | project | claude-plugins.local.json |
      | project | | project | User (all projects) | Home Right End Enter | User | ❯ ● app (installed)  @tools  [project] | ● app (installed)  @tools  [user] | user | claude-plugins.local.json |
      | project | --local | project (Local) | User (all projects) | Enter | User | ❯ ● app (installed)  @tools  [project] | ● app (installed)  @tools  [user] | user | claude-plugins.json |

  Scenario: A change of the scope keeps the options and the marker
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | notice | ConfigChange |         |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter End Up Space Up Space Home" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      ⊘ unsupported hooks
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      [x] Map model (Claude to Pi)
      Install
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      ⊘ unsupported hooks
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: (x) Project (this repository)  ( ) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      [x] Map model (Claude to Pi)
      Install
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◉ partially installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed without its unsupported content; see Info.
      Installed components: Skills
      Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in User scope
      ❯ Info
      ✓ Installed app. Omitted: unsupported hooks.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right Right Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Installed app. Omitted: unsupported hooks.
      Scope: [project]
      /claude:plugin install app@tools --scope project --partial --map-model
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the installation record of the user scope holds no plugins

  Scenario: A second scope shows what the marketplace offers now
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the separate source "tools" offers app version "2.0.0" with a command
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● upgradable
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Project app.
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Install in User scope
      Info
      """
    When the user presses "End Up Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 2.0.0
      Skills · supported
      Commands · supported
      Project app.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: User (all projects)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      [ ] Map model (Claude to Pi)
      ❯ Install
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Another scope shows its own offer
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
    When the user presses "Enter Enter End Up Space Up Space Home" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ⊖ app@tools
      Status: partially available · Version: 1.0.0
      ⊖ Hook: ConfigChange · unsupported
      Skills · supported
      ⊘ unsupported hooks
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: ( ) Project (this repository)  (x) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      [x] Map model (Claude to Pi)
      Install
      """
    When the user presses "Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 2.0.0
      Skills · supported
      Commands · supported
      Project app.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: (x) Project (this repository)  ( ) User (all projects)
      Configuration: (x) Base  ( ) Local
      [x] Partial (omit unsupported components)
      [x] Map model (Claude to Pi)
      Install
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
