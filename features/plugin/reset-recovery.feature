Feature: Plugin reset recovery

  A reset refuses a scope it cannot read safely and changes nothing. With
  records and no base config, it first writes claude-plugins.json from them
  (RST-06). When it fails partway, the configs stay, and the next reset or an
  apply converges (RST-07, D-NBC-05). A record that lacks a member a current
  install writes leaves its scope unreadable to every other command, and a
  reset rebuilds the scope (GEN-05). A local marketplace stands in for a
  published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |

  Scenario: Reset refuses a scope whose installation record this release cannot read, and changes nothing
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade    |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reset                        |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                             | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data | false           |       |                  |
    Then the files of the project scope are unchanged

  Scenario: A project reset is refused while the user scope's record is of an earlier release, and works once the advised reset has rebuilt it
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the user scope is rewritten as release "0.23.0" wrote it
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the files of the project scope are unchanged
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | the state.json of the user scope cannot be read, and a project reset needs the marketplaces it records, so this scope was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it. Then reset this scope again. | false           |       |                  |
    When the user runs "/claude:plugin reset --scope user --keep-data"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status |
      | fixtures         | user              | added              |
    When the user runs "/claude:plugin reset --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A project reset is refused while the user scope's record is not valid json
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the user scope is not valid json
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the files of the project scope are unchanged
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | the state.json of the user scope cannot be read, and a project reset needs the marketplaces it records, so this scope was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it. Then reset this scope again. | false           |       |                  |

  Scenario: Reset with no scope leaves the project scope as it was when both records are old and the user scope cannot be reset
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the installation record of the user scope is rewritten with a schema version this release does not read
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset"
    Then the files of the project scope are unchanged
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | the state.json of the user scope cannot be read, and a project reset needs the marketplaces it records, so this scope was not changed. Run /claude:plugin reset --scope user --keep-data, which repairs it or says what stops it. Then reset this scope again. | false           |       |                  |
      | state.json       | user              | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | user    | state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data                                                                                                                        | false           |       |                  |

  Scenario: The reset that a refused reset advises installs the plugin again and keeps its data
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the reset." to its data directory in the project scope
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    When the user runs "/claude:plugin reset --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                             | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data | false           |       |                  |
    When the user moves the installation record of the project scope aside
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons   | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed | data kept | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text               |
      | notes.txt | Kept by the reset. |

  @mcp
  Scenario: Reset refuses a scope whose mcp-adapter.json does not parse, and changes nothing
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has written the mcp-adapter.json file of the project scope with this text:
      """
      { "mcpServers": {
      """
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade    |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reset                        |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                                | name             | status | reasons    | scope   | cause chain                                                            | cause truncated | leaks | rollback partial |
      | mcp-adapter.json | project           | failed             | unreadable          | mcp-adapter.json@mcp-adapter.json | mcp-adapter.json | failed | unreadable | project | MCP config mcp-adapter.json is not valid JSONC; it was left unchanged. | false           |       |                  |
    Then the files of the project scope are unchanged

  Scenario: Reset writes claude-plugins.json from the installation record when the base config is missing, then installs what it declares
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has deleted the config files of the project scope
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
      | marketplace name    | marketplace scope | marketplace status | id            | name | status    | reasons | scope   | version |
      | claude-plugins.json | project           | added              |               |      |           |         |         |         |
      | fixtures            | project           | added              | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.local.json" file of the project scope does not exist

  Scenario: Reset of a scope whose config does not parse reports only the config and changes nothing
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer base, with this text:
      """
      { "plugins":
      """
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade    |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reset                        |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons          | scope   | cause chain                                     | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | invalid manifest    | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | invalid manifest | project | JSON parse failed: Unexpected end of JSON input | false           |       |                  |
    Then the files of the project scope are unchanged

  Scenario: Reset refuses a scope whose installation record it cannot read while the base config is missing, writes no config, and changes nothing
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    Given the user has deleted the config files of the project scope
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade    |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reset                        |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                                                             | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | state.json at state.json has an unsupported schema version; move state.json aside, then run /claude:plugin reset again with --keep-data | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: A reset that cannot clear the extension folder fails, keeps both configs, and the next reset completes
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | helper | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install helper@tools --scope project"
    Given the config bytes of the project scope are remembered
    Given the folder that holds the checkout of the marketplace "tools" in the project scope is read-only
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade    |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reset                        |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id              | name    | status | reasons           | scope   | cause chain                              | cause truncated | leaks | rollback partial |
      | sources          | project           | failed             | permission denied   | sources@sources | sources | failed | permission denied | project | EACCES: permission denied, rmdir 'tools' | false           |       |                  |
    Then the config bytes of the project scope are unchanged
    When the folder that holds the checkout of the marketplace "tools" in the project scope becomes writable again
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
      | marketplace name | marketplace scope | marketplace status | id           | name   | status    | reasons | scope   | version |
      | tools            | project           | added              | helper@tools | helper | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | helper@tools | 1.0.0   | true    |
    Then the config bytes of the project scope are unchanged

  Scenario: A reset whose rebuild cannot install a plugin keeps both configs as they were
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config bytes of the project scope are remembered
    Given the published plugin "demo" of the marketplace "fixtures" has an unreadable skill file
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade      |
      | severity            | error                          |
      | needs reload        | false                          |
      | summary             | A plugin operation has failed. |
      | tally label         | Reset                          |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | tally success count | 1                              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status | reasons           | scope   | leaks | rollback partial |
      | fixtures         | project           | added              | demo@fixtures | demo | failed | permission denied | project |       |                  |
    Then the project scope has no installed plugins
    Then the config bytes of the project scope are unchanged

  Scenario: The next reset installs a plugin that a failed reset could not install
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config bytes of the project scope are remembered
    Given the published plugin "demo" of the marketplace "fixtures" has an unreadable skill file
    Given the user has run "/claude:plugin reset --scope project", which failed
    Given the unreadable skill file of the published plugin "demo" of the marketplace "fixtures" can be read again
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

  Scenario: Apply installs a plugin that a failed reset could not install
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config bytes of the project scope are remembered
    Given the published plugin "demo" of the marketplace "fixtures" has an unreadable skill file
    Given the user has run "/claude:plugin reset --scope project", which failed
    Given the unreadable skill file of the published plugin "demo" of the marketplace "fixtures" can be read again
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the config bytes of the project scope are unchanged

  Scenario: A reset whose project scope is locked still resets the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope user"
    Given the config bytes of the user scope are remembered
    Given another process holds the state lock of the project scope
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade    |
      | severity            | error                        |
      | needs reload        | true                         |
      | summary             | Some operations have failed. |
      | tally label         | Reset                        |
      | tally failures      | 2                            |
      | tally warnings      | 0                            |
      | tally success count | 2                            |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status    | reasons   | scope   | version | cause chain                                                                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | user              | added              |                     | alpha@fixtures        | alpha      | installed |           | user    | 1.0.0   |                                                                                                                   |                 |       |                  |
      | state.json       | project           | failed             | lock held           | state.json@state.json | state.json | failed    | lock held | project |         | Another pi-claude-marketplace operation is in progress for project scope (.state-lock). Retry after it completes. | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the installation record of the user scope holds these plugins:
      | id             | version | enabled |
      | alpha@fixtures | 1.0.0   | true    |
    Then the config bytes of the user scope are unchanged

  @mcp
  Scenario Outline: A record that lacks its <member> member makes its scope unreadable until a reset rebuilds it (GEN-05, RMV-04)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope lacks its "<member>" member
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind           | cascade                        |
      | severity       | error                          |
      | needs reload   | false                          |
      | summary        | A plugin operation has failed. |
      | tally label    | Plugin list                    |
      | tally failures | 1                              |
      | tally warnings | 0                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name   | status | reasons    | scope   | cause chain                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | (list)           | project           | (list)@(list) | (list) | failed | unreadable | project | state.json at {project dir}/.pi/pi-claude-marketplace/state.json failed schema validation: /marketplaces/fixtures/plugins/demo: must have required properties <member> | false           |       |                  |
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
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 2           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons | scope   | version |
      | fixtures         | project           | alpha@fixtures | alpha | available |         |         | 1.0.0   |
      | fixtures         | project           | demo@fixtures  | demo  | installed |         | project | 1.0.0   |

    Examples:
      | member             |
      | mcpServerConfigs   |
      | mcpBundle          |
      | hookEntries        |
      | compatibilityBasis |
      | dependencyDisabled |
      | userConfig         |
