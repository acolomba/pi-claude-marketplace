Feature: Plugin TUI install configuration

  Installation respects the selected Base or Local configuration and existing declarations.
  Isolated User and Project settings cover missing, pending and unreadable entries.

  Scenario Outline: The browser installs a plugin in the chosen scope and configuration
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the <scope> scope
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the <scope> scope in "<config>" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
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
      Scope: <targets>
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user presses "<keys>" in the plugin browser
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [<scope>]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the <scope> scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the "<config>" file of the <scope> scope declares these plugins:
      | id |
      | app@tools |
    When the user runs "/claude:plugin list --installed"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id | name | status | reasons | scope | version |
      | tools | <scope> | app@tools | app | installed | | <scope> | 1.0.0 |
    Then the browser and typed installations match before and after reload

    Examples:
      | scope | targets | keys | config |
      | user | ( ) Project (this repository)  (x) User (all projects) | Enter | claude-plugins.json |
      | user | ( ) Project (this repository)  (x) User (all projects) | Home Down Right End Enter | claude-plugins.local.json |
      | project | Project (this repository) | Enter | claude-plugins.json |
      | project | Project (this repository) | Home Right End Enter | claude-plugins.local.json |

  Scenario: A scope change restores the preferred configuration
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given a config in scope user and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.local.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Home Down Right Left Up Right" in the plugin browser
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
      Configuration: Local
      [ ] Partial (omit unsupported components)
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
      Install
      """
    When the user presses "Right End Enter Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the browser and typed installations match before and after reload

  Scenario: A user marketplace declared only in local fixes the configuration
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope user --local"
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the user scope in "claude-plugins.local.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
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
      Configuration: Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user presses "Enter Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "claude-plugins.local.json" file of the user scope declares these plugins:
      | id        |
      | app@tools |
    Then the "claude-plugins.json" file of the user scope does not exist
    Then the browser and typed installations match before and after reload

  Scenario Outline: A pending declaration survives installation in another configuration
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the <scope> scope
    Given a config in scope <scope> and layer <old>, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope <scope> and layer <old>, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
      | tools       | later  |         |
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the <scope> scope in "<config>" in a separate home
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Enter Enter <keys> Right Enter Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "<original>" file of the <scope> scope declares these plugins:
      | id          | enabled            |
      | app@tools   | <original enabled> |
      | later@tools |                    |
    Then the "<config>" file of the <scope> scope holds this "plugins" member:
      """
      {"app@tools": <config entry>}
      """
    Then the installation record of the <scope> scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the browser and typed installations match before and after reload

    Examples:
      | scope | old | keys | original | config | original enabled | config entry |
      | user | base | Home Down Right End Enter | claude-plugins.json | claude-plugins.local.json | false | {"enabled":true} |
      | user | local | Enter | claude-plugins.local.json | claude-plugins.json | true | {} |
      | project | base | Home Right End Enter | claude-plugins.json | claude-plugins.local.json | false | {"enabled":true} |
      | project | local | Enter | claude-plugins.local.json | claude-plugins.json | true | {} |

  Scenario Outline: An unreadable configuration prevents an install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the <scope> scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    When the <scope> file "<file>" becomes unreadable
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      Cannot read <scope> configuration.
      """
    Then the <scope> scope has no installed plugins
    When the user repairs the unreadable configuration
    When the user presses "Escape Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: <targets>
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

    Examples:
      | scope | file | targets |
      | user | claude-plugins.json | ( ) Project (this repository)  (x) User (all projects) |
      | user | claude-plugins.local.json | ( ) Project (this repository)  (x) User (all projects) |
      | project | claude-plugins.json | Project (this repository) |
      | project | claude-plugins.local.json | Project (this repository) |

  Scenario: A declaration-only install preserves the existing installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the project scope holds no plugins
    When the user presses "Enter Enter Home Right End" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      No description provided.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: ( ) Base  (x) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user confirms while the configuration read is pending
    When the user has run "/claude:plugin install app@tools --scope project"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user records both scopes before adding the declaration to "claude-plugins.local.json"
    When the pending browser read finishes
    Then the browser reports "Added the Local declaration" and "already installed in Base" without reload
    Then only "app@tools" and its source are added as needed to "claude-plugins.local.json" with the installation unchanged
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A declaration-only install preserves the existing installation when adding Base
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | later  | false   |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the project scope holds no plugins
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
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      [ ] Partial (omit unsupported components)
      ❯ Install
      """
    When the user confirms while the configuration read is pending
    When the user has run "/claude:plugin install app@tools --scope project --local"
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user records both scopes before adding the declaration to "claude-plugins.json"
    When the pending browser read finishes
    Then the browser reports "Added the Base declaration" and "already installed in Local" without reload
    Then only "app@tools" and its source are added as needed to "claude-plugins.json" with the installation unchanged
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario Outline: Install asks before it overrides a disabled setting
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given a config in scope user and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools | false      |
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | <base>  |
    Given a config in scope user and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | <local> |
    Given the browser terminal loads the plugin registry probe
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install anyway?
      Install will enable these plugins in User scope.
      app@tools (<layer>)
      Cancel    Install
      """
    When the user presses "Escape" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    Then the installation record of the user scope holds no plugins
    When the user presses "Enter Right Enter" in the plugin browser
    When the user presses "Ctrl+R" in the plugin browser, which reloads pi
    Then the plugin picker is closed without a duplicate notice
    Then the running pi has the skill "app-skill"
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id        | enabled |
      | app@tools | true    |
    Then the "claude-plugins.local.json" file of the user scope holds this "plugins" member:
      """
      {"app@tools": <entry>}
      """
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user runs "/claude:plugin apply --scope user"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |

    Examples:
      | base  | local | layer | entry             |
      | true  | false | Local | {"enabled":true}  |
      | false |       | Base  | {}                |
      | false | false | Local | {"enabled":true}  |
