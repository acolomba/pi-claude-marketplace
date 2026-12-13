Feature: Plugin reset removal

  A reset deletes what the extension created in a scope and keeps every file
  and entry the user wrote there, and the shared data (RST-02, RST-04,
  D-08-02). A local marketplace stands in for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |

  Scenario: Reset removes the agent files it generated and keeps the user's own agent files
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper"
    Given the marketplace "fixtures" is added to the project scope
    Given the agents directory of the project scope holds the file "mine.md" with the text "My own agent."
    Given the agents directory of the project scope holds the file "pi-claude-marketplace-other-notes.md" with the text "My own notes agent."
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given a config in scope project and layer base, with this text:
      """
      {}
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
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the agents directory of the project scope holds these files:
      | file                                 | text                |
      | mine.md                              | My own agent.       |
      | pi-claude-marketplace-other-notes.md | My own notes agent. |

  @mcp
  Scenario: Reset removes the server entries it wrote in mcp-adapter.json and keeps the user's own server
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"srv": {"command": "pi-features-absent-mcp-server", "args": []}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has written these fields on the mcp server "mine" in the mcp-adapter.json file of the project scope:
      """
      {"command": "my-server"}
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given a config in scope project and layer base, with this text:
      """
      {}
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
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "mine": {
            "command": "my-server"
          }
        }
      }

      """

  @mcp
  Scenario: Reset keeps the user's choice to disable the server of a plugin it installs again
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"srv": {"command": "pi-features-absent-mcp-server", "args": []}}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has disabled the mcp server "plugin_demo_srv_" in the mcp-adapter.json file of the project scope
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
    Then the mcp configuration file "mcp-adapter.json" of the project scope holds this text:
      """
      {
        "mcpServers": {
          "plugin_demo_srv_": {
            "command": "pi-features-absent-mcp-server",
            "args": [],
            "env": {
              "CLAUDE_PLUGIN_ROOT": "{home}/marketplaces/fixtures/plugins/demo",
              "CLAUDE_PLUGIN_DATA": "{project dir}/.pi/pi-claude-marketplace/data/fixtures/demo"
            },
            "directTools": "search",
            "toolPrefix": "mcp",
            "disabled": true,
            "requestTimeoutMs": 1800000,
            "lifecycle": "lazy-keep-alive",
            "openUi": false,
            "_piClaudeMarketplace": {
              "plugin": "demo",
              "marketplace": "fixtures",
              "defaultFields": {
                "requestTimeoutMs": 1800000,
                "lifecycle": "lazy-keep-alive",
                "openUi": false
              }
            }
          }
        }
      }

      """

  @builtin-only
  Scenario: Reset unregisters from pi's built-in mcp the servers of a plugin the config no longer declares (RST-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"srv": {"stub": {}}}}
      """
    Given the published plugin "alpha" of the marketplace "fixtures" has the file ".mcp.json" with these stub mcp servers:
      """
      {"mcpServers": {"keep": {"stub": {}}}}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has run "/claude:plugin install alpha@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and a probe of the mcp servers registered with pi's built-in mcp
    Given a config in scope user and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | alpha  |         |
    When the user runs "/claude:plugin reset --scope user"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | status      | reasons | scope | version |
      | fixtures         | user              | added              | alpha@fixtures | alpha | installed   |         | user  | 1.0.0   |
      | fixtures         | user              | added              | demo@fixtures  | demo  | uninstalled |         | user  | 1.0.0   |
    When the user asks pi for the configs of the mcp servers registered with it
    Then pi holds these mcp server configs, apart from each stdio server's command and arguments:
      | name              | config                                                                                                                                                                                       |
      | plugin_alpha_keep | {"env":{"CLAUDE_PLUGIN_ROOT":"{home}/marketplaces/fixtures/plugins/alpha","CLAUDE_PLUGIN_DATA":"{agent dir}/pi-claude-marketplace/data/fixtures/alpha"},"timeout":1800,"exposure":"deferred"} |

  Scenario: Reset removes the saved workflow files it wrote and keeps the user's own
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has saved the workflow file "mine.json" with the text "My own workflow." in the project before the reset
    Given a config in scope project and layer base, with this text:
      """
      {}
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
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the saved workflows directory of the project holds these files:
      | file      |
      | mine.json |
    Then the reset has kept the user's workflow file "mine.json" with the text "My own workflow." in the project

  Scenario: Reset deletes the plugin data and keeps the shared data
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Deleted by the reset." to its data directory in the project scope
    Given the shared data of the project scope holds the file "session.env" with the text "Kept by the reset." before the reset
    Given the extension folder of the project scope holds the leftover file "leftover.txt" before the reset
    Given a config in scope project and layer base, with this text:
      """
      {}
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
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the reset has left these entries in the extension folder of the project scope:
      | entry                    |
      | data/                    |
      | data/_shared/            |
      | data/_shared/session.env |
    Then the reset has kept the file "session.env" with the text "Kept by the reset." in the shared data of the project scope

  Scenario: Reset with --keep-data keeps the data of a plugin the config no longer declares and says the data was kept
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the reset." to its data directory in the project scope
    Given a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons   | scope   | version |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled | data kept | project | 1.0.0   |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text               |
      | notes.txt | Kept by the reset. |

  Scenario: Reset with --keep-data says the data was kept on every plugin it installs, keeps disabled, or removes
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^1.0.0   |
      | lib  | 1.2.0   |              |
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | alpha  | false   |
      | tools       | app    |         |
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 6                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id             | name  | status      | reasons                         | scope   | version |
      | fixtures         | project           | added              | alpha@fixtures | alpha | disabled    | data kept                       | project | 1.0.0   |
      | fixtures         | project           | added              | demo@fixtures  | demo  | uninstalled | data kept                       | project | 1.0.0   |
      | tools            | project           | added              | app@tools      | app   | installed   | data kept                       | project | 1.0.0   |
      | tools            | project           | added              | lib@tools      | lib   | installed   | dependency installed, data kept | project | 1.2.0   |

  Scenario: Reset with --keep-data keeps the data of a plugin it installs again and says the data was kept
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the reset." to its data directory in the project scope
    When the user runs "/claude:plugin reset --scope project --keep-data"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status    | reasons   | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | installed | data kept | project | 1.0.0   |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text               |
      | notes.txt | Kept by the reset. |

  Scenario: Reset with --keep-data says the data was kept on a plugin it could not install again
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the plugin "demo@fixtures" has written the file "notes.txt" with the text "Kept by the reset." to its data directory in the project scope
    Given the published plugin "demo" of the marketplace "fixtures" has an unreadable skill file
    When the user runs "/claude:plugin reset --scope project --keep-data"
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
      | marketplace name | marketplace scope | marketplace status | id            | name | status | reasons                      | scope   | leaks | rollback partial |
      | fixtures         | project           | added              | demo@fixtures | demo | failed | permission denied, data kept | project |       |                  |
    Then the data directory of "demo@fixtures" in the project scope holds these files:
      | file      | text               |
      | notes.txt | Kept by the reset. |

  Scenario: Reset refuses a project scope whose extension folder is a symbolic link, and keeps the files the link points at (NFR-10)
    Given the extension folder of the project scope is a symbolic link to the folder "elsewhere" beside it, which holds the file "important.txt" with the text "Not the extension's file."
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
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id                    | name       | status | reasons    | scope   | cause chain                                                                                         | cause truncated | leaks | rollback partial |
      | state.json       | project           | failed             | unreadable          | state.json@state.json | state.json | failed | unreadable | project | reset sweep contains symlink pi-claude-marketplace -> elsewhere (parent: project, target: pi-claude-marketplace). | false           |       |                  |
    Then the files of the project scope are unchanged
