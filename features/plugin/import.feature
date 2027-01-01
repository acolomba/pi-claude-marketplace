Feature: Plugin import

  Import brings the extra known marketplaces and the enabled plugins of a
  Claude Code settings file into a scope. The settings file lives in the
  sandbox, and a local marketplace stands in for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source

  Scenario: Import reads the catalog file that the settings name and installs its plugin
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "file", "path": "{home}/marketplaces/fixtures/.claude-plugin/marketplace.json" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | added              | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                                                       |
      | fixtures | {home}/marketplaces/fixtures/.claude-plugin/marketplace.json |
    Then the git host receives no request

  Scenario: Import adds a catalog from the settings without a download
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "tools": {
            "source": { "source": "settings", "name": "tools", "owner": { "name": "Acme" }, "plugins": [] }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these marketplaces:
      | name  | scope | status |
      | tools | user  | added  |
    Then the git host receives no request

  Scenario: Import preserves two scoped copies of the same plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [{ "name": "app", "source": "./plugins/app", "version": "2.0.0" }]
      }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true, "off@tools": false },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/tools" } }
      }
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": { "tools": { "directory": "{home}/marketplaces/fixtures" } }
      }
      """
    When the user runs "/claude:plugin import"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 4       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id        | name | version | status    | reasons | scope   |
      | tools            | project           | added              | app@tools | app  | 1.0.0   | installed |         | project |
      | tools            | user              | added              | app@tools | app  | 2.0.0   | installed |         | user    |
    When the user runs "/claude:plugin import"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | false   |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 4       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id        | name | status  | reasons           | scope   |
      | tools            | project           | skipped            | already added       | app@tools | app  | skipped | already installed | project |
      | tools            | user              | skipped            | already added       | app@tools | app  | skipped | already installed | user    |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the staged skills directory of the project scope holds these files:
      | file               | text                                                                                                                                                                                                                                                                         |
      | app-skill/         |                                                                                                                                                                                                                                                                              |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 1.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/app","pluginData":"{project dir}/.pi/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 1.0.0.\n |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                       |
      | tools | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id        |
      | app@tools |
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |
    Then the staged skills directory of the user scope holds these files:
      | file               | text                                                                                                                                                                                                                                                                      |
      | app-skill/         |                                                                                                                                                                                                                                                                           |
      | app-skill/SKILL.md | ---\nname: app-skill\ndescription: A skill of app 2.0.0.\npi-claude-marketplace: {"names":["app:app-skill","app-skill"],"pluginRoot":"{home}/marketplaces/fixtures/plugins/app","pluginData":"{agent dir}/pi-claude-marketplace/data/tools/app"}\n---\n\nVersion 2.0.0.\n |

  Scenario: Import keeps the good scope when another source cannot be mapped
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true },
        "extraKnownMarketplaces": { "fixtures": { "directory": "{home}/marketplaces/fixtures" } }
      }
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@remote": true },
        "extraKnownMarketplaces": {
          "remote": { "source": { "source": "file", "url": "https://example.test/catalog.json" } }
        }
      }
      """
    Given the files of the user scope are remembered
    When the user runs "/claude:plugin import"
    Then the command reports these results:
      | kind       | severity | needs reload | tally label | tally failures | tally warnings | tally success count | header                        | lines                                                                                        |
      | cascade    | info     | true         | Import      | 0              | 0              | 2                   |                               |                                                                                              |
      | diagnostic | warning  | false        |             |                |                |                     | 1 import diagnostic surfaced. | Skipping Claude marketplace "remote" because its source is missing, invalid, or unsupported. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id           | name | version | status    | reasons | scope   |
      | fixtures         | project           | added              | app@fixtures | app  | 1.0.0   | installed |         | project |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@fixtures | 1.0.0   | true    |
    Then the files of the user scope are unchanged

  Scenario: Import replaces an existing hosted marketplace from a changed URL
    Given the marketplace "tools" is published as a hosted source
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "replacement" is published as a hosted source
    Given the marketplace "replacement" publishes this manifest:
      """
      {"owner":{"name":"fixtures"}, "name": "tools", "plugins": [] }
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "tools": {
            "source": { "source": "url", "url": "https://{git host}/acme/replacement/marketplace.json" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | false   |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 1       |
    Then the result lists these marketplaces:
      | name  | scope | status |
      | tools | user  | added  |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                                             |
      | tools | https://{git host}/acme/replacement/marketplace.json |

  Scenario: Importing settings that declare an ssh git marketplace adds it over ssh
    Given the marketplace "tools" is published as a url source
    Given the user's ssh authenticates to "127.0.0.1" as "acme"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "tools": {
            "source": { "source": "git", "url": "ssh://git@127.0.0.1/acme/tools.git" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | false   |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 1       |
    Then the result lists these marketplaces:
      | name  | scope | status |
      | tools | user  | added  |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                             |
      | tools | ssh://git@127.0.0.1/acme/tools.git |
    Then the user's ssh receives these launches:
      | argv                                                                                                                  |
      | -o BatchMode=yes -o StrictHostKeyChecking=yes -o SendEnv=GIT_PROTOCOL git@127.0.0.1 git-upload-pack '/acme/tools.git' |
    Then the git host receives no request

  Scenario: Importing the user's claude code settings adds their marketplace and installs their enabled plugin
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | added              | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Importing the project's claude code settings adds their marketplace and installs their enabled plugin in the project scope
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope project"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | reasons | scope   |
      | fixtures         | project           | added              | demo@fixtures | demo | 1.0.0   | installed |         | project |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Importing two names for one new source reports the plugin under the absent name
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true, "demo@other": true },
        "extraKnownMarketplaces": {
          "fixtures": { "directory": "{home}/marketplaces/fixtures" },
          "other": { "directory": "{home}/marketplaces/fixtures" }
        }
      }
      """
    When the user runs "/claude:plugin import --scope project"
    Then the result has these fields:
      | kind                | cascade                        |
      | severity            | error                          |
      | needs reload        | true                           |
      | summary             | Some operations have failed.   |
      | tally label         | Import                         |
      | tally failures      | 2                              |
      | tally warnings      | 0                              |
      | tally success count | 2                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | scope   | cause chain                                          | cause truncated | leaks | reasons | rollback partial |
      | fixtures         | project           | added              | demo@fixtures | demo | 1.0.0   | installed | project |                                                      |                 |       |         |                  |
      | other            | project           | failed             | demo@other    | demo |         | failed    | project | Marketplace "other" is not added in the project scope. | false           |       |         |                  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Importing leaves out a plugin the claude code settings disable
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | tool | 2.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true, "tool@fixtures": false },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | added              | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Importing the same claude code settings a second time skips the marketplace and the plugin it already holds
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    Given the user has run "/claude:plugin import --scope user"
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | false   |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | status  | reasons           | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | skipped | already installed | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Importing reports an enabled plugin the marketplace does not offer and installs the rest
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "ghost@fixtures": true, "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade                             |
      | severity            | warning                             |
      | summary             | A plugin operation needs attention. |
      | needs reload        | true                                |
      | tally label         | Import                              |
      | tally failures      | 0                                   |
      | tally warnings      | 1                                   |
      | tally success count | 2                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | version | status      | reasons         | scope |
      | fixtures         | user              | added              | demo@fixtures  | demo  | 1.0.0   | installed   |                 | user  |
      | fixtures         | user              | added              | ghost@fixtures | ghost |         | unavailable | not in manifest |       |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Importing reports a plugin pi supports only in part as unavailable with the reason install gives
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade                             |
      | severity            | warning                             |
      | summary             | A plugin operation needs attention. |
      | needs reload        | false                               |
      | tally label         | Import                              |
      | tally failures      | 0                                   |
      | tally warnings      | 1                                   |
      | tally success count | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons               |
      | fixtures         | user              | added              | demo@fixtures | demo | unavailable | unsupported component |
    Then the user scope has no installed plugins

  Scenario: Importing the project scope reads only the project's claude code settings and changes only the project scope
    Given a config in scope user and layer local, with this text:
      """
      { "schemaVersion": 1, "autoapply": false }
      """
    Given the files of the user scope are remembered
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@other": true },
        "extraKnownMarketplaces": {
          "other": {
            "source": { "source": "directory", "path": "{home}/marketplaces/other" }
          }
        }
      }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "tool@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope project"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | reasons | scope   |
      | fixtures         | project           | added              | tool@fixtures | tool | 2.0.0   | installed |         | project |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | tool@fixtures | 2.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope does not exist
    Then the import leaves no installation record in the user scope
    Then the files of the user scope are unchanged
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 2.0.0. |

  Scenario: Importing the user scope reads only the user's claude code settings and changes only the user scope
    Given a config in scope project and layer local, with this text:
      """
      { "schemaVersion": 1, "autoapply": false }
      """
    Given the files of the project scope are remembered
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "tool@other": true },
        "extraKnownMarketplaces": {
          "other": {
            "source": { "source": "directory", "path": "{home}/marketplaces/other" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | added              | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the import leaves no installation record in the project scope
    Then the files of the project scope are unchanged
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Importing a plugin of a marketplace the scope already holds installs the plugin under the skipped marketplace
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Importing a plugin whose installed dependency moves to a version that needs a new dependency installs that dependency too
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | aaa  | 1.0.0   |              |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install aaa@fixtures --scope user"
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | aaa@^2.0.0   |
      | aaa  | 2.0.0   | fff          |
      | fff  | 1.0.0   |              |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id           | name         | status    | reasons                 | scope | version | from  | to    | cause chain                                                              | cause truncated | leaks | rollback partial |
      | fixtures         | user              | skipped            | already added       | app@fixtures | app          | installed |                         | user  | 1.0.0   |       |       |                                                                          |                 |       |                  |
      | fixtures         | user              | skipped            | already added       | fff@fixtures | fff@fixtures | installed |                         | user  | 1.0.0   |       |       |                                                                          |                 |       |                  |
      | fixtures         | user              | skipped            | already added       | aaa@fixtures | aaa@fixtures | updated   | dependency current copy | user  |         | 1.0.0 | 2.0.0 | constrained to the combined range (^2.0.0) -- required by "app@fixtures" | false           |       |                  |
    Then the installation record of the user scope holds these plugins:
      | id           | version | enabled |
      | aaa@fixtures | 2.0.0   | true    |
      | app@fixtures | 1.0.0   | true    |
      | fff@fixtures | 1.0.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:aaa-skill | A skill of aaa 2.0.0. |
      | /skill:app-skill | A skill of app 1.0.0. |
      | /skill:fff-skill | A skill of fff 1.0.0. |

  Scenario: Importing a plugin whose workflow would overwrite a user's saved workflow names the reason and moves no dependency
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | aaa  | 1.0.0   |              |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install aaa@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | aaa@^2.0.0   |
      | aaa  | 2.0.0   |              |
    Given the published plugin "app" of the marketplace "fixtures" has the workflow "bye" described as "Says goodbye." that returns "Goodbye from app."
    Given the user has saved the workflow file "app:bye.json" in the project by hand, with this text:
      """
      {"name":"app:bye","description":"Mine.","script":"return 1;"}
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin import --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id           | name | status | reasons             | scope   | cause chain                                                                                     | cause truncated | leaks | rollback partial |
      | fixtures         | project           | skipped            | already added       | app@fixtures | app  | failed | workflow name taken | project | workflow "app:bye" already exists, and no installation record this command could read claims it | false           |       |                  |
    Then the files of the project scope are unchanged

  Scenario: Importing a plugin the scope holds disabled enables it instead of reinstalling it
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | true    |
    Then the user scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Importing a partially installed plugin the scope holds disabled enables it as partially installed
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has an output style
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --partial"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | version | status              | reasons               | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | 1.0.0   | partially-installed | unsupported component | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the user scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Importing settings that enable a disabled plugin with a prompt hook on SessionStart names the hook type mismatch
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [
            { "hooks": [{ "type": "command", "command": "true" }, { "type": "prompt", "prompt": "Check the session." }] }
          ]
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | version | status    | reasons            | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | 1.0.0   | installed | hook type mismatch | user  |

  Scenario: Importing settings that enable a disabled plugin with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [{ "hooks": [{ "type": "command", "command": "true" }] }],
          "PostModelSwitch": [{ "matcher": "opus", "hooks": [{ "type": "command", "command": "true" }] }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | version | status    | reasons               | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | 1.0.0   | installed | hook matcher mismatch | user  |

  Scenario: Importing while another process holds the state lock of the scope fails as lock held and changes nothing
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    Given another process holds the state lock of the user scope
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind           | cascade                      |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Import                       |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id                | name     | status | reasons   | scope | cause chain                                                                                                                                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | user              | failed             | fixtures | fixtures | failed | lock held | user  | Another pi-claude-marketplace operation is in progress for user scope ({agent dir}/pi-claude-marketplace/.state-lock). Retry after it completes., Lock file is already being held | false           |       |                  |
    Then the import leaves no installation record in the user scope
    Then the user scope holds no marketplace checkout
    Then the "claude-plugins.json" file of the user scope does not exist

  Scenario: Importing a plugin whose moved dependency needs a disabled dependency keeps that dependency's disabled config entry
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | aaa  | 1.0.0   |              |
      | ddd  | 1.0.0   |              |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install aaa@fixtures --scope user"
    Given the user has run "/claude:plugin install ddd@fixtures --scope user"
    Given the user has run "/claude:plugin disable ddd@fixtures --scope user"
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | aaa@^2.0.0   |
      | aaa  | 2.0.0   | ddd          |
      | ddd  | 1.0.0   |              |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id           | enabled |
      | aaa@fixtures |         |
      | ddd@fixtures | false   |
      | app@fixtures |         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id           | name         | status    | reasons                               | scope | version | from  | to    | cause chain                                                              | cause truncated | leaks | rollback partial |
      | fixtures         | user              | skipped            | already added       | app@fixtures | app          | installed |                                       | user  | 1.0.0   |       |       |                                                                          |                 |       |                  |
      | fixtures         | user              | skipped            | already added       | ddd@fixtures | ddd@fixtures | installed | already installed, dependency enabled | user  | 1.0.0   |       |       |                                                                          |                 |       |                  |
      | fixtures         | user              | skipped            | already added       | aaa@fixtures | aaa@fixtures | updated   | dependency current copy               | user  |         | 1.0.0 | 2.0.0 | constrained to the combined range (^2.0.0) -- required by "app@fixtures" | false           |       |                  |

  Scenario: Importing a plugin whose second dependency move fails lists the move that landed
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | aaa  | 1.0.0   |              |
      | zzz  | 1.0.0   |              |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install aaa@fixtures --scope user"
    Given the user has run "/claude:plugin install zzz@fixtures --scope user"
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies          |
      | app  | 1.0.0   | zzz@^2.0.0,aaa@^2.0.0 |
      | aaa  | 2.0.0   |                       |
      | zzz  | 2.0.0   |                       |
    Given the published plugin "aaa" of the marketplace "fixtures" has an unreadable skill file
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id           | name         | status  | reasons                 | scope | version | from  | to    | cause chain                                                              | cause truncated | leaks | rollback partial |
      | fixtures         | user              | skipped            | already added       | app@fixtures | app          | failed  | dependency failed       | user  |         |       |       | Dependency "aaa@fixtures" did not move into ^2.0.0.                      | false           |       |                  |
      | fixtures         | user              | skipped            | already added       | zzz@fixtures | zzz@fixtures | updated | dependency current copy | user  |         | 1.0.0 | 2.0.0 | constrained to the combined range (^2.0.0) -- required by "app@fixtures" | false           |       |                  |
      | fixtures         | user              | skipped            | already added       | aaa@fixtures | aaa@fixtures | failed  |                         | user  | 1.0.0   |       |       | {unreadable skill file copy error}                                       | false           |       |                  |
    Then the installation record of the user scope holds these plugins:
      | id           | version | enabled |
      | aaa@fixtures | 1.0.0   | true    |
      | zzz@fixtures | 2.0.0   | true    |

  Scenario: Importing a plugin whose install moves a dependency lists every dependency the install added
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | aaa  | 1.0.0   |              |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install aaa@fixtures --scope user"
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies   |
      | app  | 1.0.0   | aaa@^2.0.0,ggg |
      | aaa  | 2.0.0   | fff            |
      | fff  | 1.0.0   |                |
      | ggg  | 1.0.0   |                |
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id           | name         | status    | reasons                 | scope | version | from  | to    | cause chain                                                              | cause truncated | leaks | rollback partial |
      | fixtures         | user              | skipped            | already added       | app@fixtures | app          | installed |                         | user  | 1.0.0   |       |       |                                                                          |                 |       |                  |
      | fixtures         | user              | skipped            | already added       | fff@fixtures | fff@fixtures | installed |                         | user  | 1.0.0   |       |       |                                                                          |                 |       |                  |
      | fixtures         | user              | skipped            | already added       | aaa@fixtures | aaa@fixtures | updated   | dependency current copy | user  |         | 1.0.0 | 2.0.0 | constrained to the combined range (^2.0.0) -- required by "app@fixtures" | false           |       |                  |
      | fixtures         | user              | skipped            | already added       | ggg@fixtures | ggg@fixtures | installed |                         | user  | 1.0.0   |       |       |                                                                          |                 |       |                  |
    Then the installation record of the user scope holds these plugins:
      | id           | version | enabled |
      | aaa@fixtures | 2.0.0   | true    |
      | app@fixtures | 1.0.0   | true    |
      | fff@fixtures | 1.0.0   | true    |
      | ggg@fixtures | 1.0.0   | true    |

  Scenario: Importing adds an extra known marketplace that no enabled plugin names
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is published as a dir source
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          },
          "tools": {
            "source": { "source": "directory", "path": "{home}/marketplaces/tools" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 3       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | added              | demo@fixtures | demo | 1.0.0   | installed |         | user  |
      | tools            | user              | added              |               |      |         |           |         |       |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
      | tools    | {home}/marketplaces/tools    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Importing settings that name a known marketplace under another name fails its plugin as not added
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@other": true },
        "extraKnownMarketplaces": {
          "other": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind           | cascade                      |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Import                       |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id         | name | status | reasons | scope | cause chain                                         | cause truncated | leaks | rollback partial |
      | other            | user              | failed             | demo@other | demo | failed |         | user  | Marketplace "other" is not added in the user scope. | false           |       |                  |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope declares no plugins

  Scenario: Importing settings that name a known marketplace by its recorded name keeps the name the config uses for it
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given a config in scope user and layer base, with these marketplaces:
      | name  | source                       | autoupdate |
      | other | {home}/marketplaces/fixtures |            |
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | other       | demo   |         |
    Given the user has run "/claude:plugin apply --scope user"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | status  | reasons           | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | skipped | already installed | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                       |
      | other | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id         |
      | demo@other |

  Scenario: Importing settings that also declare the recorded name of a known marketplace fails the other name's plugin as not added
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@other": true },
        "extraKnownMarketplaces": {
          "other": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          },
          "fixtures": {
            "source": { "source": "file", "url": "https://example.test/marketplace.json" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | summary                      | tally label | tally failures | tally warnings | header                        | lines                                                                                           |
      | cascade    | error    | false        | Some operations have failed. | Import      | 2              | 0              |                               |                                                                                                 |
      | diagnostic | warning  | false        |                              |             |                |                | 1 import diagnostic surfaced. | Skipping Claude marketplace "fixtures" because its source is missing, invalid, or unsupported.  |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id         | name | status | reasons | scope | cause chain                                         | cause truncated | leaks | rollback partial |
      | other            | user              | failed             | demo@other | demo | failed |         | user  | Marketplace "other" is not added in the user scope. | false           |       |                  |
    Then the user scope has no installed plugins

  Scenario: Importing two settings marketplaces that name one known marketplace's source reuses it with no row
    Given the marketplace "fixtures" is added to the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "other": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          },
          "twin": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists no marketplaces
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |

  Scenario: Importing settings that give a locally declared marketplace a new source updates that layer and keeps its installed plugins
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given a config in scope user and layer local, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a second marketplace declaring the name "fixtures" is ready to add from "fixtures-copy"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "formatter@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures-copy" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id                 | name      | version | status    | reasons | scope |
      | fixtures         | user              | added              | formatter@fixtures | formatter | 1.0.0   | installed |         | user  |
    Then the installation record of the user scope holds these plugins:
      | id                 | version | enabled |
      | demo@fixtures      | 1.0.0   | true    |
      | formatter@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.local.json" file of the user scope declares these marketplaces:
      | name     | source                            |
      | fixtures | {home}/marketplaces/fixtures-copy |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id                 |
      | demo@fixtures      |
      | formatter@fixtures |

  Scenario: Importing settings that give a known marketplace a directory that does not exist keeps the recorded marketplace
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the directory "fixtures-moved" to add does not exist
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures-moved" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |

  Scenario: Importing settings that give a known marketplace the source of another known marketplace keeps both as they are
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" is added to the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/tools" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | version | status    | reasons | scope |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | 1.0.0   | installed |         | user  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
      | tools    | {home}/marketplaces/tools    |

  Scenario: Importing settings that give a known marketplace a source whose manifest names another marketplace blocks its plugins and keeps the recorded marketplace
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/tools" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind           | cascade                      |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Import                       |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id                | name     | status | reasons | scope | cause chain                                                                    | cause truncated | leaks | rollback partial |
      | fixtures         | user              | failed             | fixtures          | fixtures | failed |         | user  | marketplace.json names the marketplace "tools", not "fixtures", which it replaces | false           |       |                  |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |

  Scenario: Importing an extra known marketplace with no supported source that no enabled plugin names reports a diagnostic and no marketplace
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "remote": {
            "source": { "source": "file", "url": "https://example.test/marketplace.json" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | header                        | lines                                                                                         |
      | cascade    | info     | false        |                               |                                                                                               |
      | diagnostic | warning  | false        | 1 import diagnostic surfaced. | Skipping Claude marketplace "remote" because its source is missing, invalid, or unsupported.  |

  Scenario: Importing refuses while the user scope's installation record is of another generation and shows no state file path (GEN-03)
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    Given the import state of the user scope has an unsupported schema version
    When the user runs "/claude:plugin import --scope user"
    Then the command reports these results:
      | kind                     | severity | needs reload | scope | found |
      | state-generation-refused | error    | false        | user  | 999   |
    Then the command result contains no absolute sandbox path

  @mcp
  Scenario: Importing a plugin whose install rollback cannot finish names the rollback phase
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has a read-only skill directory
    Given a directory blocks the mcp-adapter.json file of the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade                        |
      | severity            | error                          |
      | needs reload        | false                          |
      | summary             | A plugin operation has failed. |
      | tally label         | Import                         |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | tally success count | 1                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status | reasons          | scope | cause chain                                                  | cause truncated | leaks      | rollback partial                                                                                            |
      | fixtures         | user              | added              | demo@fixtures | demo | failed | rollback partial | user  | {mcp-adapter.json read error}, {mcp-adapter.json read error} | false           | demo-skill | [{"phase":"skills","cause":{"causeChain":["{read-only skill directory removal error}"],"truncated":false}}] |
    Then the installation record of the user scope holds no plugins
    Then the user scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  @mcp
  Scenario: Importing a disabled plugin whose enable rollback cannot finish names the rollback phase
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the published plugin "demo" of the marketplace "fixtures" has a read-only skill directory
    Given a directory blocks the mcp-adapter.json file of the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade                        |
      | severity            | error                          |
      | needs reload        | false                          |
      | summary             | A plugin operation has failed. |
      | tally label         | Import                         |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | tally success count | 1                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id            | name | status | reasons          | scope | cause chain                                                  | cause truncated | leaks      | rollback partial                                                                                            |
      | fixtures         | user              | skipped            | already added       | demo@fixtures | demo | failed | rollback partial | user  | {mcp-adapter.json read error}, {mcp-adapter.json read error} | false           | demo-skill | [{"phase":"skills","cause":{"causeChain":["{read-only skill directory removal error}"],"truncated":false}}] |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |

  @mcp
  Scenario: Importing a plugin whose dependency rollback cannot finish names the dependency and its rollback phase
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "fixtures" has a read-only skill directory
    Given a directory blocks the mcp-adapter.json file of the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade                             |
      | severity            | error                               |
      | needs reload        | false                               |
      | summary             | Some plugin operations have failed. |
      | tally label         | Import                              |
      | tally failures      | 2                                   |
      | tally warnings      | 0                                   |
      | tally success count | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id           | name         | status | reasons           | scope | cause chain                                                  | cause truncated | leaks     | rollback partial                                                                                            |
      | fixtures         | user              | added              | app@fixtures | app          | failed | dependency failed | user  |                                                              |                 |           |                                                                                                             |
      | fixtures         | user              | added              | lib@fixtures | lib@fixtures | failed | rollback partial  | user  | {mcp-adapter.json read error}, {mcp-adapter.json read error} | false           | lib-skill | [{"phase":"skills","cause":{"causeChain":["{read-only skill directory removal error}"],"truncated":false}}] |
    Then the installation record of the user scope holds no plugins

  @mcp
  Scenario: Importing two plugins whose shared dependency rollback cannot finish names that dependency once
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | tool | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "fixtures" has a read-only skill directory
    Given a directory blocks the mcp-adapter.json file of the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "app@fixtures": true, "tool@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade                             |
      | severity            | error                               |
      | needs reload        | false                               |
      | summary             | Some plugin operations have failed. |
      | tally label         | Import                              |
      | tally failures      | 3                                   |
      | tally warnings      | 0                                   |
      | tally success count | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name         | status | reasons           | scope | cause chain                                                  | cause truncated | leaks     | rollback partial                                                                                            |
      | fixtures         | user              | added              | app@fixtures  | app          | failed | dependency failed | user  |                                                              |                 |           |                                                                                                             |
      | fixtures         | user              | added              | lib@fixtures  | lib@fixtures | failed | rollback partial  | user  | {mcp-adapter.json read error}, {mcp-adapter.json read error} | false           | lib-skill | [{"phase":"skills","cause":{"causeChain":["{read-only skill directory removal error}"],"truncated":false}}] |
      | fixtures         | user              | added              | tool@fixtures | tool         | failed | dependency failed | user  |                                                              |                 |           |                                                                                                             |
    Then the installation record of the user scope holds no plugins

  Scenario: Importing a Claude Code config whose github plugin the git host asks a credential for fails as authentication required with the cause an install shows
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the git host requires the user "alice" with the password "pw-word" for the plugin "ghp"
    Given the marketplace "gits" is added to the user scope
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "ghp@gits": true },
        "extraKnownMarketplaces": {
          "gits": {
            "source": { "source": "directory", "path": "{home}/marketplaces/gits" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade                        |
      | severity            | error                          |
      | needs reload        | false                          |
      | summary             | A plugin operation has failed. |
      | tally label         | Import                         |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | tally success count | 1                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id       | name | status | reasons                 | scope | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | cause truncated | clone note | clone url                       |
      | gits             | user              | skipped            | already added       | ghp@gits | ghp  | failed | authentication required | user  |       |                  | git clone --depth failed: https-auth, exit code 128, HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, for example a personal access token. This extension runs git with terminal prompts and askpass programs turned off, and it tells credential helpers not to prompt. So git can only use a credential that it gets without asking you, such as one that a credential helper already holds., git printed: {git output}, fetched https://{git host}/acme/ghp.git | false           | via-https  | https://github.com/acme/ghp.git |
    Then the user scope has no installed plugins

  Scenario Outline: Importing settings that declare a <source form> marketplace at a <ref kind> adds it at that ref
    Given the marketplace "tools" is published as a <source kind> source
    Given the marketplace "tools" has the description "Tools for formatting"
    Given the <ref kind> "<ref>" of the marketplace "tools" has the description "Pinned tools"
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "tools": {
            "source": { "source": "<source form>", "<address field>": "<address>", "ref": "<ref>" }
          }
        }
      }
      """
    Given the user has run "/claude:plugin import --scope user"
    When the user runs "/claude:plugin marketplace info tools --scope user"
    Then the marketplace info result has these fields:
      | kind                    | marketplace-info |
      | name                    | tools            |
      | scope                   | user             |
      | details autoupdate      | false            |
      | details last updated at | {scenario time}  |
      | source kind             | <source kind>    |
      | source abs path         |                  |
      | source url              | <source url>     |
      | source owner            | <source owner>   |
      | source repo             | <source repo>    |
      | source ref              | <ref>            |
      | description             | Pinned tools     |
      | owner name              | features         |
      | severity                | info             |
      | needs reload            | false            |

    @url
    Examples:
      | source kind | source form | address field | address                           | ref kind | ref    | source url                    | source owner | source repo |
      | url         | git         | url           | https://{git host}/acme/tools.git | branch   | stable | https://{git host}/acme/tools |              |             |
      | url         | git         | url           | https://{git host}/acme/tools.git | tag      | v1     | https://{git host}/acme/tools |              |             |

    @github
    Examples:
      | source kind | source form | address field | address    | ref kind | ref    | source url | source owner | source repo |
      | github      | github      | repo          | acme/tools | branch   | stable |            | acme         | tools       |
      | github      | github      | repo          | acme/tools | tag      | v1     |            | acme         | tools       |

  Scenario: Importing the user scope reads the claude code settings from the folder that CLAUDE_CONFIG_DIR names
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name              | value                 |
      | CLAUDE_CONFIG_DIR | {project dir}/.claude |
    Given the marketplace "tools" is published as a dir source
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "extraKnownMarketplaces": {
          "tools": {
            "source": { "source": "directory", "path": "{home}/marketplaces/tools" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | false   |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 1       |
    Then the result lists these marketplaces:
      | name  | scope | status |
      | tools | user  | added  |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |

  Scenario: Import warns about malformed settings without showing any part of a header value
    Given the claude code settings file of the user scope holds this text:
      """
      {"extraKnownMarketplaces":{"tools":{"source":{"source":"url","headers":{"Authorization":secretToken}}}}}
      """
    When the user runs "/claude:plugin import --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | header                        | lines                                         |
      | cascade    | info     | false        |                               |                                               |
      | diagnostic | warning  | false        | 1 import diagnostic surfaced. | Ignoring malformed Claude base settings JSON. |
