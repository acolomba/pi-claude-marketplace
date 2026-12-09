Feature: Plugin reset earlier releases

  Reset rebuilds a scope that an earlier release wrote: it writes the missing claude-plugins.json
  from the old installation record, and it removes the mcp.json entries and agent files that only
  earlier releases created (RST-05, RST-06). Records and files in each release's own shape stand
  in for the upgrade, and a local marketplace for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |

  @mcp
  Scenario: Reset removes the marked mcp.json entries of a plugin the config does not declare and keeps the user's own server
    Given the published plugin "alpha" of the marketplace "fixtures" declares the mcp server "srv"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the mcp.json file of the project scope holds this text, as release 0.19.2 wrote it:
      """
      {
        "mcpServers": {
          "mine": {
            "command": "pi-features-users-own-mcp-server"
          },
          "srv": {
            "command": "pi-features-absent-mcp-server",
            "args": [],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/alpha",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/alpha"
            },
            "_piClaudeMarketplace": {
              "plugin": "alpha",
              "marketplace": "fixtures"
            }
          }
        }
      }

      """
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
    Then the mcp configuration file "mcp.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "mine": {
            "command": "pi-features-users-own-mcp-server"
          }
        }
      }

      """

  @mcp
  Scenario: Reset deletes an mcp.json that holds only the marked entries an earlier release wrote
    Given the published plugin "alpha" of the marketplace "fixtures" declares the mcp server "srv"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the mcp.json file of the project scope holds this text, as release 0.19.2 wrote it:
      """
      {
        "mcpServers": {
          "srv": {
            "command": "pi-features-absent-mcp-server",
            "args": [],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/alpha",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/alpha"
            },
            "_piClaudeMarketplace": {
              "plugin": "alpha",
              "marketplace": "fixtures"
            }
          }
        }
      }

      """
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
    Then the mcp configuration file "mcp.json" of the project scope does not exist

  Scenario: Reset removes a generated agent file that carries the pre-0.10 marker and keeps the user's own agent file
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the agents directory of the project scope holds the file "pi-claude-marketplace-fixtures-old.md" with the text "<!-- generated by pi-claude-marketplace -->"
    Given the agents directory of the project scope holds the file "mine.md" with the text "My own agent."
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
    Then the agents directory of the project scope holds these files:
      | file    | text          |
      | mine.md | My own agent. |

  Scenario: Reset writes claude-plugins.json from what release 0.4.3 left, without the record's autoupdate, then installs what it declares
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin marketplace autoupdate fixtures --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the project scope holds what release 0.4.3 left: its installation record and no config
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
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: Reset writes claude-plugins.json from a record that release 0.19.2 wrote and keeps the disabled plugin disabled
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope project"
    Given the user has run "/claude:plugin disable alpha@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.19.2" wrote it
    Given the user has deleted the config files of the project scope
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 4                         |
    Then the results list these marketplaces and plugins:
      | marketplace name    | marketplace scope | marketplace status | id             | name  | status    | reasons | scope   | version |
      | claude-plugins.json | project           | added              |                |       |           |         |         |         |
      | fixtures            | project           | added              | demo@fixtures  | demo  | installed |         | project | 1.0.0   |
      | fixtures            | project           | added              | alpha@fixtures | alpha | disabled  |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id             | enabled |
      | demo@fixtures  |         |
      | alpha@fixtures | false   |
    Then the installation record of the project scope holds these plugins:
      | id             | version | enabled |
      | alpha@fixtures | 1.0.0   | false   |
      | demo@fixtures  | 1.0.0   | true    |
