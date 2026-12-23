Feature: Workflow shared folder reset

  In one shared workflow folder, a reset must know which workflows the other side installed. It
  reads the record of an earlier release too, and while a record cannot be read it changes nothing
  of the scope and says which file to repair (D-SI-02). A local marketplace stands in for a
  published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | plain | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."

  Scenario: A user reset in another project reinstalls a workflow while the home project's record is of an earlier release
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install plain@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the installation record bytes of the project scope are remembered
    Given the saved workflow files of the project are remembered
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset and the companion "pi-dynamic-workflows"
    Then the session reports no results
    When the user runs "/claude:plugin reset --scope user"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reset       | 0              | 0              | 2                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | added              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the saved workflow files of the project in the home folder are unchanged
    Then the installation record bytes of the project in the home folder are unchanged
    When the user reloads pi
    Then the session reports no results
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command     | description |
      | /demo:hello | Says hello. |

  Scenario: A user reset in another project is refused while the home project's record cannot be read, and works once the user moves that record aside
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports no results
    When the user runs "/claude:plugin reset --scope user"
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project in the home folder are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                      | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | Some operations have failed. | Reset       | 2              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope | cause chain                                                                                                                                                                                                                                                                                        | cause truncated | leaks | rollback partial |
      | state.json       | user              | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | user  | the state.json of the project in your home folder cannot be read, so it is not clear which workflows it installed, and this scope was not changed. In your home folder, run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. Then reset this scope again. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    When the user moves the installation record of the project in the home folder aside
    When the user runs "/claude:plugin reset --scope user"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons                       | scope | version |
      | fixtures         | user              | added              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | user  | 1.0.0   |
    Then the saved workflow files of the project in the home folder are unchanged
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: The project reset that a refused user reset advises names the step that lets the user reset work
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has deleted the config files of the user scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin reset --scope user"
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project are unchanged
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope | cause chain                                                                                                                                                                                                                                                     | cause truncated | leaks | rollback partial |
      | state.json       | user              | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | user  | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this scope was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. Then reset this scope again. | false           |       |                  |
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                             | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data | false           |       |                  |
    When the user moves the installation record of the project in the home folder aside
    When the user runs "/claude:plugin reset --scope user"
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | id            | name | status    | reasons                       | scope | version |
      | claude-plugins.json | user              | added              |               |      |           |                               |       |         |
      | fixtures            | user              | added              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | user  | 1.0.0   |
    Then the saved workflow files of the project are unchanged

  Scenario: A project reset at home is refused while the user scope's record cannot be read
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the installation record of the user scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                     | severity | needs reload | scope | found                  | relation | plugins       |
      | state-generation-skipped | warning  | false        | user  | {newer schema version} |          |               |
      | workflow-folder-shared   | warning  | false        |       |                        | shared   | demo@fixtures |
    When the user runs "/claude:plugin reset --scope project"
    Then the files of the project scope are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                      | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | Some operations have failed. | Reset       | 2              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                                                                                                                                               | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | the state.json of the user scope cannot be read, so it is not clear which workflows it installed, and this scope was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it. Then reset this scope again. | false           |       |                  |

  Scenario: A reset with no scope rebuilds the project scope when the home project's record stops the user scope
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports no results
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/fixtures --scope project"
    Then the result lists these marketplaces:
      | name     | scope   | status |
      | fixtures | project | added  |
    When the user runs "/claude:plugin reset"
    Then the files of the user scope are unchanged
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope | cause chain                                                                                                                                                                                                                                                                                        | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              |                     |                       |            |        |            |       |                                                                                                                                                                                                                                                                                                    |                 |       |                  |
      | state.json       | user              | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | user  | the state.json of the project in your home folder cannot be read, so it is not clear which workflows it installed, and this scope was not changed. In your home folder, run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. Then reset this scope again. | false           |       |                  |

  Scenario: A user reset of a plugin without workflows works while the project scope's record cannot be read
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install plain@fixtures --scope user"
    Given the installation record of the project scope is not valid json
    When the user runs "/claude:plugin reset --scope user"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reset       | 0              | 0              | 2                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | status    | reasons | scope | version |
      | fixtures         | user              | added              | plain@fixtures | plain | installed |         | user  | 1.0.0   |
