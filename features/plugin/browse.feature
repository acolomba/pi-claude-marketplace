Feature: Plugin browse

  The terminal picker keeps the result open while the user inspects the installed plugin.
  The other modes refuse browse and direct the user to list. Local marketplaces and an
  isolated Pi terminal keep the commands and their effects in the scenario's sandbox.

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
      ○ formatter-with-a-long-readable-name (available)  @extras  [project]
      ❯ ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Up" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ formatter-with-a-long-readable-name (available)  @extras  [project]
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
      Uninstall
      ❯ Info
      ✓ Installed lint.
      Run /reload after closing.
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
      Run /reload after closing.
      """
    When the user presses "Escape Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lint (installed)  @extras  [project]
      1\u20131 of 1   Run /reload after closing.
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
      ○ formatter-with-a-long-readable-name (available)  @extras  [project]
      ❯ ○ lint (available)  @extras  [project]
      1\u20132 of 2
      """
    When the user presses "Up" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ○ formatter-with-a-long-readable-name (available)  @extras  [project]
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
      Uninstall
      ❯ Info
      ✓ Installed lint.
      Run /reload after closing.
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
      Run /reload after closing.
      """
    When the user presses "Escape Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● lint (installed)  @extras  [project]
      1\u20131 of 1   Run /reload after closing.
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

  Scenario: The browser uses its requested width when reopened
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/extras --scope project" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● extras [project] (added)
      """
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 240 columns wide
    Then the plugin picker terminal is 240 columns by 24 rows
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin picker terminal is 240 columns by 24 rows
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Browsing outside the terminal UI is refused with a pointer to list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse"
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in rpc mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: The plugin command with no subcommand is refused as browse outside the terminal UI
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin"
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in rpc mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Browse with an argument is rejected
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse extra"
    Then the result has these fields:
      | kind         | usage-error                  |
      | severity     | error                        |
      | needs reload | false                        |
      | message      | browse takes no arguments.   |
      | usage        | Usage: /claude:plugin browse |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: JSON mode directs both browser commands to list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin" in pi's json mode
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in json mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies the browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    When the user notes the browse invocation id
    When the user runs "/claude:plugin browse" in pi's json mode
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in json mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |
    Then the result identifies a new browse invocation
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Print mode leaves both browser commands silent
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    When the user runs "/claude:plugin browse" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario Outline: The terminal rejects browse arguments before opening the browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse <arguments>" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Error: <message>

      Usage: /claude:plugin browse
      """
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

    Examples:
      | arguments     | message                    |
      | extra         | browse takes no arguments. |
      | --scope user  | Unknown flag: "--scope".   |
      | extra --bogus | Unknown flag: "--bogus".   |

  Scenario Outline: Noninteractive browse rejects arguments before opening the browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" is added to the project scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin browse <arguments>" in pi's <mode> mode
    Then pi's <mode> mode reports this browse argument rejection:
      """
      <message>
      """
    Then the git host receives no request
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

    Examples:
      | mode  | arguments | message                    |
      | json  | extra     | browse takes no arguments. |
      | json  | --bogus   | Unknown flag: "--bogus".   |
      | print | extra     |                            |
      | print | --bogus   |                            |

  Scenario: Both commands keep an empty browser open
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    Then the plugin browser shows these rows:
      """
      No marketplaces. After closing, run
      /claude:plugin marketplace add <source>
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      No marketplaces. After closing, run
      /claude:plugin marketplace add <source>
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: Both commands show the same local offers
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
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      ○ app (available)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      ○ app (available)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

  Scenario: An empty marketplace offers no install action
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins in your marketplaces. See Installed.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins installed. Install one from Browse.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: An unreadable catalog leaves the other offers usable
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
    Given the marketplace "broken" is published as a dir source
    Given the marketplace "broken" is added to the user scope
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ lint (available)  @extras  [project]
      ⊘ Cannot read broken [user].
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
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
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ⊘ Cannot read broken [user].
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

  Scenario: Browse separates addable plugins from installed and unavailable records
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name  | version |
      | lint  | 2.0.0   |
      | fmt   | 1.0.0   |
      | ghost | 3.0.0   |
      | gamma | 1.0.0 |
    Given the published plugin "gamma" of the marketplace "extras" has an output style
    Given the marketplace "extras" publishes this manifest:
      """
      {
        "name": "extras",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "lint", "source": "./plugins/lint", "version": "2.0.0" },
          { "name": "fmt", "source": "./plugins/fmt", "version": "1.0.0" },
          { "name": "gamma", "source": "./plugins/gamma", "version": "1.0.0" },
          { "name": "remote", "source": { "source": "github", "repo": "example/remote" } },
          { "name": "ghost", "source": "./plugins/ghost" }
        ]
      }
      """
    Given the marketplace "extras" is added to the project scope
    Given the marketplace "extras" no longer holds the files of the plugin "ghost"
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "broken" is published as a dir source
    Given the marketplace "broken" is added to the user scope
    Given the user has run "/claude:plugin install fmt@extras --scope project"
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal, 240 columns wide
    Then the plugin picker terminal is 240 columns by 40 rows
    Then the plugin browser shows these rows:
      """
      ❯ ⊖ gamma (partially-available)  @extras  [project]
      ○ lint (available)  @extras  [project]
      ◌ remote (remote)  @extras  [project]
      ○ app (available)  @tools  [user]
      ⊘ Cannot read broken [user].
      1\u20134 of 4
      """
    When the user presses "Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ fmt
      Status:       ● installed
      Marketplace:  extras
      Scope:        project
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Info
      """
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ broken [user]
      {home}/marketplaces/broken
      extras [project]
      5 available • 1 installed -- {home}/marketplaces/extras
      tools [user]
      1 available -- {home}/marketplaces/tools
      1\u20133 of 3
      """
    When the user presses "Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ extras [project]
      ❯ ● fmt (installed)  [project]
      ⊖ gamma (partially-available)  [project]
      ⊘ ghost (unavailable)  [project]
      ○ lint (available)  [project]
      ◌ remote (remote)  [project]
      1\u20135 of 5
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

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
    Given the user has run "/claude:plugin install app@tools --scope project"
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
      Uninstall
      Info
      """
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A shared marketplace keeps each scope's installation and availability
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    Then the plugin browser shows these rows:
      """
      No plugins to install. See Installed.
      """
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ● lint (installed)  @tools  [project]
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        user
      Version:      1.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Install in Project
      Info
      """
    When the user presses "Escape Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ lint
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed components: Skills
      ❯ Disable plugin
      Uninstall
      Install in User
      Info
      """
    When the user presses "Escape Right Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [project]
      ❯ ○ app (available)  [project]
      ● lint (installed)  [project]
      1\u20132 of 2
      """
    When the user presses "Escape Escape Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ tools [user]
      ❯ ● app (installed)  [user]
      ○ lint (available)  [user]
      1\u20132 of 2
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the git host receives no request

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
      Uninstall
      Info
      """
    When the user presses "Down Down Enter" in the plugin browser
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
      Uninstall
      Info
      """
    When the user presses "Down Down Enter" in the plugin browser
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
      ❯ Install
      """
    When the user presses "<keys>" in the plugin browser
    When the user presses "Escape Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [<scope>]
      1\u20131 of 1   Run /reload after closing.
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
      | user | ( ) Project (this repository)  (x) User (all projects) | Up Right Down Enter | claude-plugins.local.json |
      | project | Project (this repository) | Enter | claude-plugins.json |
      | project | Project (this repository) | Up Right Down Enter | claude-plugins.local.json |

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
    When the user presses "Enter Enter Up Right Escape" in the plugin browser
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
    When the user presses "Enter Enter Up Up Left" in the plugin browser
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
      Install
      """
    When the user presses "Down Down Enter Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      No plugins to install. See Installed.
      Run /reload after closing.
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
      ❯ Install
      """
    When the user presses "Up Up Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 2.0.0
      Commands · supported
      Skills · supported
      Project app.
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      ❯ Scope: (x) Project (this repository)  ( ) User (all projects)
      Configuration: (x) Base  ( ) Local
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
      Install
      """
    When the user presses "Right Down Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ● installed
      Marketplace:  tools
      Scope:        project
      Version:      2.0.0
      Installed components: Commands, Skills
      Project app.
      Disable plugin
      Uninstall
      Install in User
      ❯ Info
      ✓ Installed app.
      Run /reload after closing.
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
    When the user presses "Enter Enter Up Left" in the plugin browser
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
    When the user presses "Enter Enter Up Right Left Up Right" in the plugin browser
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
      Install
      """
    When the user presses "Right Down Enter Escape Escape" in the plugin browser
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
    When the user presses "Enter Enter <keys> Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the "<original>" file of the <scope> scope declares these plugins:
      | id          | enabled |
      | app@tools   | false   |
      | later@tools |         |
    Then the "<config>" file of the <scope> scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the <scope> scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the browser and typed installations match before and after reload

    Examples:
      | scope | old | keys | original | config |
      | user | base | Up Right Down Enter | claude-plugins.json | claude-plugins.local.json |
      | user | local | Enter | claude-plugins.local.json | claude-plugins.json |
      | project | base | Up Right Down Enter | claude-plugins.json | claude-plugins.local.json |
      | project | local | Enter | claude-plugins.local.json | claude-plugins.json |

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
    When the user presses "Enter Enter Enter Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the browser saves the stub server for the active mcp implementation
    Then the browser and typed installations match before and after reload

  Scenario: An install warning stays with the installed plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" ships a package.json and the lockfile "yarn.lock"
    Given the marketplace "tools" is added to the user scope
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the user scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "yarn or pnpm lockfile" with reload
    Then the plugin "app" installed in the user scope has no npm packages
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the browser and typed installations match before and after reload

  Scenario: A dependency already installed is reported as skipped
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given both scopes' declarations and staged files are remembered
    Given the browser terminal loads the plugin registry probe
    When the user installs "app@tools" version "1.0.0" in the project scope in "claude-plugins.json" in a separate home
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "Skipped lib@tools (already installed)" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |
    Then the staged project skill of "lib" is unchanged
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the browser and typed installations match before and after reload

  Scenario: A concurrent install in the same layer is refused without another write
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user has run "/claude:plugin install app@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Already installed in project scope" and "Disable plugin" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A no-op never reports a new installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Enter" in the plugin browser
    When the user has run "/claude:plugin disable app@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "already disabled" and "Enable plugin" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: A changed generation blocks the confirmed install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the installation record of the project scope is rewritten with a schema version this release does not read
    When both scopes' declarations and staged files are remembered
    When the user presses "Enter" in the plugin browser
    Then the browser reports "/claude:plugin reset" and "project" without reload
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: An unavailable inspection replaces installation choices with Info
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter" in the plugin browser
    When the marketplace "tools" no longer holds the files of the plugin "app"
    When the user presses "Enter" in the plugin browser
    Then the browser reports "‹ Info" and "app" without reload
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  @mcp
  Scenario: A failed install leaves the browser usable
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a directory blocks the mcp-adapter.json file of the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Enter" in the plugin browser
    Then the browser reports "Install failed for app" and "EISDIR" without reload
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the installation record of the project scope holds no plugins
    When the user presses "Escape Down Enter" in the plugin browser
    Then the browser reports "‹ lib" and "❯ Install" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Interrupting the browser returns control to Pi
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Ctrl+C" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then both scopes' declarations and staged files are unchanged

  Scenario: Reloading Pi after browser exit leaves one usable browser
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user reloads the closed browser's terminal
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Right Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
    Then both scopes' declarations and staged files are unchanged

  Scenario: A declaration-only install preserves the existing installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter Up Right Down" in the plugin browser
    When the user confirms while the configuration read is pending
    When the user has run "/claude:plugin install app@tools --scope project"
    When both scopes' declarations and staged files are remembered
    When the pending browser read finishes
    Then the browser reports "Added the Local declaration" and "already installed in Base" without reload
    Then the existing project installation gains only the "claude-plugins.local.json" declaration
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A declaration-only install preserves the existing installation when adding Base
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the configuration read is pending
    When the user has run "/claude:plugin install app@tools --scope project --local"
    When both scopes' declarations and staged files are remembered
    When the pending browser read finishes
    Then the browser reports "Added the Base declaration" and "already installed in Local" without reload
    Then the existing project installation gains only the "claude-plugins.json" declaration
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: A failed refresh cannot erase the installation result
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    When the user file "claude-plugins.local.json" becomes unreadable
    When the pending browser read finishes
    Then the browser reports "✓ Installed app." and "Could not refresh" with reload
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user repairs the unreadable configuration
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the browser reports "app (installed)" and "[project]" without reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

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

  Scenario: Returning before inspection finishes cannot replace a newer selection
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user confirms while the catalog read is pending
    When the user presses "Escape Down Enter" in the plugin browser
    When the pending browser read finishes
    Then the browser reports "‹ lib" and "❯ Install" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list" in the same terminal after closing the plugin picker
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
    When the user presses "Right Enter Down Down Enter" in the plugin browser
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
      Uninstall
      ❯ Info
      ✓ Installed app in <destination> scope.
      Run /reload after closing.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      <project>
      <user>
      1\u20132 of 2   Run /reload after closing.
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
      | user | --local | user (Local) | Project (this repository) | Up Right Down Enter | Project | ● app (installed)  @tools  [project] | ❯ ● app (installed)  @tools  [user] | project | claude-plugins.local.json |
      | project | | project | User (all projects) | Up Right Down Enter | User | ❯ ● app (installed)  @tools  [project] | ● app (installed)  @tools  [user] | user | claude-plugins.local.json |
      | project | --local | project (Local) | User (all projects) | Enter | User | ❯ ● app (installed)  @tools  [project] | ● app (installed)  @tools  [user] | user | claude-plugins.json |

  Scenario: Cancelling on the first screen leaves both scopes unchanged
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
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

  Scenario: Returning from Info preserves the selected row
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
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Down Enter Down Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ app@tools [user]
      Version: 1.0.0
      Status: available
      No description provided.
      Skills · supported
      """
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ lint (available)  @extras  [project]
      ❯ ○ app (available)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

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
      Uninstall
      Install in Project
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
    When the user presses "Right Enter Enter Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | false |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Enter Enter" in the plugin browser
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Leaving the removal question preserves the installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Uninstall app?
      Uninstall app@tools [project].
      Cancel    Uninstall
      """
    When the user presses "Enter Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Removing one installed plugin leaves its other scope intact
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter Down Enter Enter Right Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [user]
      ✓ Uninstalled app.
      1\u20131 of 1   Run /reload after closing.
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | app@tools | 1.0.0 | true |
    Then the installation record of the project scope holds no plugins

  Scenario: Catalog text cannot forge an action
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "CAT\u001b[38;5;123mALOG\u001b]0;c5-title\u0007\r\n❯ Install\t✓ Installed\u009b\u202e\u2028\u2029END" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 120 columns wide
    Then the catalog controls are absent from the terminal output
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      Components: Skills
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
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
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Install
      """
    Then the catalog controls are absent from the terminal output
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

  Scenario: Clipped names install the intended plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | formatter-with-an-identical-prefix-and-final-a | 1.0.0 |
      | formatter-with-an-identical-prefix-and-final-b | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "formatter-with-an-identical-prefix-and-final-a", "source": "./plugins/formatter-with-an-identical-prefix-and-final-a", "version": "1.0.0", "description": "東京 é 👩‍💻" },
          { "name": "formatter-with-an-identical-prefix-and-final-b", "source": "./plugins/formatter-with-an-identical-prefix-and-final-b", "version": "1.0.0", "description": "東京 é 👩‍💻" }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the project scope
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ formatter-with-an-identical-pref…  @tools  [user]
      東京 é 👩‍💻
      ❯ ○ formatter-with-an-identical-pref…  @tools  [user]
      東京 é 👩‍💻
      1\u20132 of 2
      """
    When the user presses "Enter Enter Enter" in the plugin browser
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | formatter-with-an-identical-prefix-and-final-b@tools | 1.0.0 | true |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id |
      | formatter-with-an-identical-prefix-and-final-b@tools |
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the config and installation record bytes of the project scope are unchanged
    Then the staged skills directory of the user scope holds these files:
      | file | text |
      | formatter-with-an-identical-prefix-and-final-b-skill/ | |
      | formatter-with-an-identical-prefix-and-final-b-skill/SKILL.md | ---\nname: formatter-with-an-identical-prefix-and-final-b-skill\ndescription: A skill of formatter-with-an-identical-prefix-and-final-b 1.0.0.\npi-claude-marketplace: {"names":["formatter-with-an-identical-prefix-and-final-b:formatter-with-an-identical-prefix-and-final-b-skill","formatter-with-an-identical-prefix-and-final-b-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/formatter-with-an-identical-prefix-and-final-b","pluginData":"{agent dir}/pi-claude-marketplace/data/tools/formatter-with-an-identical-prefix-and-final-b"}\n---\n\nVersion 1.0.0.\n |
    Then the git host receives no request

  Scenario Outline: Catalog text fits the terminal cell boundary
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "<description>" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user resizes pi's terminal to 79 columns and 24 rows
    Then the browser shows its compact header and the "<content>" description
    When the user resizes pi's terminal to 80 columns and 24 rows
    Then the browser shows its wide header and the "<content>" description
    When the user presses "Enter Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

    Examples:
      | description | content |
      | | empty |
      | \u0001\u0085\t\u2066\u2029 | empty |
      | 東京 é 👩‍💻 | 東京 é 👩‍💻 |

  Scenario Outline: A small terminal cannot activate a hidden install
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user resizes pi's terminal to <columns> columns and <rows> rows
    Then the browser shows the resize message for <columns> columns and <rows> rows
    When the terminal sends enter and up to the hidden form
    When the user resizes pi's terminal to 60 columns and 20 rows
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
      ❯ Install
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

    Examples:
      | columns | rows |
      | 59 | 20 |
      | 60 | 19 |
      | 59 | 19 |

  Scenario Outline: A small terminal returns to the editor on <key>
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Enter Enter" in the plugin browser
    When the user resizes pi's terminal to <columns> columns and <rows> rows
    Then the browser shows the resize message for <columns> columns and <rows> rows
    When the user presses "<key>" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged

    Examples:
      | columns | rows | key |
      | 59 | 20 | Escape |
      | 60 | 19 | Ctrl+C |

  Scenario: A released key never confirms installation
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    Given both scopes' declarations and staged files are remembered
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
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Install
      """
    When the terminal sends an enter release and a secondary mouse button report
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
      ❯ Install
      """
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request
    Then both scopes' declarations and staged files are unchanged
