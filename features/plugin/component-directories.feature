Feature: Plugin component directories

  A plugin can declare where each kind of component lives. As in Claude Code, a
  declared path replaces the conventional folder for commands, agents, and
  workflows, and adds to the skills folder. A local marketplace stands in for a published one.

  Scenario: A declared commands path replaces the commands folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "commands": "./custom-commands" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "custom-commands/hello.md" with this text:
      """
      ---
      description: Says hello.
      ---

      Say hello.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "commands/old.md" with this text:
      """
      ---
      description: An old command.
      ---

      Do the old thing.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components commands     | hello         |
      | plugin components resolved     | true          |
      | plugin components skills       | demo-skill    |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo          |
      | plugin reasons                 |               |
      | plugin status                  | available     |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |

  Scenario: A declared skills path adds to the skills folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "skills": "./extra-skills" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "extra-skills/extra/SKILL.md" with this text:
      """
      ---
      name: extra
      description: An extra skill.
      ---

      Extra.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info       |
      | marketplace details autoupdate | false             |
      | marketplace name               | fixtures          |
      | marketplace scope              | project           |
      | needs reload                   | false             |
      | plugin components resolved     | true              |
      | plugin components skills       | demo-skill, extra |
      | plugin id                      | demo@fixtures     |
      | plugin name                    | demo              |
      | plugin reasons                 |                   |
      | plugin status                  | available         |
      | plugin version                 | 1.0.0             |
      | severity                       | info              |

  Scenario: A skills path of the marketplace entry adds to the skills folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "skills": ["./extra-skills"] }]
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "extra-skills/extra/SKILL.md" with this text:
      """
      ---
      name: extra
      description: An extra skill.
      ---

      Extra.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info       |
      | marketplace details autoupdate | false             |
      | marketplace name               | fixtures          |
      | marketplace scope              | project           |
      | needs reload                   | false             |
      | plugin components resolved     | true              |
      | plugin components skills       | demo-skill, extra |
      | plugin id                      | demo@fixtures     |
      | plugin name                    | demo              |
      | plugin reasons                 |                   |
      | plugin status                  | available         |
      | plugin version                 | 1.0.0             |
      | severity                       | info              |

  Scenario: A declared agents path replaces the agents folder
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "agents": "./custom-agents/new.md" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "custom-agents/new.md" with this text:
      """
      ---
      name: new
      description: The new agent.
      ---

      Do the new thing.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/old.md" with this text:
      """
      ---
      name: old
      description: The old agent.
      ---

      Do the old thing.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the scripted model plays these steps:
      | reply                | tool            | arguments |
      |                      | subagent_agents | {}        |
      | One agent is listed. |                 |           |
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                           | lines                                                                |
      | cascade    | info     | true         |                                                                  |                                                                      |
      | diagnostic | warning  | false        | Plugin "demo" [user] installed; 1 declared component has a note. | Default agents/ folder is ignored because the manifest sets "agents" |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user reloads pi
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                             |
      | 1    | user        | List the agents.                                                                                 |
      | 2    | user        | List the agents.                                                                                 |
      | 2    | assistant   | tool call subagent_agents {}                                                                     |
      | 2    | tool result | subagent_agents returned: agent demo:new, aliases pi-claude-marketplace-demo-new: The new agent. |

  Scenario: A declared workflows path replaces the workflows folder
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "workflows": "./custom-workflows" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "custom-workflows/new.js" with this text:
      """
      export const meta = {name:"new",description:"The new workflow."};

      return "New.";
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/old.js" with this text:
      """
      export const meta = {name:"old",description:"The old workflow."};

      return "Old.";
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                           | lines                                                                      |
      | cascade    | info     | true         |                                                                  |                                                                            |
      | diagnostic | warning  | false        | Plugin "demo" [user] installed; 1 declared component has a note. | Default workflows/ folder is ignored because the manifest sets "workflows" |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    When the user reloads pi
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command   | description       |
      | /demo:new | The new workflow. |

  Scenario Outline: A declared skills value of <skills value> offers the plugin root as a skill
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "skills": <skills value> }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "SKILL.md" with this text:
      """
      ---
      name: whole
      description: The plugin root as a skill.
      ---

      Whole.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description                 |
      | /skill:demo-skill | A skill of demo 1.0.0.      |
      | /skill:demo-whole | The plugin root as a skill. |

    Examples:
      | skills value |
      | "."          |
      | "./"         |
      | ["."]        |

  Scenario: A declared list of two agent files lists both agents
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "agents": ["./custom/reviewer.md", "./custom/tester.md"] }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "custom/reviewer.md" with this text:
      """
      ---
      description: Reviews the code.
      ---

      Review the code.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "custom/tester.md" with this text:
      """
      ---
      description: Tests the code.
      ---

      Test the code.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments |
      |                        | subagent_agents | {}        |
      | Two agents are listed. |                 |           |
    When the user prompts "List the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                         |
      | 1    | user        | List the agents.                                                                                                                                                                             |
      | 2    | user        | List the agents.                                                                                                                                                                             |
      | 2    | assistant   | tool call subagent_agents {}                                                                                                                                                                 |
      | 2    | tool result | subagent_agents returned: agent demo:reviewer, aliases pi-claude-marketplace-demo-reviewer: Reviews the code.\nagent demo:tester, aliases pi-claude-marketplace-demo-tester: Tests the code. |

  Scenario: A declared list of a workflow file and a workflows folder saves the workflows of both
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "workflows": ["./single/first.js", "./more"] }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "single/first.js" with this text:
      """
      export const meta = {name:"first",description:"The first workflow."};

      return "First.";
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "more/second.js" with this text:
      """
      export const meta = {name:"second",description:"The second workflow."};

      return "Second.";
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command      | description          |
      | /demo:first  | The first workflow.  |
      | /demo:second | The second workflow. |
