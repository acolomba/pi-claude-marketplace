Feature: Plugin TUI installed

  Installed keeps records distinct by marketplace and scope when names coincide.
  Local installations let the user inspect, enable and disable the chosen record.

  Scenario: Installed keeps equal names from different marketplaces distinct
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | app | 2.0.0 |
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "extras" gives its app skill a distinct directory
    Given the published plugin "app" of the marketplace "extras" has the skill "extras-skill" with this skill file:
      """
      ---
      name: extras-skill
      description: A separate skill.
      ---
      App.
      """
    Given the user has run "/claude:plugin install app@extras --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @extras  [project]
      ● app (installed)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Installed keeps the same plugin in two scopes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ◍ app (disabled)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ● app@tools [project]
      Version: 1.0.0
      Status: installed
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Installed components: Skills
      ❯ Enable plugin
      Update now
      Uninstall
      Info
      """
    When the user presses "End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ◍ app@tools [user]
      Version: 1.0.0
      Status: disabled
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: The installed detail keeps its scoped actions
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
    Given the user has run "/claude:plugin disable app@tools --scope user"
    Given the user has run "/claude:plugin install lint@extras --scope project"
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Installed components: Skills
      ❯ Enable plugin
      Update now
      Uninstall
      Install in Project scope
      Info
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Changing an installed plugin acts on its own record
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Enable plugin
      Update now
      Uninstall
      Info
      ✓ Disabled app in Project scope.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | false |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Update now
      Reinstall
      Uninstall
      Info
      ✓ Enabled app in Project scope.
      Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Space changes only the selected installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ● app (installed)  @tools  [user]
      ✓ Disabled app in Project scope.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | false |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● app (installed)  @tools  [user]
      ✓ Enabled app in Project scope.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario Outline: Space changes the configuration that controls the plugin
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the staged project app skill is remembered
    Given the user has run "/claude:plugin <prepare> app@tools --scope project --local"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | later  | false   |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | <local> |
      | tools       | other  | true    |
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | <active> |
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ <before>  @tools  [project]
      1\u20131 of 1
      """
    When the user starts tracing the confirmation
    When the user presses "Space" in the plugin browser
    Then only the project "<layer>" declaration of "app@tools" changes to <enabled>
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled   |
      | app@tools | 1.0.0   | <enabled> |
    Then the plugin browser shows these rows:
      """
      ❯ <after>  @tools  [project]
      ✓ <action>d app in <layer>.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

    Examples:
      | local | prepare | active | action  | layer | enabled | before            | after             |
      | true  | enable  | true   | Disable | Local | false   | ● app (installed) | ◍ app (disabled)  |
      | false | disable | false  | Enable  | Local | true    | ◍ app (disabled)  | ● app (installed) |
      |       | enable  | true   | Disable | Base  | false   | ● app (installed) | ◍ app (disabled)  |

  Scenario Outline: The toggle form starts on the controlling configuration
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the staged project app skill is remembered
    Given the user has run "/claude:plugin <prepare> app@tools --scope project --local"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | later  | false   |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | <local> |
      | tools       | other  | true    |
    Given the data directory of "app@tools" in the project scope holds the file "notes.txt" with the text "Keep me"
    Given both scopes' declarations and staged files are remembered
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | <active> |
    When the user presses "Right Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ <action> · app
      Scope: Project (this repository)
      ❯ Configuration: <choice>
      <action>
      """
    When the user presses "Escape" in the plugin browser
    Then both scopes' declarations and staged files are unchanged
    When the user starts tracing the confirmation
    When the user presses "Enter End Enter" in the plugin browser
    Then only the project "<layer>" declaration of "app@tools" changes to <enabled>
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled   |
      | app@tools | 1.0.0   | <enabled> |
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       <status>
      Marketplace:  tools
      Scope:        project (<layers>)
      Version:      1.0.0
      Installed components: Skills
      ❯ <next> plugin
      <changes>
      Uninstall
      Info
      ✓ <action>d app in <layer>.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the data directory of "app@tools" in the project scope holds these files:
      | file      | text    |
      | notes.txt | Keep me |
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

    Examples:
      | local | prepare | active | action  | layer | enabled | choice               | status      | next    | changes               | layers               |
      | true  | enable  | true   | Disable | Local | false   | ( ) Base  (x) Local  | ◍ disabled  | Enable  | Update now            | Local overrides Base |
      | false | disable | false  | Enable  | Local | true    | ( ) Base  (x) Local  | ● installed | Disable | Update now\nReinstall | Base, Local          |
      |       | enable  | true   | Disable | Base  | false   | (x) Base  ( ) Local  | ◍ disabled  | Enable  | Update now            | Base, Local          |

  Scenario: Choosing the configuration that Local overrides changes nothing
    Given the marketplace "spare" is published as a dir source
    Given the marketplace "spare" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    Given the user has run "/claude:plugin enable app@tools --scope project --local"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | later  | false   |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
      | tools       | other  | true    |
    Given both scopes' declarations and staged files are remembered
    Given pi traces plugin picker file operations
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Enter Space End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Disable · app
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Disable
      ⊘ app stays enabled: Local enables it. Choose Local to disable it.
      """
    Then both scopes' declarations and staged files are unchanged
    When the user starts tracing the confirmation
    When the user presses "Up Space End Enter" in the plugin browser
    Then only the project "Local" declaration of "app@tools" changes to false
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ◍ disabled
      Marketplace:  tools
      Scope:        project (Local overrides Base)
      Version:      1.0.0
      Installed components: Skills
      ❯ Enable plugin
      Update now
      Uninstall
      Info
      ✓ Disabled app in Local.
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      app stays enabled: Local enables it. Choose Local to disable it.
      Scope: [project]
      /claude:plugin disable app@tools --scope project
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """

  Scenario: Disabling a plugin that an enabled plugin needs names that plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.0.0   |              |
      | top  | 1.0.0   | lib          |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install top@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lib (installed)  @tools  [project]
      ● top (installed)  @tools  [project]
      ⊘ lib stays enabled. Disable top@tools first, then lib@tools. See Messages.
      1\u20132 of 2
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |
      | top@tools | 1.0.0   | true    |
    When the user presses "Down Space" in the plugin browser
    When the user presses "Right Right Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      lib stays enabled. Disable top@tools first, then lib@tools.
      Scope: [project]
      /claude:plugin disable lib@tools --scope project
      ❯ Open plugin
      Retry
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Down Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | false   |
      | top@tools | 1.0.0   | false   |

  Scenario: Enabling a plugin names the dependencies that came back with it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      ◍ lib (disabled)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ● lib (installed)  @tools  [project]
      ✓ Enabled app. Also enabled: lib@tools.
      1\u20132 of 2   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |

  Scenario: Enabling a plugin without all its parts names what stays out
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {"hooks": {"ConfigChange": [{"hooks": [{"type": "command", "command": "true"}]}]}}
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project --partial"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Space" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◉ app (partially-installed)  @tools  [project]
      ✓ Enabled app. Omitted: unsupported hooks.
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Disabling a plugin whose marketplace is gone names the plugin and the reason
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter" in the plugin browser
    When the user has run "/claude:plugin marketplace remove tools --scope project"
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      ⊘ Disable failed for app: not installed, marketplace in user scope.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
