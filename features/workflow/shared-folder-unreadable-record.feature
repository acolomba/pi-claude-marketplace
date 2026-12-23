Feature: Workflow shared folder unreadable record

  In one shared workflow folder, a removal must know which workflows the other side installed. These
  scenarios protect a plugin with workflows while that installation record cannot be read: the
  removal is refused, and nothing of the plugin changes (D-SI-02). A local marketplace stands in for
  a published one, and broken JSON for any record this release cannot read.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name  | version | dependencies |
      | app   | 1.0.0   | demo         |
      | demo  | 1.0.0   |              |
      | plain | 1.0.0   |              |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope

  Scenario Outline: A user <verb> is refused while the project scope's record cannot be read
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin <verb> demo@fixtures --scope user"
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | version | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | 1.0.0   | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |
    Then the command result contains no absolute sandbox path

    Examples:
      | verb      |
      | uninstall |
      | disable   |

  Scenario: A user uninstall of a plugin without workflows works while the project scope's record cannot be read
    Given the user has run "/claude:plugin install plain@fixtures --scope user"
    Given the installation record of the project scope is not valid json
    When the user runs "/claude:plugin uninstall plain@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id             | name  | status      | reasons | scope | version |
      | fixtures         | user              | plain@fixtures | plain | uninstalled |         | user  | 1.0.0   |
    Then the user scope has no installed plugins

  Scenario: A user prune keeps a dependency with workflows while the project scope's record cannot be read
    Given the user has run "/claude:plugin install app@fixtures --scope user", which warned
    Given the user has run "/claude:plugin uninstall app@fixtures --scope user"
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin prune --scope user"
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | false        | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | version | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | 1.0.0   | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |

  Scenario: A user uninstall with --prune keeps a dependency with workflows while the project scope's record cannot be read
    Given the user has run "/claude:plugin install app@fixtures --scope user", which warned
    Given the installation record of the project scope is not valid json
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin uninstall app@fixtures --scope user --prune"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons    | scope | version | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | app@fixtures  | app  | uninstalled |            | user  | 1.0.0   |                                                                                                                                                                                                                                     |                 |       |                  |
      | fixtures         | user              | demo@fixtures | demo | failed      | unreadable | user  | 1.0.0   | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |

  Scenario: Removing a marketplace uninstalls only the plugin without workflows while the project scope's record cannot be read
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install plain@fixtures --scope user"
    Given the installation record of the project scope is not valid json
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin marketplace remove fixtures --scope user"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload | summary                      |
      | cascade | error    | true         | Some operations have failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | status      | reasons    | scope | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | failed             | plain@fixtures | plain | uninstalled |            | user  |                                                                                                                                                                                                                                     |                 |       |                  |
      | fixtures         | user              | failed             | demo@fixtures  | demo  | failed      | unreadable | user  | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |

  Scenario: Applying a config that drops a plugin with workflows is refused while the project scope's record cannot be read
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin apply --scope user"
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | A plugin operation has failed. | Reconcile   | 1              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |

  Scenario: Applying a config that disables a plugin with workflows is refused while the project scope's record cannot be read
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   | false   |
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin apply --scope user"
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | A plugin operation has failed. | Reconcile   | 1              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |

  Scenario: Applying a config that drops a marketplace is refused for its plugin with workflows while the project scope's record cannot be read
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given a config in scope user and layer base, with this text:
      """
      { "schemaVersion": 1 }
      """
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin apply --scope user"
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                      | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | Some operations have failed. | Reconcile   | 2              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | failed             | demo@fixtures | demo | failed | unreadable | user  | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |

  Scenario: A user uninstall in another project is refused while the home project's record cannot be read
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the installation record of the project scope is not valid json
    Given the files of the user scope are remembered
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports no results
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the files of the user scope are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | version | cause chain                                                                                                                                                                                                                                                            | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | 1.0.0   | the state.json of the project in your home folder cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. In your home folder, run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |
    Then the command result contains no absolute sandbox path
