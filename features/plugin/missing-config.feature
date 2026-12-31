Feature: Plugin missing config

  A scope whose base config is missing gets no config from a load, apply, pending, or autoapply.
  A plan that would remove a plugin or a marketplace stops on one failed row naming the file and
  the reset remedy (D-NBC-06). A directory marketplace stands in for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: A load with no config stops the scope on the missing base config and changes nothing (D-NBC-06)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has deleted the config files of the project scope
    Given the files of the project scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | summary                      | tally label       | tally failures | tally warnings |
      | cascade | error    | false        | Some operations have failed. | Reconcile pending | 2              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons   | scope   | cause chain                                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | not found           | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | not found | project | The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json. | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: An autoapply load with no base config stops the scope on the missing base config and changes nothing (D-NBC-06)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has deleted the config files of the project scope
    Given a config in scope project and layer local, with this text:
      """
      { "autoapply": true }
      """
    Given the files of the project scope are remembered
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                      | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | Some operations have failed. | Reconcile   | 2              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons   | scope   | cause chain                                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | not found           | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | not found | project | The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json. | false           |       |                  |
    Then the files of the project scope are unchanged

  Scenario: Pending with no base config lists the missing base config instead of the plan (D-NBC-06)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has deleted the config files of the project scope
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind           | cascade                      |
      | needs reload   | false                        |
      | severity       | error                        |
      | summary        | Some operations have failed. |
      | tally failures | 2                            |
      | tally label    | Reconcile pending            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons   | scope   | cause chain                                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | not found           | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | not found | project | The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Applying with no base config stops on the missing base config and keeps the plugin installed (D-NBC-06)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has deleted the config files of the project scope
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade    |
      | needs reload   | false                        |
      | severity       | error                        |
      | summary        | Some operations have failed. |
      | tally failures | 2                            |
      | tally label    | Reconcile                    |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons   | scope   | cause chain                                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | not found           | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | not found | project | The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the project scope stages these skills and prompts:
      | kind  | name       |
      | skill | demo-skill |

  Scenario: Inherit leaves missing Base and its installations intact while On refuses to create it
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has deleted the config files of the project scope
    Given a config in scope project and layer local, with this text:
      """
      { "autoapply" : true }
      """
    Given the files of the project scope are remembered
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin autoapply --scope project inherit"
    Then the result comes from the autoapply command
    Then the result has these fields:
      | kind         | autoapply-status                                   |
      | severity     | info                                               |
      | needs reload | false                                              |
      | enabled      | true                                               |
      | source scope | project                                            |
      | source file  | claude-plugins.local.json                          |
      | files        | [{"scope":"project","file":"claude-plugins.json"}] |
    Then the files of the project scope are unchanged
    Then the config bytes of the user scope are unchanged
    Then the "claude-plugins.json" file of the project scope does not exist
    When the user runs "/claude:plugin autoapply on --scope project"
    Then the result comes from the autoapply command
    Then the result has these fields:
      | kind           | cascade                      |
      | needs reload   | false                        |
      | severity       | error                        |
      | summary        | Some operations have failed. |
      | tally failures | 2                            |
      | tally label    | Reconcile pending            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons   | scope   | cause chain                                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | not found           | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | not found | project | The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json. | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the files of the project scope are unchanged
    Then the config bytes of the user scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: A load writes no base config when the local config declares every record (D-NBC-06)
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/fixtures --scope project --local"
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    When the user reloads pi
    Then the session reports no results
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Applying with no base config changes nothing when the local config declares every record (D-NBC-06)
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/fixtures --scope project --local"
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: Autoapply on writes the base config when the local config declares every record (D-NBC-06)
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/fixtures --scope project --local"
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    When the user runs "/claude:plugin autoapply on --scope project"
    Then the result has these fields:
      | kind         | autoapply-status                                                |
      | severity     | info                                                            |
      | needs reload | false                                                           |
      | enabled      | true                                                            |
      | source scope | project                                                         |
      | source file  | claude-plugins.json                                             |
      | files        | [{"scope":"project","file":"claude-plugins.json","value":true}] |
      | set scope    | project                                                         |
      | set file     | claude-plugins.json                                             |
      | set value    | true                                                            |
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: Adding a marketplace to the local config with no base config reports the missing base config instead of installing a dependency (D-NBC-06)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | demo | 1.0.0   | lib@other    |
    Given the marketplace "fixtures" allows dependencies on the marketplace "other"
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the user has deleted the config files of the project scope
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/other --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id                        | name                | status | reasons   | scope   | cause chain                                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | other            | project           | added              | claude-plugins.json@other | claude-plugins.json | failed | not found | project | The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope project --keep-data to write it from state.json. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope does not exist
