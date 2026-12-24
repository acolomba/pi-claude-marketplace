Feature: Agent lifecycle

  Each plugin verb changes what pi-subagents lists for a bridged agent, seen after a
  reload. A scripted model asks pi-subagents for its
  list, and a local marketplace stands in for a published one.

  Background:
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "reviewer" described as "Reviews the files it is given." with this body:
      """
      Review the files named in the task and report every problem you find.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"

  Scenario: Disabling a plugin removes its agent from pi-subagents' list
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments |
      |                     | subagent_agents | {}        |
      | No agent is listed. |                 |           |
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                |
      | 1    | user        | List the agents.                    |
      | 2    | user        | List the agents.                    |
      | 2    | assistant   | tool call subagent_agents {}        |
      | 2    | tool result | subagent_agents returned: no agents |

  Scenario: Enabling a disabled plugin lists its agent again
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the user has run "/claude:plugin enable demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool            | arguments |
      |                      | subagent_agents | {}        |
      | One agent is listed. |                 |           |
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                       |
      | 1    | user        | List the agents.                                                                                                           |
      | 2    | user        | List the agents.                                                                                                           |
      | 2    | assistant   | tool call subagent_agents {}                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:reviewer, aliases pi-claude-marketplace-demo-reviewer: Reviews the files it is given. |

  Scenario: Uninstalling a plugin removes its agent from the list
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments |
      |                     | subagent_agents | {}        |
      | No agent is listed. |                 |           |
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                |
      | 1    | user        | List the agents.                    |
      | 2    | user        | List the agents.                    |
      | 2    | assistant   | tool call subagent_agents {}        |
      | 2    | tool result | subagent_agents returned: no agents |

  Scenario: Updating a plugin lists the new description of its agent
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                 | body                                                         |
      | reviewer.md | reviewer | Reviews every changed file. | Review every changed file and report every problem you find. |
    Given the user has run "/claude:plugin update demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool            | arguments |
      |                      | subagent_agents | {}        |
      | One agent is listed. |                 |           |
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                    |
      | 1    | user        | List the agents.                                                                                                        |
      | 2    | user        | List the agents.                                                                                                        |
      | 2    | assistant   | tool call subagent_agents {}                                                                                            |
      | 2    | tool result | subagent_agents returned: agent demo:reviewer, aliases pi-claude-marketplace-demo-reviewer: Reviews every changed file. |

  Scenario: An update refuses to replace an agent file that only a release before 0.10 marked (AG-5)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                 | body                                                         |
      | reviewer.md | reviewer | Reviews every changed file. | Review every changed file and report every problem you find. |
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-reviewer.md" as an earlier release wrote it, with this text:
      """
      ---
      name: pi-claude-marketplace-demo-reviewer
      description: Reviews the files it is given.
      ---

      <!-- generated by pi-claude-marketplace -->

      Review the files named in the task and report every problem you find.
      """
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons | scope | version | from  | cause chain                                                                                     | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed |         | user  | 1.1.0   | 1.0.0 | Cannot replace agent target with non-previous content at pi-claude-marketplace-demo-reviewer.md | false           |       |                  |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-reviewer.md" with this text:
      """
      ---
      name: pi-claude-marketplace-demo-reviewer
      description: Reviews the files it is given.
      ---

      <!-- generated by pi-claude-marketplace -->

      Review the files named in the task and report every problem you find.
      """

  Scenario: Disabling one plugin keeps another plugin's agent in the list
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | tools | 1.0.0   |
    Given the published plugin "tools" of the marketplace "fixtures" has the agent "auditor" described as "Audits the build." with this body:
      """
      Audit the build and report every problem you find.
      """
    Given the user has run "/claude:plugin install tools@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool            | arguments |
      |                      | subagent_agents | {}        |
      | One agent is listed. |                 |           |
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                          |
      | 1    | user        | List the agents.                                                                                              |
      | 2    | user        | List the agents.                                                                                              |
      | 2    | assistant   | tool call subagent_agents {}                                                                                  |
      | 2    | tool result | subagent_agents returned: agent tools:auditor, aliases pi-claude-marketplace-tools-auditor: Audits the build. |

  @mcp
  Scenario: An install that fails in its mcp phase leaves no agent of the plugin in the list
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | tools | 1.0.0   |
    Given the published plugin "tools" of the marketplace "fixtures" has the agent "auditor" described as "Audits the build." with this body:
      """
      Audit the build and report what fails.
      """
    Given the published plugin "tools" of the marketplace "fixtures" declares the mcp server "search"
    Given a directory blocks the mcp-adapter.json file of the user scope
    Given the user has run "/claude:plugin install tools@fixtures --scope user", which failed
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool            | arguments |
      |                      | subagent_agents | {}        |
      | One agent is listed. |                 |           |
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                       |
      | 1    | user        | List the agents.                                                                                                           |
      | 2    | user        | List the agents.                                                                                                           |
      | 2    | assistant   | tool call subagent_agents {}                                                                                               |
      | 2    | tool result | subagent_agents returned: agent demo:reviewer, aliases pi-claude-marketplace-demo-reviewer: Reviews the files it is given. |
