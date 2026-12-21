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
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/extras --scope project" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● extras [project] (added)
      """
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name   | source                     |
      | extras | {home}/marketplaces/extras |
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "extras [project]" in the plugin picker
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user focuses "[available] lint" in the plugin picker
    When the user focuses "[available] formatter-with-a-l" in the plugin picker
    When the user focuses "[available] lint" in the plugin picker
    When the user opens the selected plugin in the picker and sees "Action: lint @ extras"
    Then the plugin picker shows the screen "Action: lint @ extras" with these rows:
      | label   | description                             |
      | Install | install lint@extras (choose scope next) |
      | Info    | info lint@extras --scope project         |
    When the user chooses "Install" in the plugin picker
    When the user chooses "Project" in the plugin picker
    Then the plugin picker shows this result:
      """
      Install lint@extras [project/base]
      ● extras [project]
        ● lint v2.0.0 (installed)

      /reload to pick up changes
      → Info
      enter info • esc back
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
    When the user opens the selected plugin in the picker and sees "Info lint@extras [project]"
    When the user cancels the plugin picker
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then pi's terminal shows this result of the command:
      """
      ● extras [project]
        ● lint v2.0.0 (installed)

      ● user-tools [user]

      Plugin list: 1 success
      """
    Then the plugin picker is closed without a duplicate notice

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
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "extras [project]" in the plugin picker
    When the user resizes pi's terminal to 80 columns and 24 rows
    When the user focuses "[available] lint" in the plugin picker
    When the user focuses "[available] formatter-with-a-l" in the plugin picker
    When the user focuses "[available] lint" in the plugin picker
    When the user opens the selected plugin in the picker and sees "Action: lint @ extras"
    Then the plugin picker shows the screen "Action: lint @ extras" with these rows:
      | label   | description                             |
      | Install | install lint@extras (choose scope next) |
      | Info    | info lint@extras --scope project         |
    When the user chooses "Install" in the plugin picker
    When the user confirms "Project" twice in one burst in the plugin picker
    Then the plugin picker shows this result:
      """
      Install lint@extras [project/base]
      ● extras [project]
        ● lint v2.0.0 (installed)

      /reload to pick up changes
      → Info
      enter info • esc back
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
    When the user opens the selected plugin in the picker and sees "Info lint@extras [project]"
    When the user cancels the plugin picker
    When the user runs "/claude:plugin list --installed" in the same terminal after closing the plugin picker
    Then pi's terminal shows this result of the command:
      """
      ● extras [project]
        ● lint v2.0.0 (installed)

      ● user-tools [user]

      Plugin list: 1 success
      """
    Then the plugin picker is closed without a duplicate notice
    When the user quits pi after browsing
    Then the plugin picker attempts to lock the project scope 1 time during confirmation

  Scenario: The plugin picker uses its requested width in a running terminal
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
    Then the plugin picker shows the screen "Browse Claude Plugin Marketplaces" with these rows:
      | label            | description                              |
      | extras [project] | 1 available -- {home}/marketplaces/extras |
    When the user cancels the plugin picker
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin picker terminal is 240 columns by 24 rows
    Then the plugin picker shows the screen "Browse Claude Plugin Marketplaces" with these rows:
      | label            | description                              |
      | extras [project] | 1 available -- {home}/marketplaces/extras |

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

  Scenario: A bare plugin command opens the terminal picker on both scopes' marketplaces with the plugins each offers and has installed (D-BG-1201)
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name  | version |
      | lint  | 2.0.0   |
      | fmt   | 1.0.0   |
      | ghost | 3.0.0   |
    Given the marketplace "extras" publishes this manifest:
      """
      {
        "name": "extras",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "lint", "source": "./plugins/lint", "version": "2.0.0" },
          { "name": "fmt", "source": "./plugins/fmt", "version": "1.0.0" },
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
    Then the plugin picker shows the screen "Browse Claude Plugin Marketplaces" with these rows:
      | label            | description                                             |
      | extras [project] | 3 available • 1 installed -- {home}/marketplaces/extras |
      | tools [user]     | 1 available -- {home}/marketplaces/tools                |
      | broken [user]    | {home}/marketplaces/broken                              |
    When the user chooses "extras [project]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in extras [project]" with these rows:
      | label               | description     |
      | [installed] fmt     | 1.0.0           |
      | [unavailable] ghost | not installable |
      | [available] lint    | 2.0.0           |
    When the user chooses "[installed] fmt" in the plugin picker
    Then the plugin picker shows the screen "Action: fmt @ extras" with these rows:
      | label     | description                          |
      | Uninstall | uninstall fmt@extras --scope project |
      | Disable   | disable fmt@extras --scope project   |
      | Info      | info fmt@extras --scope project      |

  Scenario: Choosing User (global) in the terminal picker installs the plugin in the user scope (D-BG-1203)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [user]" in the plugin picker
    When the user chooses "[available] app" in the plugin picker
    Then the plugin picker shows the screen "Action: app @ tools" with these rows:
      | label   | description                           |
      | Install | install app@tools (choose scope next) |
      | Info    | info app@tools --scope user           |
    When the user chooses "Install" in the plugin picker
    Then the plugin picker shows the screen "Install app @ tools: Select Scope" with these rows:
      | label         | description                                                                          |
      | Project local | Install in the local config (.pi/claude-plugins.local.json, gitignored, this repo on |
      | Project       | Install in the base config (.pi/claude-plugins.json, for all collaborators on this r |
      | User (global) | Install in the user scope's base config (~/.pi/agent/claude-plugins.json, all projec |
    When the user chooses "User (global)" in the plugin picker
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    When the user runs "/claude:plugin list --installed"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope | version |
      | tools            | user              | app@tools | app  | installed |         | user  | 1.0.0   |

  Scenario: Choosing Project in the terminal picker installs the plugin and declares it in the project's base config
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "extras [project]" in the plugin picker
    When the user chooses "[available] lint" in the plugin picker
    When the user chooses "Install" in the plugin picker
    When the user chooses "Project" in the plugin picker
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id          |
      | lint@extras |
    Then the "claude-plugins.local.json" file of the project scope does not exist
    When the user runs "/claude:plugin list --installed"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status    | reasons | scope   | version |
      | extras           | project           | lint@extras | lint | installed |         | project | 2.0.0   |

  Scenario: Choosing Project local in the terminal picker installs the plugin and declares it in the project's local config
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "extras [project]" in the plugin picker
    When the user chooses "[available] lint" in the plugin picker
    When the user chooses "Install" in the plugin picker
    When the user chooses "Project local" in the plugin picker
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id          |
      | lint@extras |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    When the user runs "/claude:plugin list --installed"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name | status    | reasons | scope   | version |
      | extras           | project           | lint@extras | lint | installed |         | project | 2.0.0   |

  Scenario: Cancelling the terminal picker at the install scope leaves both scopes as they were
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "extras [project]" in the plugin picker
    When the user chooses "[available] lint" in the plugin picker
    When the user chooses "Install" in the plugin picker
    When the user cancels the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Cancelling the terminal picker on its first screen leaves both scopes as they were
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
    Given the marketplace "extras" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user cancels the plugin picker
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Browsing in the terminal with no marketplace added shows an empty marketplace list
    When the user runs "/claude:plugin browse" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      (no marketplaces)
      """

  Scenario: Choosing the project's copy of a path marketplace that the user scope also added lists the plugins the project installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [project]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in tools [project]" with these rows:
      | label            | description |
      | [available] app  | 1.0.0       |
      | [installed] lint | 2.0.0       |

  Scenario: Choosing the user's copy of a path marketplace that the project also added lists only the plugins the user scope installed
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lint@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [user]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in tools [user]" with these rows:
      | label            | description |
      | [installed] app  | 1.0.0       |
      | [available] lint | 2.0.0       |
