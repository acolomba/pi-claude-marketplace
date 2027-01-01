Feature: Plugin shared scope roots

  When this project's .pi folder is also the Pi agent folder, the user scope and the project scope
  share one store, so a command that changes one scope changes the other. Every such command refuses,
  names the way out, and changes nothing (ISO-03, D-SI-01). Reset refuses too, with or without a
  scope (ISO-05). A command that only reads warns and reads the user scope only (ISO-01). Once Pi
  runs with its own agent folder again, a refused command runs (ISO-05). A Pi started with its
  agent folder at this project's .pi folder stands in for a user who set PI_CODING_AGENT_DIR that
  way.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario Outline: Reset cannot write through a shared root
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Keep this." to its data directory in the project scope
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given pi runs with its agent folder at <folder>
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset <arguments>"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged
    Then the command result contains no absolute sandbox path

    Examples:
      | folder                                       | arguments                   |
      | this project's .pi folder                    | --keep-data                 |
      | a symbolic link to this project's .pi folder | --scope user --keep-data    |
      | a symbolic link to this project's .pi folder | --scope project --keep-data |

  Scenario: Reset cannot write through a shared root with a linked parent
    Given pi runs with its agent folder at this project's .pi folder through a linked parent folder
    Given the installation record of the project scope is not valid json
    Given the shared data of the project scope holds the file "notes.txt" with the text "Keep this." before the reset
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged
    Then the command result contains no absolute sandbox path

  Scenario: Uninstalling from the project scope refuses while this project's .pi folder is the Pi agent folder and changes nothing (ISO-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged
    Then the command result contains no absolute sandbox path

  Scenario Outline: The command "<command>" refuses while this project's .pi folder is the Pi agent folder and changes nothing (ISO-03)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the refusal." to its data directory in the project scope
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin <command>"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged
    Then the command result contains no absolute sandbox path

    Examples:
      | command                                   |
      | install demo@fixtures --scope user        |
      | install demo@fixtures --scope project     |
      | uninstall demo@fixtures --scope user      |
      | update                                    |
      | fetch demo@fixtures                       |
      | reinstall demo@fixtures                   |
      | enable demo@fixtures                      |
      | disable demo@fixtures                     |
      | configure demo@fixtures mode=slow         |
      | prune                                     |
      | apply                                     |
      | autoapply on                              |
      | autoapply inherit                         |
      | autoapply inherit --scope project --local |
      | autoapply --local --scope project inherit |
      | import                                    |
      | browse                                    |
      | bootstrap                                 |
      | info demo@fixtures --fetch                |
      | marketplace add {home}/marketplaces/tools |
      | marketplace remove fixtures               |
      | marketplace update fixtures               |
      | marketplace autoupdate fixtures           |
      | marketplace noautoupdate fixtures         |
      | reset                                     |
      | reset --scope user                        |
      | reset --scope project                     |

  Scenario: Installing refuses the same way when pi trusts the project (ISO-03)
    Given the marketplace "fixtures" is added to the project scope
    Given pi runs with its agent folder at this project's .pi folder, trusting the project
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged

  Scenario: A refused reset refuses the same way when the user runs it again, and changes nothing (ISO-03, ISO-05)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    Given the user has run "/claude:plugin reset --scope project", which failed
    When the user runs "/claude:plugin reset --scope project"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged

  Scenario Outline: The command "<command>" refuses a shared store of another generation with the scope-roots refusal (ISO-05, GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin <command>"
    Then the command reports these results:
      | kind                | severity | needs reload | relation |
      | scope-roots-refused | error    | false        | shared   |
    Then the files of the project scope are unchanged
    Then the command result contains no absolute sandbox path

    Examples:
      | command                                   |
      | reset                                     |
      | autoapply inherit                         |
      | autoapply --local --scope project inherit |

  Scenario: Listing a shared store whose records are of another generation warns first, then refuses for the user scope only (ISO-01, GEN-03)
    Given the marketplace "fixtures" is added to the project scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin list"
    Then the command reports these results:
      | kind                     | severity | needs reload | relation | scope | found                  |
      | scope-roots-shared       | warning  | false        | shared   |       |                        |
      | state-generation-refused | error    | false        |          | user  | {newer schema version} |
    Then the files of the project scope are unchanged

  Scenario: Listing shows a shared store's installation once, under the user scope, with one warning (ISO-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin list"
    Then the command reports these results:
      | kind               | severity | needs reload | relation | tally label | tally failures | tally warnings | tally success count |
      | scope-roots-shared | warning  | false        | shared   |             |                |                |                     |
      | cascade            | info     | false        |          | Plugin list | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the files of the project scope are unchanged

  Scenario: Plugin info shows a shared store's plugin once, under the user scope, with one warning (ISO-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin info demo@fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | relation | marketplace name | marketplace scope | marketplace details autoupdate | plugin id     | plugin name | plugin status | plugin reasons | plugin scope | plugin version | plugin components resolved | plugin components skills |
      | scope-roots-shared | warning  | false        | shared   |                  |                   |                                |               |             |               |                |              |                |                            |                          |
      | plugin-info        | info     | false        |          | fixtures         | user              | false                          | demo@fixtures | demo        | installed     |                | user         | 1.0.0          | true                       | demo-skill               |
    Then the files of the project scope are unchanged

  Scenario: Search finds a shared store's plugin once, under the user scope, with one warning (ISO-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin search demo"
    Then the command reports these results:
      | kind               | severity | needs reload | relation | tally label   | tally failures | tally warnings | tally success count | tally success verb |
      | scope-roots-shared | warning  | false        | shared   |               |                |                |                     |                    |
      | plugin-search      | info     | false        |          | Plugin search | 0              | 0              | 1                   | matched            |
    Then the results list these marketplaces and plugins:
      | id            | name | status    | reasons | scope | version | marketplace |
      | demo@fixtures | demo | installed |         | user  | 1.0.0   | fixtures    |
    Then the files of the project scope are unchanged

  Scenario: Pending reads a shared store once, as the user scope, with one warning (ISO-01)
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin pending"
    Then the command reports these results:
      | kind               | severity | needs reload | relation | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | scope-roots-shared | warning  | false        | shared   |             |                   |                |                |                     |
      | cascade            | info     | false        |          | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status       | reasons | scope |
      | fixtures         | user              | demo@fixtures | demo | will install |         | user  |
    Then the files of the project scope are unchanged

  Scenario: Autoapply shows only the user scope's config files of a shared store, with one warning (ISO-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin autoapply"
    Then the command reports these results:
      | kind               | severity | needs reload | relation | enabled | files                                                                                   |
      | scope-roots-shared | warning  | false        | shared   |         |                                                                                         |
      | autoapply-status   | info     | false        |          | false   | [{"scope":"user","file":"claude-plugins.json"},{"scope":"user","file":"claude-plugins.local.json"}] |
    Then the files of the project scope are unchanged

  Scenario: Marketplace list shows a shared store's marketplace once, under the user scope, with one warning (ISO-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin marketplace list"
    Then the command reports these results:
      | kind               | severity | needs reload | relation | tally label      | tally failures | tally warnings | tally success count |
      | scope-roots-shared | warning  | false        | shared   |                  |                |                |                     |
      | cascade            | info     | false        |          | Marketplace list | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace details autoupdate | marketplace details last updated at |
      | fixtures         | user              | false                          | {scenario time}                     |
    Then the files of the project scope are unchanged

  Scenario: Marketplace info shows a shared store's marketplace once, under the user scope, with one warning (ISO-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin marketplace info fixtures --scope project"
    Then the command reports these results:
      | kind               | severity | needs reload | relation | name     | scope | details autoupdate | details last updated at | source kind | source abs path              | owner name |
      | scope-roots-shared | warning  | false        | shared   |          |       |                    |                         |             |                              |            |
      | marketplace-info   | info     | false        |          | fixtures | user  | false              | {scenario time}         | path        | {home}/marketplaces/fixtures | features   |
    Then the files of the project scope are unchanged

  Scenario: A refused uninstall runs once pi restarts with its own agent folder (ISO-05, D-SI-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project", which failed
    When the user restarts pi with its own agent folder
    Then the session reports no results
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the project scope has no installed plugins

  Scenario: A refused reset runs once pi restarts with its own agent folder, and moves no record between scopes (ISO-05, D-SI-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the user has run "/claude:plugin reset --scope project", which failed
    When the user restarts pi with its own agent folder
    Then the session reports no results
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
    Then the user scope holds no marketplace record

  Scenario: The option list reads a shared store once, with one warning (D-PO3-05, ISO-01)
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
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the command reports these results:
      | kind | severity | needs reload | relation | plugin | lists |
      | scope-roots-shared | warning | false | shared | | |
      | plugin-options | info | false | | demo@fixtures | [{"scopes":["user"],"options":[{"key":"url","title":"Server URL","required":true,"sensitive":false,"state":"not-set"}]}] |
    Then the files of the project scope are unchanged

  Scenario: Configure across all marketplaces reads a shared store once and warns the user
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
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with its agent folder at this project's .pi folder
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin configure"
    Then the command reports these results:
      | kind               | severity | needs reload | relation |
      | scope-roots-shared | warning  | false        | shared   |
      | plugin-options     | info     | false        |          |
    Then the results list these marketplaces and plugins:
      | plugin        | lists                                                                                                                    |
      | demo@fixtures | [{"scopes":["user"],"options":[{"key":"url","title":"Server URL","required":true,"sensitive":false,"state":"not-set"}]}] |
    Then the files of the project scope are unchanged
