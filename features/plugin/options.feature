Feature: Plugin options

  A plugin's userConfig options take their declared default. A plugin installs without --partial,
  also when a required option has no value (D-PO3-01). Options that an install record holds in a
  form that does not parse are reported as unreadable until the plugin is enabled or reinstalled
  again (D-PG10-25). A value that the user saved in claude-plugins.json and that does not fit its
  option is reported with its reason, and so are saved values that cannot be read (D-PO1-08). After
  a change of a saved value, one reload brings the new value to every part of a plugin (D-PO2-01,
  D-PO2-05).
  A local marketplace stands in for a published one, and a scripted model and a stub server for
  real ones.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: A plugin whose options all have a default installs without --partial (PG-CORE-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind                   | cascade                                                                                  |
      | severity               | info                                                                                     |
      | needs reload           | true                                                                                     |
      | unset options count    | 1                                                                                        |
      | unset options required | 0                                                                                        |
      | advisories             | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: A plugin whose option has no title is unavailable (PG-CORE-03, D-PG10-20)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": { "mode": { "type": "string", "default": "fast" } } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons          | cause chain                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | invalid manifest | malformed plugin.json: userConfig: Invalid input | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: Installing a plugin with a malformed option with --partial is refused too (D-PG10-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": { "mode": { "type": "string", "default": "fast" } } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --partial"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons          | cause chain                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | invalid manifest | malformed plugin.json: userConfig: Invalid input | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: A plugin with a required option that has no value installs without --partial (D-PO3-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind                   | cascade                                                                                                |
      | severity               | info                                                                                                   |
      | needs reload           | true                                                                                                   |
      | unset options count    | 2                                                                                                      |
      | unset options required | 1                                                                                                      |
      | advisories             | 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: A plugin with an unset required option and a theme is partial for the theme alone (D-PO3-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "themes/dark.json" with this text:
      """
      {}
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project --partial"
    Then the result has these fields:
      | kind                   | cascade                                                                                                |
      | severity               | info                                                                                                   |
      | needs reload           | true                                                                                                   |
      | unset options count    | 2                                                                                                      |
      | unset options required | 1                                                                                                      |
      | advisories             | 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported component | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Info shows the options of a plugin that is not installed (D-PO3-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                              |
      | marketplace details autoupdate | false                                                                                                                                                                    |
      | marketplace name               | fixtures                                                                                                                                                                 |
      | marketplace scope              | project                                                                                                                                                                  |
      | needs reload                   | false                                                                                                                                                                    |
      | plugin components resolved     | true                                                                                                                                                                     |
      | plugin components skills       | demo-skill                                                                                                                                                               |
      | plugin id                      | demo@fixtures                                                                                                                                                            |
      | plugin name                    | demo                                                                                                                                                                     |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":false,"state":"not-set"},{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"not-set"}] |
      | plugin reasons                 |                                                                                                                                                                          |
      | plugin status                  | available                                                                                                                                                                |
      | plugin version                 | 1.0.0                                                                                                                                                                    |
      | severity                       | info                                                                                                                                                                     |

  Scenario: The bash tool's environment holds the option variable of a trusted project's plugin (D-PG10-11)
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                   |
      |       | bash | {"command": "printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""}                 |
      |       | bash | {"command": "printf %s \"$PI_CLAUDE_MARKETPLACE_OPTION_34f6bcb3de70f47b\""} |
      | Done. |      |                                                                             |
    When the user prompts "show the plugin options"
    Then the model receives these calls:
      | call | role        | text                                                                                      |
      | 1    | user        | show the plugin options                                                                   |
      | 2    | user        | show the plugin options                                                                   |
      | 2    | assistant   | tool call bash {"command":"printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""}                 |
      | 2    | tool result | bash returned: project:PI_CLAUDE_MARKETPLACE_OPTION_34f6bcb3de70f47b                      |
      | 3    | user        | show the plugin options                                                                   |
      | 3    | assistant   | tool call bash {"command":"printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""}                 |
      | 3    | tool result | bash returned: project:PI_CLAUDE_MARKETPLACE_OPTION_34f6bcb3de70f47b                      |
      | 3    | assistant   | tool call bash {"command":"printf %s \"$PI_CLAUDE_MARKETPLACE_OPTION_34f6bcb3de70f47b\""} |
      | 3    | tool result | bash returned: fast                                                                       |

  Scenario: In a project the user marked do not trust, only the user-scope plugin's option variable is set (D-PG10-23)
    Given pi runs with the scripted model in a project the user marked "do not trust"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "mine" is published as a dir source
    Given the marketplace "mine" offers these plugins:
      | name     | version |
      | personal | 1.0.0   |
    Given the published plugin "personal" of the marketplace "mine" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "personal",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "mine" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install personal@mine --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                   |
      |       | bash | {"command": "printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""} |
      | Done. |      |                                                             |
    When the user prompts "show the plugin options"
    Then the model receives these calls:
      | call | role        | text                                                                      |
      | 1    | user        | show the plugin options                                                   |
      | 2    | user        | show the plugin options                                                   |
      | 2    | assistant   | tool call bash {"command":"printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""} |
      | 2    | tool result | bash returned: user:PI_CLAUDE_MARKETPLACE_OPTION_17d4e1bcc7bbb7b4         |

  Scenario: An uninstalled plugin's option variable is gone after the command (D-PG10-11)
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope user"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                   |
      |       | bash | {"command": "printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""} |
      | Done. |      |                                                             |
    When the user prompts "show the plugin options"
    Then the model receives these calls:
      | call | role        | text                                                                      |
      | 1    | user        | show the plugin options                                                   |
      | 2    | user        | show the plugin options                                                   |
      | 2    | assistant   | tool call bash {"command":"printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""} |
      | 2    | tool result | bash returned: (no output)                                                |

  Scenario: Every reload warns about a plugin whose recorded options do not parse (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope holds plugin options that do not parse
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope   | cause chain                                                                                                                                                                                                                                  | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The plugin options in the install record of demo@fixtures do not parse (userConfig is not an object). Run /claude:plugin disable demo@fixtures --scope project and then /claude:plugin enable demo@fixtures --scope project to restore them. | false           |       |                  |

  Scenario: Every reload warns about a saved option value that does not fit (D-PO1-08)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 2, "min": 1, "max": 5 }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow", "count": "abc" } } }
      }
      """
    Given the config bytes of the user scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid options | project | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario: Every reload warns about saved options that cannot be read, and names the member of the file (D-PO1-08)
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | plain | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 2 }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install plain@fixtures --scope project"
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": ["demo@fixtures"]
      }
      """
    Given the config bytes of the user scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope   | cause chain                                                                                                                                                                     | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The saved values of mode, count cannot be read, because "pluginConfigs" in claude-plugins.json is not an object., Correct the user's claude-plugins.json, and then run /reload. | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario: A reload reports a broken config of the user once and warns about a project's plugin with options (D-PO1-08)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": slow } } } }
      """
    Given the config bytes of the user scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label       | tally failures | tally warnings |
      | cascade                   | error    | false        | Some operations have failed.        | Reconcile pending | 2              | 0              |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile         | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons          | scope   | cause chain                                                                                                                                         | cause truncated | leaks | rollback partial |
      | claude-plugins.json | user              | failed             | invalid manifest    | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | invalid manifest | user    | JSON parse failed                                                                                                                                   | false           |       |                  |
      | fixtures            | project           |                    |                     | demo@fixtures                           | demo                | failed | unreadable       | project | The saved values of mode cannot be read, because claude-plugins.json cannot be read., Correct the user's claude-plugins.json, and then run /reload. | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario: The plugin list marks a missing required value until the user saves it
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true },
          "limit": { "type": "number", "title": "Limit", "description": "The limit.", "required": true, "default": 0 },
          "color": { "type": "string", "title": "Color", "description": "The color." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires config | project | 1.0.0   |
    When the user runs "/claude:plugin search demo"
    Then the result lists these plugins:
      | marketplace | id            | name | status    | reasons         | scope   | version |
      | fixtures    | demo@fixtures | demo | installed | requires config | project | 1.0.0   |
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: The plugin list shows a plugin whose recorded options do not parse as unreadable (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope holds plugin options that do not parse
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons    | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | unreadable | project | 1.0.0   |

  Scenario: The plugin list shows invalid options and also flags a missing required value (D-PO1-08)
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | other | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 }
        }
      }
      """
    Given the published plugin "other" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "other",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true },
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": { "options": { "count": 9 } },
          "other@{home}/marketplaces/fixtures": { "options": { "count": 9 } }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install other@fixtures --scope project"
    Given the user has run "/claude:plugin disable other@fixtures --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons                          | scope   | version |
      | fixtures         | project           | demo@fixtures  | demo  | installed | invalid options                  | project | 1.0.0   |
      | fixtures         | project           | other@fixtures | other | disabled  | invalid options, requires config | project | 1.0.0   |

  Scenario: Info shows a plugin whose recorded options do not parse as unreadable (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope holds plugin options that do not parse
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | true          |
      | plugin components skills       | demo-skill    |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo          |
      | plugin reasons                 | unreadable    |
      | plugin status                  | installed     |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |
      | plugin scope                   | project       |

  Scenario: Info names each refused option of a plugin (D-PO1-08)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "options": ["fast", "slow"], "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "loud", "count": 9 } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                                                                                                     |
      | marketplace details autoupdate | false                                                                                                                                                                                                                                                                           |
      | marketplace name               | fixtures                                                                                                                                                                                                                                                                        |
      | marketplace scope              | project                                                                                                                                                                                                                                                                         |
      | needs reload                   | false                                                                                                                                                                                                                                                                           |
      | plugin components resolved     | true                                                                                                                                                                                                                                                                            |
      | plugin components skills       | demo-skill                                                                                                                                                                                                                                                                      |
      | plugin id                      | demo@fixtures                                                                                                                                                                                                                                                                   |
      | plugin name                    | demo                                                                                                                                                                                                                                                                            |
      | plugin notes                   | count: It takes a number between 1 and 5. mode must be one of: fast, slow.                                                                                                                                                                                                      |
      | plugin options                 | [{"key":"count","title":"Count","required":false,"sensitive":false,"state":"not-usable","reason":"count: It takes a number between 1 and 5."},{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"not-usable","reason":"mode must be one of: fast, slow"}] |
      | plugin reasons                 | invalid options                                                                                                                                                                                                                                                                 |
      | plugin status                  | installed                                                                                                                                                                                                                                                                       |
      | plugin version                 | 1.0.0                                                                                                                                                                                                                                                                           |
      | severity                       | info                                                                                                                                                                                                                                                                            |
      | plugin scope                   | project                                                                                                                                                                                                                                                                         |

  Scenario: Info shows an option with a saved value as set (D-PO3-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                       |
      | marketplace details autoupdate | false                                                                             |
      | marketplace name               | fixtures                                                                          |
      | marketplace scope              | project                                                                           |
      | needs reload                   | false                                                                             |
      | plugin components resolved     | true                                                                              |
      | plugin components skills       | demo-skill                                                                        |
      | plugin id                      | demo@fixtures                                                                     |
      | plugin name                    | demo                                                                              |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":false,"state":"set"}] |
      | plugin reasons                 |                                                                                   |
      | plugin status                  | installed                                                                         |
      | plugin version                 | 1.0.0                                                                             |
      | severity                       | info                                                                              |
      | plugin scope                   | project                                                                           |
    Then no result of the command contains "dummy-value-7"

  Scenario: A reinstall restores the recorded options of a plugin whose recorded options do not parse (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope holds plugin options that do not parse
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project"
    When the user reloads pi
    Then the session reports no results

  Scenario: Disabling and enabling a plugin restores its recorded options and keeps its data (D-PG10-25)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the user." to its data directory in the project scope
    Given the installation record of the plugin "demo@fixtures" in the project scope holds plugin options that do not parse
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has run "/claude:plugin enable demo@fixtures --scope project"
    When the user reloads pi
    Then the session reports no results
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text              |
      | notes.txt | Kept by the user. |
    Then the installation record of the project scope holds these options of "demo@fixtures":
      | option | type   | title | description | default |
      | mode   | string | Mode  | The mode.   | fast    |

  @mcp
  Scenario: After configure and one reload, every part of a plugin uses the new value (D-PO2-01, D-PO2-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      The skill works for ${user_config.team}.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" with this command file:
      """
      ---
      description: Reports the team.
      ---

      The command works for ${user_config.team}.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps the team." with this body:
      """
      The agent works for ${user_config.team}.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given the scripted model plays these steps, then calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', and replies "Done.":
      | reply   | tool               | arguments                                                     |
      |         | subagent           | {"agent":"demo:helper","task":"Help the team.","async":false} |
      | Helped. |                    |                                                               |
      |         | run_plugin_command | {"command":"demo:report"}                                     |
    When the user runs "/claude:plugin configure demo@fixtures team=blue"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    When the user prompts "/skill:demo-options"
    Then the hooks record these runs:
      | event            | session | prompt              | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TEAM | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | /skill:demo-options | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | blue                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-helper.md" of the user scope, which reads:
      """
      The agent works for blue.
      """
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                                                                                                                                |
      |         | user        | <skill name="demo-options" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works for blue.\n</skill> |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the team.","async":false}                                                                                                                                                                    |
      |         | tool result | subagent returned: Helped.                                                                                                                                                                                                                          |
      |         | assistant   | tool call run_plugin_command {"command":"demo:report"}                                                                                                                                                                                              |
      |         | tool result | run_plugin_command returned: The command works for blue.                                                                                                                                                                                            |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                                                       |
      | adapter | tool result | mcp returned: blue:echo:ping                                                                                                                                                                                                                        |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                           |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                         |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                                             |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: blue:echo:ping                                                                                                                                                                                              |

  @mcp
  Scenario: After a hand edit and one reload, every part of a plugin uses the new value (D-PO2-01, D-PO2-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "default": "core" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      The skill works for ${user_config.team}.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" with this command file:
      """
      ---
      description: Reports the team.
      ---

      The command works for ${user_config.team}.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps the team." with this body:
      """
      The agent works for ${user_config.team}.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "core/demo"
    Given the scripted model plays these steps, then calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', and replies "Done.":
      | reply   | tool               | arguments                                                     |
      |         | subagent           | {"agent":"demo:helper","task":"Help the team.","async":false} |
      | Helped. |                    |                                                               |
      |         | run_plugin_command | {"command":"demo:report"}                                     |
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "team": "blue" }
      """
    When the user reloads pi
    When the user prompts "/skill:demo-options"
    Then the hooks record these runs:
      | event            | session | prompt              | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TEAM | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | /skill:demo-options | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | blue                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-helper.md" of the user scope, which reads:
      """
      The agent works for blue.
      """
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                                                                                                                                |
      |         | user        | <skill name="demo-options" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works for blue.\n</skill> |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the team.","async":false}                                                                                                                                                                    |
      |         | tool result | subagent returned: Helped.                                                                                                                                                                                                                          |
      |         | assistant   | tool call run_plugin_command {"command":"demo:report"}                                                                                                                                                                                              |
      |         | tool result | run_plugin_command returned: The command works for blue.                                                                                                                                                                                            |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                                                       |
      | adapter | tool result | mcp returned: blue:echo:ping                                                                                                                                                                                                                        |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                           |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                         |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                                             |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: blue:echo:ping                                                                                                                                                                                              |

  Scenario: A plugin that an earlier release recorded as partial for an unset option shows as fully installed (D-PO3-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope is partial for the unset required option "token", as an earlier release wrote it
    Given the installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin list"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons         | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires config | project | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                           |
      | marketplace details autoupdate | false                                                                                 |
      | marketplace name               | fixtures                                                                              |
      | marketplace scope              | project                                                                               |
      | needs reload                   | false                                                                                 |
      | plugin components resolved     | true                                                                                  |
      | plugin components skills       | demo-skill                                                                            |
      | plugin id                      | demo@fixtures                                                                         |
      | plugin name                    | demo                                                                                  |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":false,"state":"not-set"}] |
      | plugin reasons                 | requires config                                                                       |
      | plugin scope                   | project                                                                               |
      | plugin status                  | installed                                                                             |
      | plugin version                 | 1.0.0                                                                                 |
      | severity                       | info                                                                                  |
    When the user runs "/claude:plugin update demo@fixtures"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons    | scope   |
      | fixtures         | project           | demo@fixtures | demo | skipped | up-to-date | project |
    When the user runs "/claude:plugin apply"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    Then the installation record bytes of the project scope are unchanged

  Scenario: Updating a disabled plugin that an earlier release recorded as partial for an unset option writes nothing (D-PO3-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope is partial for the unset required option "token", as an earlier release wrote it
    Given the installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin update demo@fixtures"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons    | scope   |
      | fixtures         | project           | demo@fixtures | demo | skipped | up-to-date | project |
    Then the installation record bytes of the project scope are unchanged

  Scenario: An install says how many options are not set and how many of them are required (D-PO3-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind                   | cascade                                                                                                |
      | severity               | info                                                                                                   |
      | needs reload           | true                                                                                                   |
      | unset options count    | 2                                                                                                      |
      | unset options required | 1                                                                                                      |
      | advisories             | 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: An install names one optional option without the part on required options (D-PO3-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind                   | cascade                                                                                  |
      | severity               | info                                                                                     |
      | needs reload           | true                                                                                     |
      | unset options count    | 1                                                                                        |
      | unset options required | 0                                                                                        |
      | advisories             | 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: An install counts a saved empty text and a saved value that does not fit as not set (D-PO3-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true },
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "token": "", "count": 9, "mode": "slow" }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the result has these fields:
      | kind                   | cascade                                                                                                |
      | severity               | info                                                                                                   |
      | needs reload           | true                                                                                                   |
      | unset options count    | 2                                                                                                      |
      | unset options required | 1                                                                                                      |
      | advisories             | 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  Scenario: An install says nothing about options that all have a saved value (D-PO3-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold these saved options of the plugin "demo@fixtures":
      """
      { "token": "dummy", "mode": "slow" }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |

  Scenario: An install does not count the options of a dependency (D-PO3-02)
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | demo | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "lib",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name         | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo         | installed |         | project | 1.0.0   |
      | fixtures         | project           | lib@fixtures  | lib@fixtures | installed |         | project | 1.0.0   |

  @mcp
  Scenario: A plugin installs without its required value, refuses only the parts that need it, and works after configure and one reload (D-PO3-01, D-PO3-02, D-PO3-04)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event            | matcher | form | arguments                 |
      | observer  | UserPromptSubmit |         |      |                           |
      | team-hook | UserPromptSubmit |         | exec | ["[${user_config.team}]"] |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}, "plain": {"stub": {"plugin": "demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      The skill works for [${user_config.team}].
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" with this command file:
      """
      ---
      description: Reports the team.
      ---

      The command works for [${user_config.team}].
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps the team." with this body:
      """
      The agent works for [${user_config.team}].
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the mcp implementation allows the project's plugin mcp servers
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the scripted model plays these steps, then calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', and replies "Done.":
      | reply   | tool               | arguments                                                     |
      |         | subagent           | {"agent":"demo:helper","task":"Help the team.","async":false} |
      | Helped. |                    |                                                               |
      |         | run_plugin_command | {"command":"demo:report"}                                     |
      | Done.   |                    |                                                               |
      |         | subagent           | {"agent":"demo:helper","task":"Help the team.","async":false} |
      | Helped. |                    |                                                               |
      |         | run_plugin_command | {"command":"demo:report"}                                     |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | unset options count | unset options required | advisories                                                                                            | notices                                                                                                                                                              |
      | cascade            | info     | true         | 1                   | 1                      | 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |                                                                                                                                                                      |
      | mcp-config-notices | warning  | false        |                     |                        |                                                                                                       | [{"kind":"option-blocked","scope":"project","file":"mcp-adapter.json","plugin":"demo","server":"tagged","marketplace":"fixtures","names":["team"],"reason":"unset"}] |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the mcp implementation has listed the tools of the stub mcp server "plain" of the plugin "demo"
    When the user lists the mcp tools pi offers
    Then pi offers these plugin mcp tools:
      | tool                         | active |
      | mcp__plugin_demo_plain__echo | no     |
    When the user prompts "Help the team."
    Then the hooks record these runs:
      | event            | session | prompt         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | Help the team. | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                        |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "team" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-helper.md" of the project scope, which reads:
      """
      The agent works for [${user_config.team}].
      """
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                                       |
      |         | user        | Help the team.                                                                                                                                             |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the team.","async":false}                                                                           |
      |         | tool result | subagent returned: Helped.                                                                                                                                 |
      |         | assistant   | tool call run_plugin_command {"command":"demo:report"}                                                                                                     |
      |         | tool result | run_plugin_command failed: Plugin option "team" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                     |
      | severity     | error                                                                                                                           |
      | needs reload | false                                                                                                                           |
      | message      | Plugin option "team" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | usage        |                                                                                                                                 |
    When the user runs "/demo:report"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                     |
      | severity     | error                                                                                                                           |
      | needs reload | false                                                                                                                           |
      | message      | Plugin option "team" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | usage        |                                                                                                                                 |
    When the user runs "/claude:plugin configure demo@fixtures team=ops"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    When the user reloads pi
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "ops/demo"
    When the user lists the mcp tools pi offers
    Then pi offers these plugin mcp tools:
      | tool                          | active |
      | mcp__plugin_demo_plain__echo  | no     |
      | mcp__plugin_demo_tagged__echo | no     |
    When the user prompts "/skill:demo-options"
    Then the hooks record these runs in any order:
      | event            | session | prompt              | cwd           | transcript path | arguments       | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TEAM | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | /skill:demo-options | {project dir} |                 | observer        | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | ops                       | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | /skill:demo-options | {project dir} |                 | team-hook [ops] | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | ops                       | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user no messages
    Then the agent's model call 6 runs on the body of the agent file "pi-claude-marketplace-demo-helper.md" of the project scope, which reads:
      """
      The agent works for [ops].
      """
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                                                                                                                                             |
      |         | user        | Help the team.                                                                                                                                                                                                                                                   |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the team.","async":false}                                                                                                                                                                                 |
      |         | tool result | subagent returned: Helped.                                                                                                                                                                                                                                       |
      |         | assistant   | tool call run_plugin_command {"command":"demo:report"}                                                                                                                                                                                                           |
      |         | tool result | run_plugin_command failed: Plugin option "team" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.                                                                                                       |
      |         | assistant   | Done.                                                                                                                                                                                                                                                            |
      |         | user        | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works for [ops].\n</skill> |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the team.","async":false}                                                                                                                                                                                 |
      |         | tool result | subagent returned: Helped.                                                                                                                                                                                                                                       |
      |         | assistant   | tool call run_plugin_command {"command":"demo:report"}                                                                                                                                                                                                           |
      |         | tool result | run_plugin_command returned: The command works for [ops].                                                                                                                                                                                                        |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                                                                    |
      | adapter | tool result | mcp returned: ops:echo:ping                                                                                                                                                                                                                                      |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                                        |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                                      |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                                                          |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: ops:echo:ping                                                                                                                                                                                                            |

  @mcp
  Scenario: A saved empty text refuses no part of a plugin (D-PO3-04)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event            | matcher | form | arguments                 |
      | observer  | UserPromptSubmit |         |      |                           |
      | team-hook | UserPromptSubmit |         | exec | ["[${user_config.team}]"] |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"tagged": {"stub": {"plugin": "${user_config.team}/demo", "env": {"STUB_TAG": "${user_config.team}"}}}, "plain": {"stub": {"plugin": "demo"}}}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      ---

      The skill works for [${user_config.team}].
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" with this command file:
      """
      ---
      description: Reports the team.
      ---

      The command works for [${user_config.team}].
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps the team." with this body:
      """
      The agent works for [${user_config.team}].
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "team": "" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the mcp implementation allows the project's plugin mcp servers
    Given pi runs with the scripted model, pi-subagents, and the mcp implementation
    Given the scripted model plays these steps, then calls the tool "echo" of the hooks' stub mcp server "tagged" of the plugin "demo" through the mcp implementation with '{"text":"ping"}', and replies "Done.":
      | reply   | tool               | arguments                                                     |
      |         | subagent           | {"agent":"demo:helper","task":"Help the team.","async":false} |
      | Helped. |                    |                                                               |
      |         | run_plugin_command | {"command":"demo:report"}                                     |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | unset options count | unset options required | advisories                                                                                            |
      | cascade | info     | true         | 1                   | 1                      | 1 userConfig option not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the mcp implementation has listed the tools of the stub mcp server "tagged" of the plugin "/demo"
    When the user lists the mcp tools pi offers
    Then pi offers these plugin mcp tools:
      | tool                          | active |
      | mcp__plugin_demo_plain__echo  | no     |
      | mcp__plugin_demo_tagged__echo | no     |
    When the user prompts "/skill:demo-options"
    Then the hooks record these runs in any order:
      | event            | session | prompt              | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TEAM | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | /skill:demo-options | {project dir} |                 | observer     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                           | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | /skill:demo-options | {project dir} |                 | team-hook [] | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                           | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user no messages
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-helper.md" of the project scope, which reads:
      """
      The agent works for [].
      """
    Then the last model call receives these messages under the mcp implementation:
      | profile | role        | text                                                                                                                                                                                                                                                          |
      |         | user        | <skill name="demo-options" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options.\n\nThe skill works for [].\n</skill> |
      |         | assistant   | tool call subagent {"agent":"demo:helper","task":"Help the team.","async":false}                                                                                                                                                                              |
      |         | tool result | subagent returned: Helped.                                                                                                                                                                                                                                    |
      |         | assistant   | tool call run_plugin_command {"command":"demo:report"}                                                                                                                                                                                                        |
      |         | tool result | run_plugin_command returned: The command works for [].                                                                                                                                                                                                        |
      | adapter | assistant   | tool call mcp {"tool":"mcp__plugin_demo_tagged__echo","args":{"text":"ping"}}                                                                                                                                                                                 |
      | adapter | tool result | mcp returned: echo:ping                                                                                                                                                                                                                                       |
      | builtin | assistant   | tool call tool_search {"query":"mcp__plugin_demo_tagged__echo","limit":1}                                                                                                                                                                                     |
      | builtin | tool result | tool_search returned: Loaded 1 tool. They are available from your next call:\n- mcp__plugin_demo_tagged__echo: Echoes the text it is given.                                                                                                                   |
      | builtin | assistant   | tool call mcp__plugin_demo_tagged__echo {"text":"ping"}                                                                                                                                                                                                       |
      | builtin | tool result | mcp__plugin_demo_tagged__echo returned: echo:ping                                                                                                                                                                                                             |

  Scenario: Info in pi's terminal shows the options on one line (D-PO3-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true },
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "default": 3 },
          "token": { "type": "string", "title": "API token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "url": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin info demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user] <no autoupdate>
        ● demo v1.0.0 (installed) {requires config}
          skills: demo-skill
          options: url (required, set), depth (optional, not set), token (required, sensitive, not set)
      """

  Scenario: Info of a plugin without options has no options line (D-PO3-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin info demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user] <no autoupdate>
        ● demo v1.0.0 (installed)
          skills: demo-skill
      """

  Scenario: Info of a plugin that is not installed counts a value that the user saved before (D-PO3-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "url": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                          |
      | marketplace details autoupdate | false                                                                                |
      | marketplace name               | fixtures                                                                             |
      | marketplace scope              | project                                                                              |
      | needs reload                   | false                                                                                |
      | plugin components resolved     | true                                                                                 |
      | plugin components skills       | demo-skill                                                                           |
      | plugin id                      | demo@fixtures                                                                        |
      | plugin name                    | demo                                                                                 |
      | plugin options                 | [{"key":"url","title":"Server URL","required":true,"sensitive":false,"state":"set"}] |
      | plugin reasons                 |                                                                                      |
      | plugin status                  | available                                                                            |
      | plugin version                 | 1.0.0                                                                                |
      | severity                       | info                                                                                 |
    Then no result of the command contains "dummy-value-7"

  Scenario: An option that an update makes sensitive loses its variable after the command (D-PO4-04)
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "sensitive": true }
        }
      }
      """
    Given the user has run "/claude:plugin update demo@fixtures"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                   |
      |       | bash | {"command": "printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""} |
      | Done. |      |                                                             |
    When the user prompts "show the plugin options"
    Then the model receives these calls:
      | call | role        | text                                                                      |
      | 1    | user        | show the plugin options                                                   |
      | 2    | user        | show the plugin options                                                   |
      | 2    | assistant   | tool call bash {"command":"printf %s \"$PI_CLAUDE_MARKETPLACE_OPTIONS\""} |
      | 2    | tool result | bash returned: (no output)                                                |

  Scenario Outline: Every reload warns about secrets that cannot be read and names the file to correct: <fault> (D-PO4-02)
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | plain | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "plain" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "plain",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install plain@fixtures --scope project"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      <text>
      """
    Given the config bytes of the user scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope   | cause chain                                                                                                                        | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The saved values of token cannot be read, because <reason>., Correct the user's claude-plugins.secrets.json, and then run /reload. | false           |       |                  |
    Then the config bytes of the user scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      <text>
      """

    Examples:
      | fault                                | text                                                                                                    | reason                                                                                        |
      | the file is no JSON                  | { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": dummy-value-7 } } } } | claude-plugins.secrets.json cannot be read                                                    |
      | pluginSecrets is no object           | { "pluginSecrets": ["dummy-value-7"] }                                                                  | "pluginSecrets" in claude-plugins.secrets.json is not an object                               |
      | the entry of the plugin is no object | { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": "dummy-value-7" } }                           | the entry of demo@fixtures in "pluginSecrets" in claude-plugins.secrets.json is not an object |

  Scenario: A reload names both files while neither can be read (D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 2 }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": ["demo@fixtures"]
      }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": dummy-value-7 } } } }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope   | cause chain                                                                                                                                                                                                                                                                                                                                           | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The saved values of mode, count cannot be read, because "pluginConfigs" in claude-plugins.json is not an object., The saved values of token cannot be read, because claude-plugins.secrets.json cannot be read., Correct the user's claude-plugins.json, and then run /reload., Correct the user's claude-plugins.secrets.json, and then run /reload. | false           |       |                  |

  Scenario: While the secrets file cannot be read, each text that names configure says to correct that file first (D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true },
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 2, "min": 1, "max": 5 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the team.
      ---

      The skill works for ${user_config.team}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "team": dummy-value-7 } } } }
      """
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 99 } } } }
      """
    When the user runs "/claude:plugin install demo@fixtures --scope project --config team=ops"
    Then the result has these fields:
      | kind                   | cascade                                                                                                                                                                                                                                                                                                                                                                                                             |
      | severity               | warning                                                                                                                                                                                                                                                                                                                                                                                                             |
      | needs reload           | true                                                                                                                                                                                                                                                                                                                                                                                                                |
      | summary                | A plugin operation needs attention.                                                                                                                                                                                                                                                                                                                                                                                 |
      | unset options count    | 2                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | unset options required | 1                                                                                                                                                                                                                                                                                                                                                                                                                   |
      | advisories             | --config was not applied, so no option value was saved. To save the values, correct the user's claude-plugins.secrets.json first, and then run /claude:plugin configure demo@fixtures KEY=VALUE., claude-plugins.secrets.json cannot be read, 2 userConfig options not yet set (1 required) -- correct the user's claude-plugins.secrets.json first, and then run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons    | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | unreadable | project | 1.0.0   |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                                                                                                                                                                          | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid options | project | count: It takes a number between 1 and 5., Correct the user's claude-plugins.secrets.json first, because its values cannot be read., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                                                                                              |
      | severity     | error                                                                                                                                                                                                                    |
      | needs reload | false                                                                                                                                                                                                                    |
      | message      | Plugin option "team" isn't set. Correct the user's claude-plugins.secrets.json first, because its values cannot be read. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | usage        |                                                                                                                                                                                                                          |

  Scenario: While the secrets file cannot be read, the option list of a plugin without a secret says to correct that file first (D-PO3-05, D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "team": { "type": "string", "title": "Team", "description": "The team.", "required": true },
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 2, "min": 1, "max": 5 }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "team": dummy-value-7 } } } }
      """
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo
          ● team (required, not set)
            Team
          ● count (optional, not set)
            Count

      Correct the user's claude-plugins.secrets.json first, because its values cannot be read. Then set values with
      /claude:plugin configure demo@fixtures KEY=VALUE.
      """

  Scenario: Info shows the state of a sensitive option and never its value (D-PO4-02, D-PO4-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true },
          "pin": { "type": "number", "title": "Pin", "description": "The pin.", "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7", "pin": "dummy-value-8" } } } }
      """
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                            |
      | marketplace details autoupdate | false                                                                                                                                                                                                  |
      | marketplace name               | fixtures                                                                                                                                                                                               |
      | marketplace scope              | user                                                                                                                                                                                                   |
      | needs reload                   | false                                                                                                                                                                                                  |
      | plugin components resolved     | true                                                                                                                                                                                                   |
      | plugin components skills       | demo-skill                                                                                                                                                                                             |
      | plugin id                      | demo@fixtures                                                                                                                                                                                          |
      | plugin name                    | demo                                                                                                                                                                                                   |
      | plugin notes                   | pin: It takes a number.                                                                                                                                                                                |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":true,"state":"set"},{"key":"pin","title":"Pin","required":false,"sensitive":true,"state":"not-usable","reason":"pin: It takes a number."}] |
      | plugin reasons                 | invalid options                                                                                                                                                                                        |
      | plugin status                  | installed                                                                                                                                                                                              |
      | plugin version                 | 1.0.0                                                                                                                                                                                                  |
      | severity                       | info                                                                                                                                                                                                   |
      | plugin scope                   | user                                                                                                                                                                                                   |
    Then no result of the command contains "dummy-value"

  Scenario: Info names the file that cannot be read and each value of the other file that does not fit (D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true },
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 9 } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": dummy-value-7 } } } }
      """
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                                                                                                                |
      | marketplace details autoupdate | false                                                                                                                                                                                                                                                                                      |
      | marketplace name               | fixtures                                                                                                                                                                                                                                                                                   |
      | marketplace scope              | user                                                                                                                                                                                                                                                                                       |
      | needs reload                   | false                                                                                                                                                                                                                                                                                      |
      | plugin components resolved     | true                                                                                                                                                                                                                                                                                       |
      | plugin components skills       | demo-skill                                                                                                                                                                                                                                                                                 |
      | plugin id                      | demo@fixtures                                                                                                                                                                                                                                                                              |
      | plugin name                    | demo                                                                                                                                                                                                                                                                                       |
      | plugin notes                   | The saved values of token cannot be read, because claude-plugins.secrets.json cannot be read. count: It takes a number between 1 and 5.                                                                                                                                                    |
      | plugin options                 | [{"key":"token","title":"Token","required":true,"sensitive":true,"state":"unreadable","reason":"claude-plugins.secrets.json cannot be read"},{"key":"count","title":"Count","required":false,"sensitive":false,"state":"not-usable","reason":"count: It takes a number between 1 and 5."}] |
      | plugin reasons                 | unreadable                                                                                                                                                                                                                                                                                 |
      | plugin status                  | installed                                                                                                                                                                                                                                                                                  |
      | plugin version                 | 1.0.0                                                                                                                                                                                                                                                                                      |
      | severity                       | info                                                                                                                                                                                                                                                                                       |
      | plugin scope                   | user                                                                                                                                                                                                                                                                                       |
    Then no result of the command contains "dummy-value"

  Scenario: A reload names the command for a secret that does not fit, and the command repairs it (D-PO4-02, D-PO4-03)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "count": "dummy-value-7" } } } }
      """
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user runs "/claude:plugin configure demo@fixtures count=3"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | scope | version | reasons |
      | fixtures         | user              | demo@fixtures | demo | configured | user  | 1.0.0   |         |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "options": {
              "count": "3"
            },
            "marketplace": "fixtures"
          }
        }
      }

      """
    When the user reloads pi
    Then the session reports no results

  Scenario: A marketplace that changes its name keeps the saved values of its plugins (D-PO-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin configure demo@fixtures mode=slow"
    Given the user has run "/claude:plugin marketplace remove fixtures --scope user"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "renamed",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/fixtures --scope user"
    Given the user has run "/claude:plugin install demo@renamed --scope user"
    When the user runs "/claude:plugin configure demo@renamed"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info |
      | needs reload | false |
      | plugin       | demo@renamed |
      | lists        | [{"scopes":["user"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"set"}]}] |

  Scenario: An entry under the marketplace name gives no value (D-PO-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info |
      | marketplace details autoupdate | false |
      | marketplace name               | fixtures |
      | marketplace scope              | user |
      | needs reload                   | false |
      | plugin components resolved     | true |
      | plugin components skills       | demo-skill |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo |
      | plugin options                 | [{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"not-set"}] |
      | plugin reasons                 | |
      | plugin status                  | available |
      | plugin version                 | 1.0.0 |
      | severity                       | info |

  Scenario: A marketplace added by its manifest file gets the values that were saved for its folder (D-PO-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/fixtures/.claude-plugin/marketplace.json --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info |
      | needs reload | false |
      | plugin       | demo@fixtures |
      | lists        | [{"scopes":["user"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"set"}]}] |

  Scenario: A GitHub marketplace added over SSH gets the values that were saved for its owner/repo address (D-PO-06)
    Given the marketplace "tools" is published as a github source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@github.com/acme/tools": { "options": { "mode": "slow" } } }
      }
      """
    Given the user's ssh authenticates to "github.com" as "acme"
    Given the user has run "/claude:plugin marketplace add git@github.com:acme/tools.git --scope user"
    Given the user has run "/claude:plugin install demo@tools --scope user"
    When the user runs "/claude:plugin configure demo@tools"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info |
      | needs reload | false |
      | plugin       | demo@tools |
      | lists        | [{"scopes":["user"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"set"}]}] |

  Scenario: A repository of a GitHub owner with an underscore keeps its saved values under each spelling (D-PO5-07)
    Given the marketplace "tools" is published as a github source of the owner "acme_corp"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@github.com/acme_corp/tools": { "options": { "mode": "slow" } } }
      }
      """
    Given the user's ssh authenticates to "github.com" as "acme"
    Given the user has run "/claude:plugin marketplace add git@github.com:acme_corp/tools.git --scope user"
    Given the user has run "/claude:plugin install demo@tools --scope user"
    When the user runs "/claude:plugin configure demo@tools"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info |
      | needs reload | false |
      | plugin       | demo@tools |
      | lists        | [{"scopes":["user"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"set"}]}] |

  Scenario: A hosted catalog gives its plugin the values under its marked address, and none under the address alone (D-PO5-07)
    Given the git repository "library" holds these plugins:
      | name | version | path |
      | demo | 1.0.0   |      |
    Given the git repository "library" adds this .claude-plugin/plugin.json to the plugin "demo":
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "tools" is published as a hosted source
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | demo | url         | library    | false  |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@https://{git host}/acme/tools/marketplace.json": { "options": { "mode": "alone" } } }
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin install demo@tools --scope user --config mode=slow"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
      | advisories   | Configuration saved. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope | version |
      | tools            | user              | demo@tools | demo | installed |         | user  | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      {
        "demo@https://{git host}/acme/tools/marketplace.json": { "options": { "mode": "alone" } },
        "demo@hosted:https://{git host}/acme/tools/marketplace.json": { "marketplace": "tools", "options": { "mode": "slow" } }
      }
      """

  Scenario: Two git repositories in folders that differ in .git alone do not share their values (D-PO5-07)
    Given the marketplace "tools.git" is published as a git-folder source
    Given the marketplace "tools.git" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "tools.git" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "schemaVersion": 1,
        "marketplaces": { "tools.git": { "source": "file://{home}/marketplaces/tools.git" } },
        "plugins": { "demo@tools.git": {} },
        "pluginConfigs": { "demo@file://{home}/marketplaces/tools": { "options": { "mode": "slow" } } }
      }
      """
    Given the user has run "/claude:plugin apply"
    When the user runs "/claude:plugin configure demo@tools.git"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info |
      | needs reload | false |
      | plugin       | demo@tools.git |
      | lists        | [{"scopes":["user"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"not-set"}]}] |

  Scenario Outline: A hook receives the declared default of an option of <declaration>
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "choice": { <fields>, "title": "Choice", "description": "The choice.", "default": <default> }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments                  |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.choice}."] |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments            | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_CHOICE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook <value>. | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | <value>                     | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

    Examples:
      | declaration                            | fields                                        | default           | value           |
      | the type string                        | "type": "string"                              | "fast"            | fast            |
      | the type number                        | "type": "number"                              | 3                 | 3               |
      | the type boolean                       | "type": "boolean"                             | true              | true            |
      | the type directory                     | "type": "directory"                           | "/srv/data"       | /srv/data       |
      | the type file                          | "type": "file"                                | "/srv/data/a.txt" | /srv/data/a.txt |
      | the type number with min and max       | "type": "number", "min": 1, "max": 5          | 4                 | 4               |
      | the type string with a list of options | "type": "string", "options": ["slow", "fast"] | "slow"            | slow            |
      | the type string with multiple values   | "type": "string", "multiple": true            | ["slow", "fast"]  | slow,fast       |

  Scenario Outline: Info shows a plugin as unavailable when its option declares <fault>
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "userConfig": { "choice": { <fields> } } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                      |
      | marketplace details autoupdate | false                                            |
      | marketplace name               | fixtures                                         |
      | marketplace scope              | project                                          |
      | needs reload                   | false                                            |
      | plugin components resolved     | true                                             |
      | plugin components skills       | demo-skill                                       |
      | plugin id                      | demo@fixtures                                    |
      | plugin name                    | demo                                             |
      | plugin notes                   | malformed plugin.json: userConfig: Invalid input |
      | plugin reasons                 | invalid manifest                                 |
      | plugin status                  | unavailable                                      |
      | plugin version                 | 1.0.0                                            |
      | severity                       | info                                             |

    Examples:
      | fault                                         | fields                                                                                                          |
      | a type that Claude Code does not have         | "type": "text", "title": "Choice", "description": "The choice."                                                 |
      | no description                                | "type": "string", "title": "Choice"                                                                             |
      | a min that is no number                       | "type": "number", "title": "Choice", "description": "The choice.", "min": "1"                                   |
      | a max that is no number                       | "type": "number", "title": "Choice", "description": "The choice.", "max": "5"                                   |
      | a value for multiple that is no boolean       | "type": "string", "title": "Choice", "description": "The choice.", "multiple": "yes"                            |
      | a default that is not one of its options      | "type": "string", "title": "Choice", "description": "The choice.", "options": ["slow", "fast"], "default": "no" |
      | an options list beside the type number        | "type": "number", "title": "Choice", "description": "The choice.", "options": ["1", "2"], "default": "1"        |
