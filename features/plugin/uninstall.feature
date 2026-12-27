Feature: Plugin uninstall

  Uninstalling a plugin removes it and its record from the chosen scope.
  The scenarios run the real extension in a headless Pi, read its JSON results,
  and use a local marketplace in place of a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope

  Scenario: Uninstalling an installed plugin reports it uninstalled from the chosen scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |

  Scenario: A reload no longer offers the skills of the uninstalled plugin
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers no skills

  Scenario: The plugin list shows the uninstalled plugin as available
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | version |
      | fixtures         | project           | demo@fixtures | demo | available |         | 1.0.0   |

  Scenario: Uninstalling a plugin that is not installed fails as not installed
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons       | scope   | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | not installed | project |       |                  |

  Scenario: Uninstalling without --local a plugin installed with --local fails as plugin in local layer only
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                    | scope   | version | cause chain                                                                                                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | plugin in local layer only | project | 1.0.0   | The plugin demo@fixtures is declared only in the local config (claude-plugins.local.json). Run the command again with --local. | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Uninstalling with --local a plugin only the base layer declares fails as plugin in base layer only
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                   | scope   | version | cause chain                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | plugin in base layer only | project | 1.0.0   | The plugin demo@fixtures is declared only in the base config (claude-plugins.json). Run the command again without --local. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.local.json" file of the project scope does not exist
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Uninstalling a plugin fails as an invalid manifest and changes nothing while the local config cannot be read (LAYER-04, CFG-03)
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer local, with this text:
      """
      { not json
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid manifest | project | Config file "claude-plugins.local.json" failed schema validation. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { not json
      """
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Uninstalling a plugin with --local fails as an invalid manifest and changes nothing while the base config cannot be read (LAYER-04, CFG-03)
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    Given a config in scope project and layer base, with this text:
      """
      { not json
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                                 | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid manifest | project | Config file "claude-plugins.json" failed schema validation. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Uninstalling with --local a plugin both layers declare keeps it installed and drops only the local declaration
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                       | scope   | version | cause chain                                            | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | skipped | still installed in base layer | project | 1.0.0   | Run the command again without --local to uninstall it. | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope declares no plugins
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Uninstalling without --local a plugin both layers declare keeps it installed and drops only the declaration in the base layer
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                        | scope   | version | cause chain                                         | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | skipped | still installed in local layer | project | 1.0.0   | Run the command again with --local to uninstall it. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Uninstalling a dependency that a plugin of the base layer needs fails as dependents remain
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user runs "/claude:plugin uninstall lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons           | scope   | version | cause chain                                | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | failed | dependents remain | project | 1.0.0   | Uninstall app@tools first, then lib@tools. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |
      | /skill:lib-skill | A skill of lib 1.0.0. |

  Scenario: Uninstalling with --local a dependency that only a plugin of the base layer needs uninstalls nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user runs "/claude:plugin uninstall lib@tools --scope project --local"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons           | scope   | version | cause chain                                                                      | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | skipped | dependents remain | project | 1.0.0   | The base config (claude-plugins.json) declares app@tools, which needs lib@tools. | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |
      | /skill:lib-skill | A skill of lib 1.0.0. |

  Scenario: Uninstalling a dependency whose only dependent is disabled uninstalls it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    When the user runs "/claude:plugin uninstall lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons | scope   | version |
      | tools            | project           | lib@tools | lib  | uninstalled |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    When the user reloads pi
    Then the session offers no skills

  Scenario: Uninstalling a dependency that nothing needs uninstalls it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin uninstall app@tools --scope project"
    When the user runs "/claude:plugin uninstall lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons | scope   | version |
      | tools            | project           | lib@tools | lib  | uninstalled |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers no skills

  Scenario: Uninstalling a plugin whose dependency's declarations cannot be read fails and changes nothing
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the manifest of the marketplace "tools" has become invalid
    When the user runs "/claude:plugin uninstall app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons    | scope   | version | cause chain                                                                    | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | failed | unreadable | project | 1.0.0   | cannot read the dependencies of lib@tools: its marketplace manifest is invalid | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons          | scope   | leaks | rollback partial | cause chain                                                                    | cause truncated |
      | tools            | project           | lib@tools | lib  | failed | invalid manifest | project |       |                  | cannot read the dependencies of lib@tools: its marketplace manifest is invalid | false           |
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |
      | /skill:lib-skill | A skill of lib 1.0.0. |

  Scenario: Uninstalling with --keep-data keeps the plugin's data directory and the file in it
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the data directory of "demo@fixtures" in the project scope holds the file "notes.txt" with the text "Kept by the user."
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project --keep-data"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons   | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | data kept | project | 1.0.0   |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text              |
      | notes.txt | Kept by the user. |

  Scenario: Uninstalling a plugin removes its data directory and the file in it
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the data directory of "demo@fixtures" in the project scope holds the file "notes.txt" with the text "Lost on uninstall."
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the uninstall has removed the data directory of "demo@fixtures" from the project scope

  Scenario: Uninstalling with --prune also uninstalls the dependency that nothing else needs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user runs "/claude:plugin uninstall app@tools --scope project --prune"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons           | scope   | version |
      | tools            | project           | app@tools | app  | uninstalled |                   | project | 1.0.0   |
      | tools            | project           | lib@tools | lib  | uninstalled | dependency pruned | project | 1.0.0   |
    Then the project scope has no installed plugins
    Then the "claude-plugins.json" file of the project scope declares no plugins
    When the user reloads pi
    Then the session offers no skills

  Scenario: Uninstalling with --prune keeps the dependency that another installed plugin still needs
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name  | version | dependencies |
      | app   | 1.0.0   | lib          |
      | other | 1.0.0   | lib          |
      | lib   | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install other@tools --scope project"
    When the user runs "/claude:plugin uninstall app@tools --scope project --prune"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons | scope   | version |
      | tools            | project           | app@tools | app  | uninstalled |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id          | version | enabled |
      | lib@tools   | 1.0.0   | true    |
      | other@tools | 1.0.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command            | description             |
      | /skill:lib-skill   | A skill of lib 1.0.0.   |
      | /skill:other-skill | A skill of other 1.0.0. |

  Scenario: Uninstalling with --prune drops the disabled declaration of the dependency it uninstalls
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user runs "/claude:plugin uninstall app@tools --scope project --prune"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons           | scope   | version |
      | tools            | project           | app@tools | app  | uninstalled |                   | project | 1.0.0   |
      | tools            | project           | lib@tools | lib  | uninstalled | dependency pruned | project | 1.0.0   |
    Then the project scope has no installed plugins
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: Uninstalling a dependency that a plugin its marketplace no longer lists needs fails as dependents remain
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.0.0   |              |
    When the user runs "/claude:plugin uninstall lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons           | scope   | version | cause chain                                | cause truncated | leaks | rollback partial |
      | tools            | project           | lib@tools | lib  | failed | dependents remain | project | 1.0.0   | Uninstall app@tools first, then lib@tools. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |

  Scenario: Uninstalling a plugin from the project scope deletes its saved options and says so (D-PO4-06)
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given a config in scope user and layer base, with this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "other@fixtures": { "options": { "region": "eu" } },
          "demo@fixtures": { "options": { "mode": "dummy-value-7" } }
        },
        "autoapply": false
      }
      """
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                |
      | severity     | info                                                                                                                                                                   |
      | needs reload | true                                                                                                                                                                   |
      | advisories   | Deleted the saved options of demo@fixtures. If another project uses demo@fixtures, save its options there again with /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "other@fixtures": {
            "options": {
              "region": "eu"
            }
          }
        },
        "autoapply": false
      }

      """

  Scenario: Uninstalling a plugin from the user scope deletes its saved options and says nothing about them (D-PO4-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      {
        "demo@fixtures": { "options": { "mode": "dummy-value-7" } },
        "other@fixtures": { "options": { "region": "eu" } }
      }
      """
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled |         | user  | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "other@fixtures": { "options": { "region": "eu" } } }
      """

  Scenario Outline: Uninstalling a plugin from the project scope keeps its saved options and its secrets while the user scope <still has it> (D-PO4-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "<command>", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "plugins" member:
      """
      <declared plugins>
      """
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      {
        "demo@fixtures": { "options": { "mode": "dummy-value-7" } },
        "other@fixtures": { "options": { "region": "eu" } }
      }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" } } }
      """
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the config bytes of the user scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" } } }
      """

    Examples:
      | still has it                   | command                                             | declared plugins        |
      | has it installed               | /claude:plugin list --scope user                    | {}                      |
      | has it installed and disabled  | /claude:plugin disable demo@fixtures --scope user   | {}                      |
      | only declares it in the config | /claude:plugin uninstall demo@fixtures --scope user | { "demo@fixtures": {} } |

  Scenario: Uninstalling a plugin with no saved options changes no byte of the user's config (D-PO4-06)
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given a config in scope user and layer base, with this text:
      """
      {"pluginConfigs": {"other@fixtures": {"options": {"region": "eu"}}}}
      """
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the config bytes of the user scope are unchanged

  Scenario: Uninstalling a plugin from the user scope keeps its saved options and warns while state.json of the project scope cannot be read (D-PO4-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "dummy-value-7" } } }
      """
    Given the installation record of the project scope is not valid json
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                                                                                                                            |
      | severity     | warning                                                                                                                                                                                                                                                                            |
      | needs reload | true                                                                                                                                                                                                                                                                               |
      | summary      | A plugin operation needs attention.                                                                                                                                                                                                                                                |
      | advisories   | The saved options of demo@fixtures were kept, because state.json of the project scope cannot be read, so it is not known whether demo@fixtures is still installed there. To delete them, remove the entry "demo@fixtures" under "pluginConfigs" in the user's claude-plugins.json. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons    | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled | unreadable | user  | 1.0.0   |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "dummy-value-7" } } }
      """

  Scenario: Uninstalling a plugin from the user scope keeps its saved options and warns while claude-plugins.json of the project scope cannot be read (D-PO4-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "dummy-value-7" } } }
      """
    Given a config in scope project and layer base, with this text:
      """
      {
      """
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                                                                                                                                     |
      | severity     | warning                                                                                                                                                                                                                                                                                     |
      | needs reload | true                                                                                                                                                                                                                                                                                        |
      | summary      | A plugin operation needs attention.                                                                                                                                                                                                                                                         |
      | advisories   | The saved options of demo@fixtures were kept, because claude-plugins.json of the project scope cannot be read, so it is not known whether demo@fixtures is still installed there. To delete them, remove the entry "demo@fixtures" under "pluginConfigs" in the user's claude-plugins.json. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons    | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled | unreadable | user  | 1.0.0   |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "dummy-value-7" } } }
      """

  Scenario: Uninstalling a plugin from the user scope keeps its saved options and warns while claude-plugins.local.json of the project scope cannot be read (D-PO4-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "dummy-value-7" } } }
      """
    Given a config in scope project and layer local, with this text:
      """
      {
      """
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                                                                                                                                           |
      | severity     | warning                                                                                                                                                                                                                                                                                           |
      | needs reload | true                                                                                                                                                                                                                                                                                              |
      | summary      | A plugin operation needs attention.                                                                                                                                                                                                                                                               |
      | advisories   | The saved options of demo@fixtures were kept, because claude-plugins.local.json of the project scope cannot be read, so it is not known whether demo@fixtures is still installed there. To delete them, remove the entry "demo@fixtures" under "pluginConfigs" in the user's claude-plugins.json. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons    | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled | unreadable | user  | 1.0.0   |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "dummy-value-7" } } }
      """

  Scenario: Uninstalling a plugin from the project scope warns that its saved options may still be there while another process holds the lock of the user scope (D-PO4-06)
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@fixtures": { "options": { "mode": "dummy-value-7" } } } }
      """
    Given another process holds the state lock of the user scope
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                                                          |
      | severity     | warning                                                                                                                                                                                                          |
      | needs reload | true                                                                                                                                                                                                             |
      | summary      | A plugin operation needs attention.                                                                                                                                                                              |
      | advisories   | Saved options for demo@fixtures may not have been deleted. To remove them, make sure that the user's claude-plugins.json is valid and writable, and then delete the entry "demo@fixtures" under "pluginConfigs". |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons   | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | lock held | project | 1.0.0   |
    Then the project scope has no installed plugins
    Then the config bytes of the user scope are unchanged

  Scenario: Uninstalling with --prune deletes the saved options of the dependency that goes too (D-PO4-06)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "app@tools": { "options": { "mode": "dummy-value-7" } }, "lib@tools": { "options": { "mode": "dummy-value-7" } }, "other@tools": { "options": { "mode": "dummy-value-7" } } } }
      """
    When the user runs "/claude:plugin uninstall app@tools --scope project --prune"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                      |
      | severity     | info                                                                                                                                                         |
      | needs reload | true                                                                                                                                                         |
      | advisories   | Deleted the saved options of app@tools, lib@tools. If another project uses one of these plugins, save its options there again with /claude:plugin configure. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons           | scope   | version |
      | tools            | project           | app@tools | app  | uninstalled |                   | project | 1.0.0   |
      | tools            | project           | lib@tools | lib  | uninstalled | dependency pruned | project | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "other@tools": { "options": { "mode": "dummy-value-7" } } }
      """

  Scenario: Uninstalling with --keep-data keeps the data directory and deletes the saved options (D-PO4-06)
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the data directory of "demo@fixtures" in the project scope holds the file "notes.txt" with the text "Kept by the user."
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@fixtures": { "options": { "mode": "dummy-value-7" } }, "other@fixtures": { "options": { "mode": "dummy-value-7" } } } }
      """
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project --keep-data"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                |
      | severity     | info                                                                                                                                                                   |
      | needs reload | true                                                                                                                                                                   |
      | advisories   | Deleted the saved options of demo@fixtures. If another project uses demo@fixtures, save its options there again with /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons   | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | data kept | project | 1.0.0   |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text              |
      | notes.txt | Kept by the user. |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "other@fixtures": { "options": { "mode": "dummy-value-7" } } }
      """

  Scenario: Uninstalling a plugin from the user scope deletes its secrets and keeps the rest of the secrets file (D-PO4-06, D-PO4-01)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has written the secrets file of the user scope by hand with the mode 644 and this text:
      """
      {
        "note": "Do not sync this file.",
        "pluginSecrets": {
          "demo@fixtures": { "token": "dummy-value-7" },
          "other@fixtures": { "token": "dummy-value-8" }
        }
      }
      """
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled |         | user  | 1.0.0   |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "note": "Do not sync this file.",
        "pluginSecrets": {
          "other@fixtures": {
            "token": "dummy-value-8"
          }
        }
      }

      """

  Scenario: Uninstalling a plugin warns that its secrets may still be there while the secrets file cannot be read (D-PO4-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      {
        "demo@fixtures": { "options": { "mode": "fast" } },
        "other@fixtures": { "options": { "region": "eu" } }
      }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 644 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": dummy-value-7 } } }
      """
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                                                                                                                            |
      | severity     | warning                                                                                                                                                                                                                                                                            |
      | needs reload | true                                                                                                                                                                                                                                                                               |
      | summary      | A plugin operation needs attention.                                                                                                                                                                                                                                                |
      | advisories   | Saved secrets for demo@fixtures may not have been deleted. To remove them, make sure that the user's claude-plugins.secrets.json is readable and valid JSON, and then delete the entry "demo@fixtures" under "pluginSecrets". You can also revoke the secrets with their provider. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons    | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled | unreadable | user  | 1.0.0   |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "other@fixtures": { "options": { "region": "eu" } } }
      """
    Then the secrets file of the user scope has the mode 644 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": dummy-value-7 } } }
      """

  Scenario: Uninstalling a plugin from the user scope keeps its secrets while a file of the project scope cannot be read (D-PO4-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" } } }
      """
    Given the installation record of the project scope is not valid json
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                                                                                                                                                                                                                                                                                    |
      | severity     | warning                                                                                                                                                                                                                                                                                    |
      | needs reload | true                                                                                                                                                                                                                                                                                       |
      | summary      | A plugin operation needs attention.                                                                                                                                                                                                                                                        |
      | advisories   | The saved options of demo@fixtures were kept, because state.json of the project scope cannot be read, so it is not known whether demo@fixtures is still installed there. To delete them, remove the entry "demo@fixtures" under "pluginSecrets" in the user's claude-plugins.secrets.json. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons    | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled | unreadable | user  | 1.0.0   |
    Then the user scope has no installed plugins
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" } } }
      """
