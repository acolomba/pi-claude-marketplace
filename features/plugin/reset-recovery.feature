Feature: Plugin reset recovery

  A reset refuses a scope it cannot read safely and changes nothing. When it
  fails partway, it leaves both configs as they were, and the next reset or an
  apply converges (RST-07, D-NBC-05). A local marketplace stands in for a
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
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | state.json at state.json has an unsupported schema version | false           |       |                  |
    Then the files of the project scope are unchanged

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

  Scenario: Reset refuses a scope whose state records plugins while its base config is missing, and changes nothing
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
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
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons   | scope   | cause chain                                                                                                                                                    | cause truncated | leaks | rollback partial |
      | claude-plugins.json | project           | failed             | not found           | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | not found | project | claude-plugins.json is missing while state.json holds records; run /claude:plugin apply, which writes it from the records, then run /claude:plugin reset again | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: Apply after a reset refused for a missing config lets the next reset complete
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has deleted the config files of the project scope
    Given the user has run "/claude:plugin reset --scope project", which failed
    Given the user has run "/claude:plugin apply --scope project"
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
