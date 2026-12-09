Feature: Plugin reset

  Reset deletes what the extension derived for a scope and rebuilds it from the
  scope's configs, through the code that apply uses (D-NBC-01). The scenarios
  run the real extension in a headless Pi and use a local marketplace in place
  of a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |

  Scenario: Reset reinstalls the plugin a project scope declares
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Reset leaves both configs of the scope as they were
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer local, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | alpha  |         |
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures  | demo  | installed |         | project | 1.0.0   |
      | fixtures         | project           | added              | alpha@fixtures | alpha | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id             | version | enabled |
      | alpha@fixtures | 1.0.0   | true    |
      | demo@fixtures  | 1.0.0   | true    |
    Then the config bytes of the project scope are unchanged

  Scenario: Reset completes its flags
    When the user requests plugin completions for "reset -"
    Then the plugin completion set for "reset -" contains these suggestions:
      | label       | value                | description                                               |
      | --scope     | "reset --scope "     | Scope: user or project                                    |
      | --keep-data | "reset --keep-data " | Keep the scope's plugin data; data/_shared is always kept |

  Scenario: Reset installs a plugin at the version its marketplace offers now
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.1.0   |
      | alpha | 1.0.0   |
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed |         | project | 1.1.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.1.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.1.0. |

  Scenario: Reset installs a pinned git plugin at the commit its marketplace entry pins
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install urlp@gits --scope project"
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 2.0.0   |      |
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id        | name | status    | reasons | scope   | version |
      | gits             | project           | added              | urlp@gits | urlp | installed |         | project | 1.0.0   |
    Then the git-source plugin "urlp" installed in the project scope runs revision 1 of its repository
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | urlp@gits | 1.0.0   | true    |
    Then the config bytes of the project scope are unchanged

  Scenario: Reset installs an unpinned git plugin at its repository's newest commit
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | urlp | url         | urlp       | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install urlp@gits --scope project"
    Given the git repository "urlp" holds these plugins:
      | name | version | path |
      | urlp | 2.0.0   |      |
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id        | name | status    | reasons | scope   | version |
      | gits             | project           | added              | urlp@gits | urlp | installed |         | project | 2.0.0   |
    Then the git-source plugin "urlp" installed in the project scope runs revision 2 of its repository
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | urlp@gits | 2.0.0   | true    |
    Then the config bytes of the project scope are unchanged

  Scenario: Reset installs the dependencies of a plugin the config declares
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.2.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    |         |
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id        | name | status    | reasons              | scope   | version |
      | tools            | project           | added              | app@tools | app  | installed |                      | project | 1.0.0   |
      | tools            | project           | added              | lib@tools | lib  | installed | dependency installed | project | 1.2.0   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.2.0   | true    |
    Then the config bytes of the project scope are unchanged

  Scenario: Reset installs a plugin the config declares disabled and keeps it disabled
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status   | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | disabled |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |
    Then the config bytes of the project scope are unchanged
    When the user reloads pi
    Then the session offers no skills

  Scenario: Reset installs enabled a plugin whose manifest says defaultEnabled false when the config declares it bare
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "defaultEnabled": false },
          { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the config bytes of the project scope are unchanged
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |

  Scenario: Reset with no scope resets the project scope and the user scope in one cascade
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope user"
    When the user runs "/claude:plugin reset"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 4                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures  | demo  | installed |         | project | 1.0.0   |
      | fixtures         | user              | added              | alpha@fixtures | alpha | installed |         | user    | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the installation record of the user scope holds these plugins:
      | id             | version | enabled |
      | alpha@fixtures | 1.0.0   | true    |

  Scenario: Reset with --scope user leaves the project scope as it was
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope user"
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope user"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | status    | reasons | scope | version |
      | fixtures         | user              | added              | alpha@fixtures | alpha | installed |         | user  | 1.0.0   |
    Then the files of the project scope are unchanged

  Scenario: Reset reports a row for each plugin and marketplace the config no longer declares
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | helper | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope project"
    Given the user has run "/claude:plugin install helper@tools --scope project"
    Given a config in scope project and layer base, with these marketplaces:
      | name     | source                       | autoupdate |
      | fixtures | {home}/marketplaces/fixtures |            |
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 5                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name   | status      | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures  | demo   | installed   |         | project | 1.0.0   |
      | fixtures         | project           | added              | alpha@fixtures | alpha  | uninstalled |         | project | 1.0.0   |
      | tools            | project           | removed            | helper@tools   | helper | uninstalled |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Reset in json mode reports the result it reports over rpc
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin reset --scope project" in pi's json mode
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Reset in the terminal shows its cascade and the reload hint
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin reset --scope project" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project] (added)
        ● demo v1.0.0 (installed)

      Reset: 2 successes

      /reload to pick up changes
      """

  Scenario: Reset of two empty scopes says there is nothing to change and creates no config
    When the user runs "/claude:plugin reset" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Reset: nothing to change.
      """
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the user scope does not exist
