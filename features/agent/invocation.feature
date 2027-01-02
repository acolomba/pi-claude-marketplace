Feature: Agent invocation

  Running a bridged agent through pi-subagents starts a child whose system
  prompt is the agent's body. A scripted model stands in for a real one, and
  a local marketplace for a published one.

  Scenario Outline: A foreground agent run starts a child whose system prompt is the agent body
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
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
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "<request>"
    Then the system prompt of model call 1 has these counts of the given texts:
      | text                                                                       | count     |
      | {"name":"demo:reviewer","description":"Reviews the files it is given."}    | 1         |
      | The user requested demo:reviewer. Call subagent with agent "demo:reviewer" | <mention> |
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-reviewer.md" of the user scope, which reads:
      """
      Review the files named in the task and report every problem you find.
      """
    Then the model receives these calls:
      | call | role        | text                                                                                   |
      | 1    | user        | <request>                                                                              |
      | 2    | user        | task Review the README.                                                                |
      | 3    | user        | <request>                                                                              |
      | 3    | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | 3    | tool result | subagent returned: The README has no problems.                                         |

    Examples:
      | request                                        | mention |
      | Ask the reviewer to check the README.          | 0       |
      | @agent-demo:reviewer please check the README.  | 1       |
      | Please check the README, @agent-demo:reviewer. | 1       |

  Scenario: An agent that names a skill by the plugin.json name runs with the content of that skill
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"tools","version":"1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/rules/SKILL.md" with this text:
      """
      ---
      name: rules
      description: Explains the house rules.
      ---
      Read ${CLAUDE_SKILL_DIR}/rules.md before you review.
      The plugin lives in ${CLAUDE_PLUGIN_ROOT}.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | skills      | body                                       |
      | reviewer.md | reviewer | Reviews the files it is given. | tools:rules | Follow tools:rules, then review the files. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                            |
      |                                 | subagent | {"agent":"tools:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                      |
      | The reviewer found no problems. |          |                                                                      |
    When the user prompts "Ask the reviewer to check the README."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-tools-reviewer.md" of the user scope, which reads:
      """
      Follow /skill:tools-rules, then review the files.

      Base directory for this skill: {agent dir}/pi-claude-marketplace/resources/skills/tools-rules

      Read {agent dir}/pi-claude-marketplace/resources/skills/tools-rules/rules.md before you review.
      The plugin lives in {home}/marketplaces/fixtures/plugins/demo.
      """
    Then the model receives these calls:
      | call | role        | text                                                                                    |
      | 1    | user        | Ask the reviewer to check the README.                                                   |
      | 2    | user        | task Review the README.                                                                 |
      | 3    | user        | Ask the reviewer to check the README.                                                   |
      | 3    | assistant   | tool call subagent {"agent":"tools:reviewer","task":"Review the README.","async":false} |
      | 3    | tool result | subagent returned: The README has no problems.                                          |

  Scenario: An agent that preloads a plugin skill runs with the skill's content in its system prompt
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/helper/SKILL.md" with this text:
      """
      ---
      name: helper
      description: Explains the house rules.
      ---
      Read ${CLAUDE_SKILL_DIR}/rules.md before you review.
      The plugin lives in ${CLAUDE_PLUGIN_ROOT}.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | skills | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | helper | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-reviewer.md" of the user scope, which reads:
      """
      Review the files named in the task and report every problem you find.

      Base directory for this skill: {agent dir}/pi-claude-marketplace/resources/skills/demo-helper

      Read {agent dir}/pi-claude-marketplace/resources/skills/demo-helper/rules.md before you review.
      The plugin lives in {home}/marketplaces/fixtures/plugins/demo.
      """
    Then the model receives these calls:
      | call | role        | text                                                                                   |
      | 1    | user        | Ask the reviewer to check the README.                                                  |
      | 2    | user        | task Review the README.                                                                |
      | 3    | user        | Ask the reviewer to check the README.                                                  |
      | 3    | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | 3    | tool result | subagent returned: The README has no problems.                                         |

  Scenario: An agent does not preload a skill that has no description
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/bare/SKILL.md" with this text:
      """
      ---
      name: bare
      ---
      Follow the bare rules.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | skills | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | bare   | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments                 |
      |                     | subagent_agents | {"agent":"demo:reviewer"} |
      | The agent is shown. |                 |                           |
    When the user prompts "Show the reviewer."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                         |
      | 1    | user        | Show the reviewer.                                                                                                                                                                                                                                                                                                                                                           |
      | 2    | user        | Show the reviewer.                                                                                                                                                                                                                                                                                                                                                           |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:reviewer"}                                                                                                                                                                                                                                                                                                                          |
      | 2    | tool result | subagent_agents returned: agent demo:reviewer\npath {agent dir}/agents/pi-claude-marketplace-demo-reviewer.md\ndescription Reviews the files it is given.\naliases pi-claude-marketplace-demo-reviewer\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nReview the files named in the task and report every problem you find. |

  Scenario: An agent does not preload a skill the model cannot invoke
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/hidden/SKILL.md" with this text:
      """
      ---
      name: hidden
      description: Explains the hidden rules.
      disable-model-invocation: true
      ---
      Follow the hidden rules.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | skills | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | hidden | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-demo-reviewer.md" of the user scope, which reads:
      """
      Review the files named in the task and report every problem you find.
      """
    Then the model receives these calls:
      | call | role        | text                                                                                   |
      | 1    | user        | Ask the reviewer to check the README.                                                  |
      | 2    | user        | task Review the README.                                                                |
      | 3    | user        | Ask the reviewer to check the README.                                                  |
      | 3    | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | 3    | tool result | subagent returned: The README has no problems.                                         |

  Scenario: Updating a plugin preloads the new version of its skill
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | skills     | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | demo-skill | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the user has run "/claude:plugin update demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments                 |
      |                     | subagent_agents | {"agent":"demo:reviewer"} |
      | The agent is shown. |                 |                           |
    When the user prompts "Show the reviewer."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | Show the reviewer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | user        | Show the reviewer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:reviewer"}                                                                                                                                                                                                                                                                                                                                                                                                                                            |
      | 2    | tool result | subagent_agents returned: agent demo:reviewer\npath {agent dir}/agents/pi-claude-marketplace-demo-reviewer.md\ndescription Reviews the files it is given.\naliases pi-claude-marketplace-demo-reviewer\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nReview the files named in the task and report every problem you find.\n\nBase directory for this skill: {agent dir}/pi-claude-marketplace/resources/skills/demo-skill\n\nVersion 1.1.0. |

  Scenario: Apply reports an agent's preloaded skill that the model cannot invoke
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/hidden/SKILL.md" with this text:
      """
      ---
      name: hidden
      description: Explains the hidden rules.
      disable-model-invocation: true
      ---
      Follow the hidden rules.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | skills | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | hidden | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count | header                                              | lines                                                                                                                             |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |                                                     |                                                                                                                                   |
      | diagnostic                | warning  | false        |             |                |                |                     | Plugin "demo" [project] updated; 1 staging warning. | [reviewer] skill reference "hidden" names a skill with disable-model-invocation: true -- not preloaded (Claude Code skips it too) |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | requires pi-subagents | project | 1.0.0 | 1.1.0 |

  Scenario: A foreground run offers the child the tools its agent lists
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | tools      | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | Read, Bash | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the agent's model call 2 is offered these of the tools an agent can name:
      | tool |
      | read |
      | bash |

  Scenario: A run of an agent without a tools list offers the child the tools the session has
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the agent's model call 2 is offered the tools an agent can name that the model call 1 is offered

  Scenario: A same-name agent runs the body of the plugin that names it
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | tools | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task and report every problem you find. |
    Given the published plugin "tools" of the marketplace "fixtures" has these agents:
      | file        | name     | description              | body                                                                   |
      | reviewer.md | reviewer | Reviews the tools build. | Check the build of the tools plugin and report every failure you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install tools@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                            |
      |                                 | subagent | {"agent":"tools:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                      |
      | The reviewer found no problems. |          |                                                                      |
    When the user prompts "Ask the reviewer to check the README."
    Then the agent's model call 2 runs on the body of the agent file "pi-claude-marketplace-tools-reviewer.md" of the user scope, which reads:
      """
      Check the build of the tools plugin and report every failure you find.
      """
    Then the model receives these calls:
      | call | role        | text                                                                                    |
      | 1    | user        | Ask the reviewer to check the README.                                                   |
      | 2    | user        | task Review the README.                                                                 |
      | 3    | user        | Ask the reviewer to check the README.                                                   |
      | 3    | assistant   | tool call subagent {"agent":"tools:reviewer","task":"Review the README.","async":false} |
      | 3    | tool result | subagent returned: The README has no problems.                                          |

  Scenario: A child of an agent that grants Agent starts a second agent and gets its reply
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description              | model | tools                    | body                              |
      | lead.md   | lead   | Delegates the review.    |       | Read, Agent(demo:helper) | Ask the helper to do the task.    |
      | helper.md | helper | Reviews the files given. | haiku | Read                     | Review the files named in a task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                         | tool     | arguments                                                         |
      |                               | subagent | {"agent":"demo:lead","task":"Review the README.","async":false}   |
      |                               | subagent | {"agent":"demo:helper","task":"Review the README.","async":false} |
      | The README has no problems.   |          |                                                                   |
      | The helper found no problems. |          |                                                                   |
      | The lead found no problems.   |          |                                                                   |
    When the user prompts "Ask the lead to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/faux-1           |
      | 3    | faux/claude-haiku-5-5 |
      | 4    | faux/faux-1           |
      | 5    | faux/faux-1           |
    Then the model receives these calls:
      | call | role        | text                                                                                 |
      | 1    | user        | Ask the lead to check the README.                                                    |
      | 2    | user        | task Review the README.                                                              |
      | 3    | user        | task Review the README.                                                              |
      | 4    | user        | task Review the README.                                                              |
      | 4    | assistant   | tool call subagent {"agent":"demo:helper","task":"Review the README.","async":false} |
      | 4    | tool result | subagent returned: The README has no problems.                                       |
      | 5    | user        | Ask the lead to check the README.                                                    |
      | 5    | assistant   | tool call subagent {"agent":"demo:lead","task":"Review the README.","async":false}   |
      | 5    | tool result | subagent returned: The helper found no problems.                                     |

  Scenario: A child of an agent without a tools list starts a second agent and gets its reply
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description              | model | tools | body                              |
      | lead.md   | lead   | Delegates the review.    |       |       | Ask the helper to do the task.    |
      | helper.md | helper | Reviews the files given. | haiku | Read  | Review the files named in a task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                         | tool     | arguments                                                         |
      |                               | subagent | {"agent":"demo:lead","task":"Review the README.","async":false}   |
      |                               | subagent | {"agent":"demo:helper","task":"Review the README.","async":false} |
      | The README has no problems.   |          |                                                                   |
      | The helper found no problems. |          |                                                                   |
      | The lead found no problems.   |          |                                                                   |
    When the user prompts "Ask the lead to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/faux-1           |
      | 3    | faux/claude-haiku-5-5 |
      | 4    | faux/faux-1           |
      | 5    | faux/faux-1           |
    Then the model receives these calls:
      | call | role        | text                                                                                 |
      | 1    | user        | Ask the lead to check the README.                                                    |
      | 2    | user        | task Review the README.                                                              |
      | 3    | user        | task Review the README.                                                              |
      | 4    | user        | task Review the README.                                                              |
      | 4    | assistant   | tool call subagent {"agent":"demo:helper","task":"Review the README.","async":false} |
      | 4    | tool result | subagent returned: The README has no problems.                                       |
      | 5    | user        | Ask the lead to check the README.                                                    |
      | 5    | assistant   | tool call subagent {"agent":"demo:lead","task":"Review the README.","async":false}   |
      | 5    | tool result | subagent returned: The helper found no problems.                                     |

  Scenario: A child of an agent that disallows Agent cannot start a second agent
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description              | tools | disallowedTools | body                              |
      | lead.md   | lead   | Delegates the review.    |       | Agent           | Ask the helper to do the task.    |
      | helper.md | helper | Reviews the files given. | Read  |                 | Review the files named in a task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                         | tool     | arguments                                                         |
      |                               | subagent | {"agent":"demo:lead","task":"Review the README.","async":false}   |
      |                               | subagent | {"agent":"demo:helper","task":"Review the README.","async":false} |
      | The README has no problems.   |          |                                                                   |
      | The helper found no problems. |          |                                                                   |
    When the user prompts "Ask the lead to check the README."
    Then the agent's model call 2 is offered these of the tools an agent can name:
      | tool  |
      | read  |
      | bash  |
      | edit  |
      | write |
    Then the agent's model call 3 runs on the body of the agent file "pi-claude-marketplace-demo-lead.md" of the user scope, which reads:
      """
      Ask the helper to do the task.
      """
    Then the model receives these calls:
      | call | role        | text                                                                                 |
      | 1    | user        | Ask the lead to check the README.                                                    |
      | 2    | user        | task Review the README.                                                              |
      | 3    | user        | task Review the README.                                                              |
      | 3    | assistant   | tool call subagent {"agent":"demo:helper","task":"Review the README.","async":false} |
      | 3    | tool result | subagent failed: error                                                               |
      | 4    | user        | Ask the lead to check the README.                                                    |
      | 4    | assistant   | tool call subagent {"agent":"demo:lead","task":"Review the README.","async":false}   |
      | 4    | tool result | subagent returned: The README has no problems.                                       |

  Scenario: An agent keeps its memory in the folder of its plugin.json name
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"tools","version":"1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description            | memory  | body                          |
      | keeper.md | keeper | Keeps the build notes. | project | Keep notes about the project. |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                                                        |
      |                      | subagent | {"agent":"tools:keeper","task":"Save a note.","async":false}                                     |
      |                      | write    | {"path":"{project dir}/.pi/agent-memory/tools-keeper/MEMORY.md","content":"The build uses npm."} |
      | The note is saved.   |          |                                                                                                  |
      | The keeper answered. |          |                                                                                                  |
    When the user prompts "Ask the keeper to save a note."
    Then the agent's model call 2 names the agent memory file "{project dir}/.pi/agent-memory/tools-keeper/MEMORY.md"
    Then the project directory holds the file ".pi/agent-memory/tools-keeper/MEMORY.md" with the text "The build uses npm."
    Then the model call 4 receives these messages:
      | role        | text                                                                            |
      | user        | Ask the keeper to save a note.                                                  |
      | assistant   | tool call subagent {"agent":"tools:keeper","task":"Save a note.","async":false} |
      | tool result | subagent returned: The note is saved.                                           |

  Scenario: An agent with project memory saves a note and starts its next run with it
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description            | memory  | body                          |
      | keeper.md | keeper | Keeps the build notes. | project | Keep notes about the project. |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                                                       |
      |                      | subagent | {"agent":"demo:keeper","task":"Save a note.","async":false}                                     |
      |                      | write    | {"path":"{project dir}/.pi/agent-memory/demo-keeper/MEMORY.md","content":"The build uses npm."} |
      | The note is saved.   |          |                                                                                                 |
      |                      | subagent | {"agent":"demo:keeper","task":"Say what you know.","async":false}                               |
      | The build uses npm.  |          |                                                                                                 |
      | The keeper answered. |          |                                                                                                 |
    When the user prompts "Ask the keeper twice."
    Then the agent's model call 2 names the agent memory file "{project dir}/.pi/agent-memory/demo-keeper/MEMORY.md"
    Then the agent's model call 5 holds the agent memory file "{project dir}/.pi/agent-memory/demo-keeper/MEMORY.md", which reads "The build uses npm."
    Then the model receives these calls:
      | call | role        | text                                                                                                            |
      | 1    | user        | Ask the keeper twice.                                                                                           |
      | 2    | user        | task Save a note.                                                                                               |
      | 3    | user        | task Save a note.                                                                                               |
      | 3    | assistant   | tool call write {"path":"{project dir}/.pi/agent-memory/demo-keeper/MEMORY.md","content":"The build uses npm."} |
      | 3    | tool result | write returned: Successfully wrote to {project dir}/.pi/agent-memory/demo-keeper/MEMORY.md                      |
      | 4    | user        | Ask the keeper twice.                                                                                           |
      | 4    | assistant   | tool call subagent {"agent":"demo:keeper","task":"Save a note.","async":false}                                  |
      | 4    | tool result | subagent returned: The note is saved.                                                                           |
      | 5    | user        | task Say what you know.                                                                                         |
      | 6    | user        | Ask the keeper twice.                                                                                           |
      | 6    | assistant   | tool call subagent {"agent":"demo:keeper","task":"Save a note.","async":false}                                  |
      | 6    | tool result | subagent returned: The note is saved.                                                                           |
      | 6    | assistant   | tool call subagent {"agent":"demo:keeper","task":"Say what you know.","async":false}                            |
      | 6    | tool result | subagent returned: The build uses npm.                                                                          |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the project directory holds the file ".pi/agent-memory/demo-keeper/MEMORY.md" with the text "The build uses npm."

  Scenario: An agent with user memory and its own tools list saves a note in pi's agent folder
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description            | tools | memory | body                          |
      | keeper.md | keeper | Keeps the build notes. | Grep  | user   | Keep notes about the project. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                                                 |
      |                      | subagent | {"agent":"demo:keeper","task":"Save a note.","async":false}                               |
      |                      | write    | {"path":"{agent dir}/agent-memory/demo-keeper/MEMORY.md","content":"The build uses npm."} |
      | The note is saved.   |          |                                                                                           |
      |                      | subagent | {"agent":"demo:keeper","task":"Say what you know.","async":false}                         |
      | The build uses npm.  |          |                                                                                           |
      | The keeper answered. |          |                                                                                           |
    When the user prompts "Ask the keeper twice."
    Then the agent's model call 5 holds the agent memory file "{agent dir}/agent-memory/demo-keeper/MEMORY.md", which reads "The build uses npm."
    Then the model receives these calls:
      | call | role        | text                                                                                                      |
      | 1    | user        | Ask the keeper twice.                                                                                     |
      | 2    | user        | task Save a note.                                                                                         |
      | 3    | user        | task Save a note.                                                                                         |
      | 3    | assistant   | tool call write {"path":"{agent dir}/agent-memory/demo-keeper/MEMORY.md","content":"The build uses npm."} |
      | 3    | tool result | write returned: Successfully wrote to {agent dir}/agent-memory/demo-keeper/MEMORY.md                      |
      | 4    | user        | Ask the keeper twice.                                                                                     |
      | 4    | assistant   | tool call subagent {"agent":"demo:keeper","task":"Save a note.","async":false}                            |
      | 4    | tool result | subagent returned: The note is saved.                                                                     |
      | 5    | user        | task Say what you know.                                                                                   |
      | 6    | user        | Ask the keeper twice.                                                                                     |
      | 6    | assistant   | tool call subagent {"agent":"demo:keeper","task":"Save a note.","async":false}                            |
      | 6    | tool result | subagent returned: The note is saved.                                                                     |
      | 6    | assistant   | tool call subagent {"agent":"demo:keeper","task":"Say what you know.","async":false}                      |
      | 6    | tool result | subagent returned: The build uses npm.                                                                    |

  Scenario: An agent with memory that disallows Write is offered only edit and read beside its own tools
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description            | tools | disallowedTools | memory | body                          |
      | keeper.md | keeper | Keeps the build notes. | Grep  | Write           | user   | Keep notes about the project. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                         |
      |                      | subagent | {"agent":"demo:keeper","task":"Say what you know.","async":false} |
      | Nothing yet.         |          |                                                                   |
      | The keeper answered. |          |                                                                   |
    When the user prompts "Ask the keeper."
    Then the agent's model call 2 is offered these of the tools an agent can name:
      | tool |
      | grep |
      | edit |
      | read |

  Scenario: An agent whose deny list also holds * is offered the tools that its list names
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description      | tools      | disallowedTools | body                          |
      | reader.md | reader | Reads the files. | Grep, Read | "*, Read"       | Read the files you are given. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool     | arguments                                                        |
      |                      | subagent | {"agent":"demo:reader","task":"Say what you see.","async":false} |
      | Nothing yet.         |          |                                                                  |
      | The reader answered. |          |                                                                  |
    When the user prompts "Ask the reader."
    Then the agent's model call 2 is offered these of the tools an agent can name:
      | tool |
      | grep |
      | read |

  Scenario Outline: A foreground run of an agent whose tools list names only <claude tool> offers the child only <pi tool>
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | tools         | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | <claude tool> | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the agent's model call 2 is offered these of the tools an agent can name:
      | tool      |
      | <pi tool> |

    Examples:
      | claude tool | pi tool |
      | Read        | read    |
      | Bash        | bash    |
      | Edit        | edit    |
      | Write       | write   |
      | Grep        | grep    |
      | Glob        | find    |
      | LS          | ls      |

  Scenario: A call that names a model and a folder runs the agent on that model in that folder
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                                                                      |
      |                                 | bash     | {"command":"mkdir docs"}                                                                                                       |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"model":"faux/claude-haiku-5-5","cwd":"{project dir}/docs"} |
      |                                 | bash     | {"command":"pwd"}                                                                                                              |
      | The README has no problems.     |          |                                                                                                                                |
      | The reviewer found no problems. |          |                                                                                                                                |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/faux-1           |
      | 3    | faux/claude-haiku-5-5 |
      | 4    | faux/claude-haiku-5-5 |
      | 5    | faux/faux-1           |
    Then the model call 4 receives these messages:
      | role        | text                                |
      | user        | task Review the README.             |
      | assistant   | tool call bash {"command":"pwd"}    |
      | tool result | bash returned: {project dir}/docs\n |

  Scenario: An agent that a call names by the plugin.json name runs on the model of its file
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"tools","version":"1.0.0"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                            |
      |                                 | subagent | {"agent":"tools:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                      |
      | The reviewer found no problems. |          |                                                                      |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |

  Scenario: A call that names a Claude family runs the agent on a model of that family
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                               |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"model":"haiku"} |
      | The README has no problems.     |          |                                                                                         |
      | The reviewer found no problems. |          |                                                                                         |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |

  Scenario: An agent runs on the newest model of the family that its file names, also when pi gets it after the install
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-opus-5-5   |
      | model     | claude-sonnet-5-5 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model  | body                                |
      | planner.md  | planner  | Plans the work.                | opus   | Plan the work that the task names.  |
      | reviewer.md | reviewer | Reviews the files it is given. | sonnet | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the provider of the scripted model now offers these extra models:
      | model             |
      | claude-opus-5-5   |
      | claude-sonnet-5-5 |
      | claude-opus-5-6   |
      | claude-sonnet-5-6 |
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:planner","task":"Plan the README.","async":false}    |
      | One section is enough.      |          |                                                                     |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | Both agents answered.       |          |                                                                     |
    When the user prompts "Ask both agents about the README."
    Then the model calls run on these models:
      | call | model                  |
      | 1    | faux/faux-1            |
      | 2    | faux/claude-opus-5-6   |
      | 3    | faux/faux-1            |
      | 4    | faux/claude-sonnet-5-6 |
      | 5    | faux/faux-1            |

  Scenario: An agent goes to another provider with a key only when the provider of the conversation has no model of its family
    Given pi runs with the scripted model, a provider "other" with a key, and these models and companions:
      | kind                        | name              |
      | model                       | claude-opus-5-5   |
      | model of the other provider | claude-opus-5-6   |
      | model of the other provider | claude-sonnet-5-6 |
      | companion                   | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model  | body                                |
      | planner.md  | planner  | Plans the work.                | opus   | Plan the work that the task names.  |
      | reviewer.md | reviewer | Reviews the files it is given. | sonnet | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:planner","task":"Plan the README.","async":false}    |
      | One section is enough.      |          |                                                                     |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | Both agents answered.       |          |                                                                     |
    When the user prompts "Ask both agents about the README."
    Then the model calls run on these models:
      | call | model                   |
      | 1    | faux/faux-1             |
      | 2    | faux/claude-opus-5-5    |
      | 3    | faux/faux-1             |
      | 4    | other/claude-sonnet-5-6 |
      | 5    | faux/faux-1             |

  Scenario: The user's own agent with the name of an installed agent keeps the model of its own file
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name             |
      | model     | claude-opus-5-5  |
      | model     | claude-haiku-5-5 |
      | companion | pi-subagents     |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | planner.md  | planner  | Plans the work.                | opus  | Plan the work that the task names.  |
      | reviewer.md | reviewer | Reviews the files it is given. | opus  | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the agents directory of the project scope holds the user's own agent file "mine.md" with this text:
      """
      ---
      name: demo:reviewer
      description: Reviews in my own way.
      model: faux/claude-haiku-5-5
      ---

      Review as I like it.
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      |                             | subagent | {"agent":"demo:planner","task":"Plan the README.","async":false}    |
      | One section is enough.      |          |                                                                     |
      | Both agents answered.       |          |                                                                     |
    When the user prompts "Ask the reviewer and the planner about the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |
      | 4    | faux/claude-opus-5-5  |
      | 5    | faux/faux-1           |

  Scenario: An agent runs on the provider that the user's subagent settings prefer, also when the conversation's provider has the model
    Given pi runs with the scripted model, a provider "other" with a key, and these models and companions:
      | kind                        | name            |
      | model                       | claude-opus-5-5 |
      | model                       | claude-opus-5-6 |
      | model of the other provider | claude-opus-5-5 |
      | companion                   | pi-subagents    |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | planner.md  | planner  | Plans the work.                | opus  | Plan the work that the task names.  |
      | reviewer.md | reviewer | Reviews the files it is given. |       | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi-subagents prefers the provider "other" for subagents
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                                     |
      |                             | subagent | {"agent":"demo:planner","task":"Plan the README.","async":false}                              |
      | One section is enough.      |          |                                                                                               |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","model":"claude-opus-5-5","async":false} |
      | The README has no problems. |          |                                                                                               |
      | Both agents answered.       |          |                                                                                               |
    When the user prompts "Ask the planner about the README, and the reviewer on Opus 5.5."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | other/claude-opus-5-5 |
      | 3    | faux/faux-1           |
      | 4    | other/claude-opus-5-5 |
      | 5    | faux/faux-1           |

  Scenario: An agent that names a version runs on the nearest newer one of the conversation's provider before another provider gets its prompt
    Given pi runs with the scripted model, a provider "other" with a key, and these models and companions:
      | kind                        | name              |
      | model                       | claude-opus-5-6   |
      | model                       | claude-opus-5-5   |
      | model of the other provider | claude-opus-4-8   |
      | model of the other provider | claude-sonnet-4-6 |
      | companion                   | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model                 | body                                |
      | planner.md  | planner  | Plans the work.                | claude-opus-4-8       | Plan the work that the task names.  |
      | reviewer.md | reviewer | Reviews the files it is given. | claude-sonnet-4-6     | Review the files named in the task. |
      | tester.md   | tester   | Tests the files it is given.   | other/claude-opus-4-8 | Test the files named in the task.   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:planner","task":"Plan the README.","async":false}    |
      | One section is enough.      |          |                                                                     |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      |                             | subagent | {"agent":"demo:tester","task":"Test the README.","async":false}     |
      | The README passes.          |          |                                                                     |
      | The agents answered.        |          |                                                                     |
    When the user prompts "Ask the agents about the README."
    Then the model calls run on these models:
      | call | model                   |
      | 1    | faux/faux-1             |
      | 2    | faux/claude-opus-5-5    |
      | 3    | faux/faux-1             |
      | 4    | other/claude-sonnet-4-6 |
      | 5    | faux/faux-1             |
      | 6    | other/claude-opus-4-8   |
      | 7    | faux/faux-1             |

  Scenario: An agent of the family of the conversation runs on its model, and an agent that names a version runs on that version
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name            |
      | model     | claude-opus-4-8 |
      | model     | claude-opus-5-5 |
      | companion | pi-subagents    |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model           | body                                |
      | planner.md  | planner  | Plans the work.                | opus            | Plan the work that the task names.  |
      | reviewer.md | reviewer | Reviews the files it is given. | claude-opus-5-5 | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:planner","task":"Plan the README.","async":false}    |
      | One section is enough.      |          |                                                                     |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | Both agents answered.       |          |                                                                     |
    When the user switches the model to "claude-opus-4-8" and prompts "Ask both agents about the README."
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/claude-opus-4-8 |
      | 2    | faux/claude-opus-4-8 |
      | 3    | faux/claude-opus-4-8 |
      | 4    | faux/claude-opus-5-5 |
      | 5    | faux/claude-opus-4-8 |

  Scenario: An agent that names a Claude family runs on the user's model of that family, and pi offers only the user's own models
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name                 |
      | model     | claude-opus-5-6      |
      | companion | pi-subagents         |
      | companion | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model           | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | opus            | Review the files named in the task. |
      | planner.md  | planner  | Plans the work.                | claude-opus-5-5 | Plan the work that the task names.  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the turn reports no diagnostic
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/faux-1          |
      | 2    | faux/claude-opus-5-6 |
      | 3    | faux/faux-1          |
    Then pi offers these models:
      | model                |
      | faux/faux-1          |
      | faux/claude-opus-5-6 |

  Scenario: An agent that names a Claude family runs on the conversation's model when pi has only OpenAI models, with one warning
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name         |
      | model     | gpt-6-sol    |
      | model     | gpt-6.1-sol  |
      | companion | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | opus  | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                              |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false}    |
      | The README has no problems. |          |                                                                        |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the changelog.","async":false} |
      | The changelog has none.     |          |                                                                        |
      | Neither file has a problem. |          |                                                                        |
    When the user switches the model to "gpt-6-sol" and prompts "Ask the reviewer to check the README, then the changelog."
    Then the turn reports this warning diagnostic:
      | header | The agent demo:reviewer runs on this session's model. |
      | line   | No provider with a key offers the model "opus".       |
    Then the model calls run on these models:
      | call | model          |
      | 1    | faux/gpt-6-sol |
      | 2    | faux/gpt-6-sol |
      | 3    | faux/gpt-6-sol |
      | 4    | faux/gpt-6-sol |
      | 5    | faux/gpt-6-sol |

  Scenario: An agent whose model id holds a colon runs on that model
    Given pi runs with the scripted model, the extra model "helper:free", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model            | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | faux/helper:free | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                           |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems.     |          |                                                                     |
      | The reviewer found no problems. |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model            |
      | 1    | faux/faux-1      |
      | 2    | faux/helper:free |
      | 3    | faux/faux-1      |

  Scenario Outline: An agent whose model cannot run runs on the conversation's model, with one warning for its value
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model   | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | <model> | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                        | tool     | arguments                                                              |
      |                              | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false}    |
      | The README has no problems.  |          |                                                                        |
      |                              | subagent | {"agent":"demo:reviewer","task":"Review the changelog.","async":false} |
      | The changelog has none.      |          |                                                                        |
      | Neither file has a problem.  |          |                                                                        |
    When the user prompts "Ask the reviewer to check the README, then the changelog."
    Then the turn reports this warning diagnostic:
      | header | The agent demo:reviewer runs on this session's model. |
      | line   | <reason>                                              |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
      | 3    | faux/faux-1 |
      | 4    | faux/faux-1 |
      | 5    | faux/faux-1 |

    Examples:
      | model        | reason                                            |
      | sonnet       | No provider with a key offers the model "sonnet". |
      | gpt-5        | pi has no model named "gpt-5".                    |
      | openai/gpt-5 | pi has no model named "openai/gpt-5".              |

  Scenario: An agent of an earlier release whose model is no Claude model keeps the default model of subagents
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name             |
      | model     | claude-haiku-5-5 |
      | companion | pi-subagents     |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | gpt-5 | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given an earlier release installed the agent "pi-claude-marketplace-demo-reviewer" in the user scope and did not know its model "gpt-5"
    Given pi-subagents runs subagents on the model "faux/claude-haiku-5-5" by default
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | The reviewer is done.       |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |

  Scenario: CLAUDE_CODE_SUBAGENT_MODEL selects the model of an agent only when neither its file nor the call names one
    Given pi inherits the variable "CLAUDE_CODE_SUBAGENT_MODEL" set to "haiku" and runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-haiku-5-5  |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model   | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. |         | Review the files named in the task. |
      | follower.md | follower | Follows the conversation.      | inherit | Do the work that the task names.    |
      | planner.md  | planner  | Plans the work.                | sonnet  | Plan the work that the task names.  |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                                               |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false}                                     |
      | The README has no problems. |          |                                                                                                         |
      |                             | subagent | {"agent":"demo:follower","task":"Sort the README.","async":false}                                       |
      | The README is sorted.       |          |                                                                                                         |
      |                             | subagent | {"agent":"demo:planner","task":"Plan the README.","async":false}                                        |
      | One section is enough.      |          |                                                                                                         |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the changelog.","async":false,"model":"faux/claude-sonnet-5-6"} |
      | The changelog has none.     |          |                                                                                                         |
      | All agents answered.        |          |                                                                                                         |
    When the user prompts "Ask the agents about the README, then the reviewer about the changelog."
    Then the model calls run on these models:
      | call | model                  |
      | 1    | faux/faux-1            |
      | 2    | faux/claude-haiku-5-5  |
      | 3    | faux/faux-1            |
      | 4    | faux/faux-1            |
      | 5    | faux/faux-1            |
      | 6    | faux/claude-sonnet-5-6 |
      | 7    | faux/faux-1            |
      | 8    | faux/claude-sonnet-5-6 |
      | 9    | faux/faux-1            |

  Scenario: CLAUDE_CODE_SUBAGENT_MODEL selects the model of each agent of a call with several tasks and of a chain
    Given pi-subagents runs the children of a foreground workflow in pi's own process, with workflow scripts disabled
    Given pi inherits the variable "CLAUDE_CODE_SUBAGENT_MODEL" set to "haiku" and runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-haiku-5-5  |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                |
      | planner.md  | planner  | Plans the work.                | Plan the work that the task names.  |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                          | tool     | arguments                                                                                                                                            |
      |                                | subagent | {"tasks":[{"agent":"demo:planner","task":"Plan the README."},{"agent":"demo:reviewer","task":"Review the README."}],"async":false}                   |
      | The README needs no change.    |          |                                                                                                                                                      |
      | The README needs no change.    |          |                                                                                                                                                      |
      |                                | subagent | {"options":{"chain":[{"agent":"demo:planner","task":"Plan the changelog."},{"agent":"demo:reviewer","task":"Review the changelog."}]},"async":false} |
      | One section is enough.         |          |                                                                                                                                                      |
      | The changelog has no problems. |          |                                                                                                                                                      |
      | All agents answered.           |          |                                                                                                                                                      |
    When the user prompts "Ask both agents about the README, then about the changelog."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/claude-haiku-5-5 |
      | 4    | faux/faux-1           |
      | 5    | faux/claude-haiku-5-5 |
      | 6    | faux/claude-haiku-5-5 |
      | 7    | faux/faux-1           |

  Scenario: CLAUDE_CODE_SUBAGENT_MODEL selects the model of the user's agent when a call asks for it and the project has an agent of the same name
    Given pi inherits the variable "CLAUDE_CODE_SUBAGENT_MODEL" set to "haiku" and runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-haiku-5-5  |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "personal" is published as a dir source
    Given the marketplace "personal" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "personal" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. |       | Review the files named in the task. |
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "shared" has these agents:
      | file        | name     | description                    | model  | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | sonnet | Review the files named in the task. |
    Given the marketplace "personal" is added to the user scope
    Given the marketplace "shared" is added to the project scope
    Given the user has run "/claude:plugin install demo@personal --scope user"
    Given the user has run "/claude:plugin install demo@shared --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"options":{"agentScope":"user"}} |
      | The README has no problems. |          |                                                                                                     |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the changelog.","async":false}                              |
      | The changelog has none.     |          |                                                                                                     |
      | Neither file has a problem. |          |                                                                                                     |
    When the user prompts "Ask your reviewer to check the README, then the reviewer of the project to check the changelog."
    Then the model calls run on these models:
      | call | model                  |
      | 1    | faux/faux-1            |
      | 2    | faux/claude-haiku-5-5  |
      | 3    | faux/faux-1            |
      | 4    | faux/claude-sonnet-5-6 |
      | 5    | faux/faux-1            |

  Scenario: A value of CLAUDE_CODE_SUBAGENT_MODEL that cannot run gives the conversation's model, with one warning
    Given pi inherits the variable "CLAUDE_CODE_SUBAGENT_MODEL" set to "no-such-model" and runs with the scripted model, these extra models, and these companions:
      | kind      | name              |
      | model     | claude-haiku-5-5  |
      | model     | claude-sonnet-5-6 |
      | companion | pi-subagents      |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                              |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false}    |
      | The README has no problems. |          |                                                                        |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the changelog.","async":false} |
      | The changelog has none.     |          |                                                                        |
      | Neither file has a problem. |          |                                                                        |
    When the user prompts "Ask the reviewer to check the README, then the changelog."
    Then the turn reports this warning diagnostic:
      | header | The agent demo:reviewer runs on this session's model. |
      | line   | pi has no model named "no-such-model".                |
      | line   | CLAUDE_CODE_SUBAGENT_MODEL names it.                  |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
      | 3    | faux/faux-1 |
      | 4    | faux/faux-1 |
      | 5    | faux/faux-1 |

  Scenario: An agent with a model starts in a session that denies extensions to its subagents
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and pi-subagents, and another extension denies extensions to its subagents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | The reviewer has ended.     |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |
    Then the model call 3 receives these messages:
      | role        | text                                                                                |
      | user        | Ask the reviewer to check the README.                                               |
      | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | tool result | subagent returned: The README has no problems.                                      |

  Scenario: An agent with a model runs on it while the user's settings allow subagents only some models
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi-subagents refuses to run subagents on any model but these:
      | model                 |
      | faux/faux-1           |
      | faux/claude-haiku-5-5 |
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | The reviewer has ended.     |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |
    Then the model call 3 receives these messages:
      | role        | text                                                                                |
      | user        | Ask the reviewer to check the README.                                               |
      | assistant   | tool call subagent {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | tool result | subagent returned: The README has no problems.                                      |

  Scenario: An agent runs on an older model of its family when the user's settings allow subagents no newer one
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name             |
      | model     | claude-haiku-5-5 |
      | model     | claude-haiku-4-5 |
      | companion | pi-subagents     |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi-subagents refuses to run subagents on any model but these:
      | model                 |
      | faux/faux-1           |
      | faux/claude-haiku-4-5 |
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | The reviewer has ended.     |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-4-5 |
      | 3    | faux/faux-1           |

  Scenario: An agent runs on the conversation's model when the user's settings allow subagents no model of its family, with a warning
    Given pi runs with the scripted model, these extra models, and these companions:
      | kind      | name             |
      | model     | claude-haiku-5-5 |
      | model     | claude-haiku-4-5 |
      | companion | pi-subagents     |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi-subagents refuses to run subagents on any model but these:
      | model       |
      | faux/faux-1 |
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | The reviewer has ended.     |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the turn reports this warning diagnostic:
      | header | The agent demo:reviewer runs on this session's model.         |
      | line   | The setting subagents.modelScope allows no model for "haiku". |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
      | 3    | faux/faux-1 |

  Scenario: An agent whose record is damaged starts with a warning that names the repair
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the record of the installed agent "pi-claude-marketplace-demo-reviewer" in the user scope is damaged
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | The reviewer has ended.     |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the turn reports this warning diagnostic:
      | header | The model that the plugin gave the agent demo:reviewer cannot be read.                              |
      | line   | The record of the installed agents in the user scope is damaged, so pi-subagents chooses the model. |
      | line   | To repair it, run /claude:plugin reset --scope user --keep-data, then /reload.                      |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
      | 3    | faux/faux-1 |

  Scenario: A reset gives an agent whose record was damaged its own model back
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | model | body                                |
      | reviewer.md | reviewer | Reviews the files it is given. | haiku | Review the files named in the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the record of the installed agent "pi-claude-marketplace-demo-reviewer" in the user scope is damaged
    Given the user has run "/claude:plugin reset --scope user --keep-data"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                       | tool     | arguments                                                           |
      |                             | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false} |
      | The README has no problems. |          |                                                                     |
      | The reviewer has ended.     |          |                                                                     |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/faux-1           |

  Scenario: A call of an agent that runs in Claude Code gives that program the model as the call names it
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the user's own agent "asker" runs in a stand-in for claude code that answers with the model that it gets
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                             | tool     | arguments                                                   |
      |                                   | subagent | {"agent":"asker","task":"Name your model.","model":"haiku"} |
      | The asker runs in the background. |          |                                                             |
      | The asker ended.                  |          |                                                             |
    When the user prompts "Ask Claude Code for its model.", and the model answers 3 calls
    Then the last message of model call 3 is pi-subagents' notice that the agent "asker" ended with "The model is haiku."

  Scenario: A call that names an effort runs the agent at that thinking level
    Given pi runs with a scripted model that reasons and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                                      |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"model":"faux/faux-1:high"} |
      | The README has no problems.     |          |                                                                                                |
      | The reviewer found no problems. |          |                                                                                                |
    When the user prompts "Ask the reviewer to check the README."
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | medium         |
      | 2    | high           |
      | 3    | medium         |

  Scenario: A call that asks for worktree isolation runs the agent in a git worktree of the project
    Given the project is a git repository with one commit
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description                    | body                                                                  |
      | reviewer.md | reviewer | Reviews the files it is given. | Review the files named in the task and report every problem you find. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                           | tool     | arguments                                                                                                                                    |
      |                                 | subagent | {"agent":"demo:reviewer","task":"Review the README.","async":false,"worktree":true}                                                          |
      |                                 | bash     | {"command": "if [ $(git rev-parse --git-dir) = $(git rev-parse --git-common-dir) ]; then echo main worktree; else echo linked worktree; fi"} |
      | The README has no problems.     |          |                                                                                                                                              |
      | The reviewer found no problems. |          |                                                                                                                                              |
    When the user prompts "Ask the reviewer to check the README."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                       |
      | user        | task Review the README.                                                                                                                                    |
      | assistant   | tool call bash {"command":"if [ $(git rev-parse --git-dir) = $(git rev-parse --git-common-dir) ]; then echo main worktree; else echo linked worktree; fi"} |
      | tool result | bash returned: linked worktree\n                                                                                                                           |

  Scenario Outline: An agent gets git status and skips both instruction files only with omitClaudeMd set to true
    Given the project is a git repository with one commit
    Given the user and project instructions read "Keep examples short." and "Build the orange target." and git has an untracked file named "untracked-orange.txt"
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/reviewer.md" with this text:
      """
      ---
      name: reviewer
      description: Reviews the notes.
      omitClaudeMd: <omit>
      ---
      Review the notes.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool     | arguments                                                          |
      |                     | subagent | {"agent":"demo:reviewer","task":"Review the notes.","async":false} |
      | The notes are fine. |          |                                                                    |
      | No changes needed.  |          |                                                                    |
    When the user prompts "Ask the reviewer to check the notes."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
      | 3    | faux/faux-1 |
    Then the system prompt of model call 2 has these counts of the given texts:
      | text                     | count   |
      | Keep examples short.     | <files> |
      | Build the orange target. | <files> |
      | Current branch: main     | 1       |
      | ?? untracked-orange.txt  | 1       |
      | Recent commits:          | 1       |

    Examples:
      | omit  | files |
      |       | 1     |
      | false | 1     |
      | true  | 0     |

  Scenario: The model resumes a plugin agent by the label it gave the run
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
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
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments                                                                          |
      |                        | subagent        | {"agent":"demo:reviewer","task":"Read the README.","label":"review","async":false} |
      | I read it.             |                 |                                                                                    |
      |                        | subagent_resume | {"id":"review","message":"Check the examples too."}                                |
      | I asked for a recheck. |                 |                                                                                    |
      | The review ended.      |                 |                                                                                    |
    When the user prompts "Read the README and follow up about its examples.", and the model answers 5 calls
    Then the last message of model call 5 is pi-subagents' notice that the agent "demo:reviewer" ended
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
      | 3    | faux/faux-1 |
      | 4    | faux/faux-1 |
      | 5    | faux/faux-1 |
