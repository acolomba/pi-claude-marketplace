Feature: Plugin browse

  Browse opens an interactive picker only in the terminal UI, so any other mode refuses it and
  names the list command instead. The scenarios run the real extension in a headless Pi in rpc
  mode and read its JSON results. In a real terminal the picker opens, and a driver reads its rows
  from the screen and chooses or cancels as the user does.

  Scenario: The plugin picker shows the display name, and its action screen the install key, author, description, and links
    Given the marketplace "acme" is published as a dir source
    Given the marketplace "acme" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 2.0.0   |
    Given the published plugin "alpha" of the marketplace "acme" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","displayName":"Alpha Tools","description":"Formats code on every save.","author":{"name":"Ann Author","email":"ann@example.com","url":"https://ann.example"},"homepage":"https://example.com/alpha","repository":"https://github.com/acme/alpha"}
      """
    Given the marketplace "acme" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "acme [user]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in acme [user]" with these rows:
      | label                   | description |
      | [available] Alpha Tools | 1.0.0       |
      | [available] beta        | 2.0.0       |
    When the user chooses "[available] Alpha Tools" in the plugin picker
    Then the plugin picker shows this text above its rows:
      """
      alpha@acme
      Version: 1.0.0
      Author: Ann Author
      Formats code on every save.
      Homepage: https://example.com/alpha
      Repository: https://github.com/acme/alpha
      """
    Then the plugin picker shows the screen "Action: Alpha Tools" with these rows:
      | label   | description                            |
      | Install | install alpha@acme (choose scope next) |
      | Info    | info alpha@acme --scope user           |
    When the user chooses "Info" in the plugin picker
    Then pi's terminal shows this result of the command:
      """
      ● acme [user] <no autoupdate>
        ○ alpha v1.0.0 (available)
          Formats code on every save.
          display name: Alpha Tools
          author: Ann Author <ann@example.com> (https://ann.example/)
          homepage: https://example.com/alpha
          repository: https://github.com/acme/alpha
          skills: alpha-skill
      """

  Scenario: Two plugins with one display name stay apart in the plugin picker
    Given the marketplace "acme" is published as a dir source
    Given the marketplace "acme" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 2.0.0   |
    Given the marketplace "acme" publishes this manifest:
      """
      {
        "name":"acme","owner":{"name":"features"},
        "plugins":[
          {"name":"alpha","source":"./plugins/alpha","displayName":"Tools","version":"1.0.0"},
          {"name":"beta","source":"./plugins/beta","displayName":"Tools","version":"2.0.0"}
        ]
      }
      """
    Given the marketplace "acme" is added to the user scope
    Given the user has run "/claude:plugin install alpha@acme --scope user"
    Given the user has run "/claude:plugin install beta@acme --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "acme [user]" in the plugin picker
    Then the plugin picker shows the screen "Plugins in acme [user]" with these rows:
      | label             | description |
      | [installed] Tools | 1.0.0       |
      | [installed] Tools | 2.0.0       |
    When the user opens the selected plugin in the picker and sees "Action: Tools"
    Then the plugin picker shows this text above its rows:
      """
      alpha@acme
      Version: 1.0.0
      """
    When the user chooses "Uninstall" in the plugin picker
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | beta@acme | 2.0.0   | true    |

  Scenario: Add a local marketplace and install through a resized browser
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name | version |
      | lint | 2.0.0   |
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
    When the user opens the selected plugin in the picker and sees "Action: lint @ extras"
    Then the plugin picker shows the screen "Action: lint @ extras" with these rows:
      | label   | description                             |
      | Install | install lint@extras (choose scope next) |
      | Info    | info lint@extras --scope project         |
    When the user chooses "Install" in the plugin picker
    When the user chooses "Project" in the plugin picker
    Then the installation record of the project scope holds these plugins:
      | id          | version | enabled |
      | lint@extras | 2.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id          |
      | lint@extras |
    Then the config and installation record bytes of the user scope are unchanged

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
    When the user runs "/claude:plugin browse"
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in rpc mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |

  Scenario: The plugin command with no subcommand is refused as browse outside the terminal UI
    When the user runs "/claude:plugin"
    Then the result has these fields:
      | kind         | usage-error                                                         |
      | severity     | error                                                               |
      | needs reload | false                                                               |
      | message      | Browse is unavailable in rpc mode. Use /claude:plugin list instead. |
      | usage        | Usage: /claude:plugin browse                                        |

  Scenario: Browse with an argument is rejected
    When the user runs "/claude:plugin browse extra"
    Then the result has these fields:
      | kind         | usage-error                  |
      | severity     | error                        |
      | needs reload | false                        |
      | message      | browse takes no arguments.   |
      | usage        | Usage: /claude:plugin browse |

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

  Scenario: Choosing Disable in the terminal picker turns an installed plugin off
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [user]" in the plugin picker
    When the user chooses "[installed] app" in the plugin picker
    When the user chooses "Disable" in the plugin picker
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |

  Scenario: Choosing Enable in the terminal picker turns a disabled plugin on
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin disable app@tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [user]" in the plugin picker
    When the user chooses "[disabled] app" in the plugin picker
    When the user chooses "Enable" in the plugin picker
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Choosing Uninstall in the terminal picker uninstalls the plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lint | 2.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin install lint@tools --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "tools [user]" in the plugin picker
    When the user chooses "[installed] app" in the plugin picker
    When the user chooses "Uninstall" in the plugin picker
    Then the installation record of the user scope holds these plugins:
      | id         | version | enabled |
      | lint@tools | 2.0.0   | true    |
