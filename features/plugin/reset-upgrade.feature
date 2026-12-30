Feature: Plugin reset upgrade

  A user who upgrades from release 0.23.0, the last release with migration
  code, runs one reset and gets the scope that a fresh install of the same
  declarations gives, with every leftover of earlier releases gone and the
  user's own files kept (RST-05, RST-06). Records in that release's shape stand
  in for the upgrade, and a local marketplace for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source

  Scenario: Reset with an explicit current scope leaves the other generation alone
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Keep this." to its data directory in the user scope
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset --scope user --keep-data"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons   | scope | version |
      | fixtures         | user              | added              | demo@fixtures | demo | installed | data kept | user  | 1.0.0   |
    Then the data directory of "demo@fixtures" in the user scope holds these files:
      | file      | text       |
      | notes.txt | Keep this. |
    Then the files of the project scope are unchanged

  Scenario: Reset writes claude-plugins.json from a record that release 0.23.0 wrote and leaves out the plugin installed as a dependency
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.0.0   |              |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install app@fixtures --scope project"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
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
      | marketplace name    | marketplace scope | marketplace status | id           | name | status    | reasons              | scope   | version |
      | claude-plugins.json | project           | added              |              |      |           |                      |         |         |
      | fixtures            | project           | added              | app@fixtures | app  | installed |                      | project | 1.0.0   |
      | fixtures            | project           | added              | lib@fixtures | lib  | installed | dependency installed | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | app@fixtures |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@fixtures | 1.0.0   | true    |
      | lib@fixtures | 1.0.0   | true    |

  Scenario: Reset removes the workflow files that an earlier release saved in the former directory and keeps the user's file there
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the former saved workflows directory of the project holds the workflows the installation record names, and the user's file "theirs.json" with the text "Their own workflow.", before the reset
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
    Then the reset has left only the user's file "theirs.json" with the text "Their own workflow." in the former saved workflows directory of the project

  @mcp
  Scenario: Reset turns a scope that release 0.23.0 wrote, with every kind of leftover, into the scope a fresh install gives, and keeps the user's own files
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the published plugin "alpha" of the marketplace "fixtures" declares the mcp server "srv"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has saved the workflow file "mine.json" with the text "My own workflow." in the project before the reset
    Given the agents directory of the project scope holds the file "mine.md" with the text "My own agent."
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given what the project scope holds is remembered before the reset
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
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
    Given the agents directory of the project scope holds the file "pi-claude-marketplace-fixtures-old.md" with the text "<!-- generated by pi-claude-marketplace -->"
    Given the former saved workflows directory of the project holds the workflows the installation record names, and the user's file "theirs.json" with the text "Their own workflow.", before the reset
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
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons                       | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | project | 1.0.0   |
    Then the project scope holds what it held before the reset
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
    Then the agents directory of the project scope holds these files:
      | file    | text          |
      | mine.md | My own agent. |
    Then the reset has kept the user's workflow file "mine.json" with the text "My own workflow." in the project
    Then the reset has left only the user's file "theirs.json" with the text "Their own workflow." in the former saved workflows directory of the project

  Scenario: Reset with no scope rebuilds a project scope and a user scope that release 0.23.0 wrote, and reinstalls the plugin of each
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope user"
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the installation record of the user scope is rewritten as release "0.23.0" wrote it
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

  Scenario: Reset with no scope rebuilds only the project scope that release 0.23.0 wrote and leaves the user scope and its plugin data as they were
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope user"
    Given the plugin "alpha@fixtures" has written the file "notes.txt" with the text "Kept by the user." to its data directory in the user scope
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    Given the files of the user scope are remembered
    When the user runs "/claude:plugin reset"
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
    Then the files of the user scope are unchanged

  Scenario: Reset with no scope rebuilds only the user scope that release 0.23.0 wrote and leaves the project scope and its plugin data as they were
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install alpha@fixtures --scope user"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the user." to its data directory in the project scope
    Given the installation record of the user scope is rewritten as release "0.23.0" wrote it
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin reset"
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
    Then the installation record of the user scope holds these plugins:
      | id             | version | enabled |
      | alpha@fixtures | 1.0.0   | true    |
    Then the files of the project scope are unchanged
