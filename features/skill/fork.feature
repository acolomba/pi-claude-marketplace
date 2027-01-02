Feature: Skill fork

  A skill whose frontmatter says context fork runs its body in a pi-subagents child, when the user
  types it or the model reads its file, and the child's result reaches the conversation. A scripted
  model stands in for a real one, and a local marketplace for a published one.

  Scenario Outline: A typed skill that forks with background false runs its body in a pi-subagents child and puts the result in the conversation
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: <setting>
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 |
      | The notes are short.  |
      | They need no summary. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                       |
      | 2    | user | /skill:demo-fork\n\nThe notes are short.   |
      | 2    | user | And then?                                  |

    Examples:
      | setting |
      | false   |
      | No      |
      | off     |
      | 0       |

  Scenario: A typed skill that forks runs in the session with a notice when pi-subagents is not loaded
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-fork" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork.\n\nSummarize the notes.\n</skill> |
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-fork ran in this session, not in a child. |
      | line   | pi-subagents did not answer.                                    |

  Scenario: A typed skill that forks waits in pi's json mode and puts its result in a message event
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user types "/skill:demo-fork" in pi's json mode with pi-subagents
    Then the json output holds one fork result message with this content:
      """
      /skill:demo-fork

      The notes are short.
      """
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |

  Scenario: A typed skill that forks shows Command completed when its child gives no text
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 |
      | \n                    |
      | They need no summary. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                  |
      | 2    | user | /skill:demo-fork\n\nCommand completed |
      | 2    | user | And then?                             |

  Scenario: A typed skill that forks shows the first line of its child's error when the child fails
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 | error                             |
      |                       | The provider refused the request. |
      | They need no summary. |                                   |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                                  |
      | 2    | user | /skill:demo-fork\n\nThe provider refused the request. |
      | 2    | user | And then?                                             |

  Scenario: A typed skill that forks inside a pi-subagents child runs in the child's own session with a notice
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given pi runs with the scripted model as a pi-subagents background child
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-fork" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork.\n\nSummarize the notes.\n</skill> |
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-fork ran in this session, not in a child.                |
      | line   | This session is a pi-subagents child, and a child starts no child of its own. |

  Scenario: A typed skill that forks to Explore runs in a child that has only the read-only tools
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Finds the notes.
      context: fork
      agent: Explore
      background: false
      ---

      Find the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | Found two notes.     |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                     |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nFind the notes. |
    Then the agent's model call 1 is offered these of the tools an agent can name:
      | tool  |
      | read  |
      | grep  |
      | find  |
      | ls    |
      | bash  |

  Scenario: A typed skill that forks to a plugin agent runs in a child with that agent's tools
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description        | tools | body              |
      | reviewer.md | reviewer | Reviews the notes. | Read  | Review the notes. |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Reviews the notes.
      context: fork
      agent: demo:reviewer
      background: false
      ---

      Check the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are fine.  |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                      |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nCheck the notes. |
    Then the agent's model call 1 is offered these of the tools an agent can name:
      | tool  |
      | read  |

  Scenario: A typed skill that forks to a plugin agent with a model runs its child on that model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description        | model | body              |
      | reviewer.md | reviewer | Reviews the notes. | haiku | Review the notes. |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Reviews the notes.
      context: fork
      agent: demo:reviewer
      background: false
      ---

      Check the notes.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               |
      | The notes are fine. |
    When the user prompts "/skill:demo-fork"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |

  Scenario: A typed skill that forks to an agent whose model pi does not know warns and runs its child on the conversation's model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description        | model | body              |
      | reviewer.md | reviewer | Reviews the notes. | gpt-5 | Review the notes. |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Reviews the notes.
      context: fork
      agent: demo:reviewer
      background: false
      ---

      Check the notes.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given pi-subagents runs subagents on the model "faux/claude-haiku-5-5" by default
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               |
      | The notes are fine. |
    When the user prompts "/skill:demo-fork"
    Then the turn reports this warning diagnostic:
      | header | The agent demo:reviewer runs on this session's model. |
      | line   | pi has no model named "gpt-5".                        |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |

  Scenario Outline: A typed skill that forks runs its child on the model of CLAUDE_CODE_SUBAGENT_MODEL only when neither the skill nor its agent names one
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
      | file        | name     | description        | model  | body              |
      | reviewer.md | reviewer | Reviews the notes. |        | Review the notes. |
      | editor.md   | editor   | Edits the notes.   | sonnet | Edit the notes.   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Checks the notes.
      context: fork
      <fields>
      ---

      Check the notes.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               |
      | The notes are fine. |
    When the user prompts "/skill:demo-fork"
    Then the model calls run on these models:
      | call | model   |
      | 1    | <model> |

    Examples:
      | fields                                  | model                  |
      | background: false                       | faux/claude-haiku-5-5  |
      | background: false\nagent: demo:reviewer | faux/claude-haiku-5-5  |
      | background: false\nagent: demo:editor   | faux/claude-sonnet-5-6 |
      | background: false\nmodel: inherit       | faux/faux-1            |
      | background: false\nagent: Explore       | faux/faux-1            |

  Scenario: A typed skill that forks to an agent that does not exist runs in a general-purpose child
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      agent: nosuch
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
    Then the agent's model call 1 is offered these of the tools an agent can name:
      | tool  |
      | read  |
      | grep  |
      | find  |
      | ls    |
      | bash  |
      | edit  |
      | write |

  Scenario: A typed skill that forks with an effort runs its child at that thinking level
    Given pi runs with a scripted model that reasons and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      effort: high
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
    Then pi's thinking level is "medium"
    Then the session holds no entry of the type "claude-run-settings"

  Scenario: A typed skill that forks runs the subagent start and stop hooks with Claude Code's agent name
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Finds the files.
      context: fork
      agent: Explore
      background: false
      ---

      Find the files.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event         | matcher |
      | start   | SubagentStart |         |
      | stop    | SubagentStop  |         |
      | failure | StopFailure   |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply            |
      | Found two files. |
    When the user prompts "/skill:demo-fork"
    Then the hooks record these runs:
      | event         | session | agent type | agent id | stop hook active | last assistant message | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SubagentStart | first   | Explore    | second   |                  |                        | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStop  | first   | Explore    | second   | false            | Found two files.       | {project dir} |                 | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A typed skill whose fork fails runs the stop failure hooks and not the subagent stop hooks
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Finds the files.
      context: fork
      agent: Explore
      background: false
      ---

      Find the files.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event         | matcher |
      | start   | SubagentStart |         |
      | stop    | SubagentStop  |         |
      | failure | StopFailure   |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | error                             |
      |       | The provider refused the request. |
    When the user prompts "/skill:demo-fork"
    Then the hooks record these runs:
      | event         | session | agent type | agent id | error   | last assistant message            | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SubagentStart | first   | Explore    | second   |         |                                   | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | StopFailure   | first   | Explore    | second   | unknown | The provider refused the request. | {project dir} |                 | failure   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A typed skill that forks refuses in its child a tool that its disallowed-tools names
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Writes the notes.
      context: fork
      background: false
      disallowed-tools: Write
      ---

      Write the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool  | arguments                              |
      |        | write | {"path":"out.txt","content":"changed"} |
      | Done.  |       |                                        |
      | Noted. |       |                                        |
    When the user prompts "/skill:demo-fork"
    Then the model call 1 receives these messages:
      | role | text                                                                                                                     |
      | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nWrite the notes. |
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                       |
      | user        | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nWrite the notes. |
      | assistant   | tool call write {"path":"out.txt","content":"changed"}                                                                     |
      | tool result | write failed: Permission to use Write has been denied.                                                                     |
    Then the project has no file "out.txt"
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                      |
      | 3    | user | /skill:demo-fork\n\nDone. |
      | 3    | user | And then?                 |

  Scenario: The model's read of a skill that forks with background false gets the child's result in place of the file
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                | tool | arguments                                                                              |
      |                      | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md"} |
      | The notes are short. |      |                                                                                        |
      | Noted.               |      |                                                                                        |
    When the user prompts "Summarize the notes for me."
    Then the model receives these calls:
      | call | role        | text                                                                                                                           |
      | 1    | user        | Summarize the notes for me.                                                                                                    |
      | 2    | user        | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
      | 3    | user        | Summarize the notes for me.                                                                                                    |
      | 3    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md"}                          |
      | 3    | tool result | read returned: Skill "demo:fork" completed (forked execution).\n\nResult:\nThe notes are short.                                |

  Scenario: A fork's background child refuses a tool that its extension bindings limit
    Given pi runs with the scripted model as a pi-subagents background child with these extension bindings:
      """
      {"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":["Write"]}}
      """
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                |
      |       | write | {"path":"notes.txt","content":"changed"} |
      | Done. |       |                                          |
    When the user prompts "write the notes"
    Then the model receives these calls:
      | call | role        | text                                                                                                                  |
      | 1    | user        | write the notes                                                                                                       |
      | 2    | user        | write the notes                                                                                                       |
      | 2    | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                              |
      | 2    | tool result | write failed: Error: No such tool available: write. write is disabled for this session, in subagents as well as here. |

  Scenario: A fork's background child whose extension bindings cannot be read refuses every tool call
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given pi runs with the scripted model as a pi-subagents background child with these extension bindings:
      """
      {"pi-claude-marketplace/1":{"rules":"Write"}}
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments            |
      |       | read | {"path":"notes.txt"} |
      | Done. |      |                      |
    When the user prompts "read the notes"
    Then the model receives these calls:
      | call | role        | text                                                                                  |
      | 1    | user        | read the notes                                                                        |
      | 2    | user        | read the notes                                                                        |
      | 2    | assistant   | tool call read {"path":"notes.txt"}                                                   |
      | 2    | tool result | read failed: The inherited tool limits cannot be read, so every tool call is refused. |

  Scenario: A fork's background child that loads only the child entry refuses every tool call
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given pi runs with the scripted model as a pi-subagents background child that loads only the child entry of this extension, with these extension bindings:
      """
      {"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":["Write"]}}
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments            |
      |       | read | {"path":"notes.txt"} |
      | Done. |      |                      |
    When the user prompts "read the notes"
    Then the model receives these calls:
      | call | role        | text                                                                                               |
      | 1    | user        | read the notes                                                                                     |
      | 2    | user        | read the notes                                                                                     |
      | 2    | assistant   | tool call read {"path":"notes.txt"}                                                                |
      | 2    | tool result | read failed: This extension did not load in the child of this fork, so every tool call is refused. |

  Scenario: The hooks of a fork's background child name its agent by its Claude agent name
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher |
      | before | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the append section of pi's system prompt holds pi-subagents' tag for the agent 'Explore-fork-1a2b3c4d' and the body ''
    Given pi runs with the scripted model as a pi-subagents background child with these extension bindings:
      """
      {"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan","rules":[]}}
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the tools"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | agent type | agent id | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | Explore    | first    | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Inside a fork's background child, the model's read of the fork's own skill gets Claude Code's refusal
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given pi runs with the scripted model as a pi-subagents background child with these extension bindings:
      """
      {"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":[]}}
      """
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                              |
      |       | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md"} |
      | Done. |      |                                                                                        |
    When the user prompts "summarize the notes"
    Then the last model call receives this failed tool result:
      """
      Skill demo:fork is already executing in this forked context {em dash} you are the subagent running it. Execute the instructions in the skill body directly instead of re-invoking the Skill tool.
      """

  Scenario: A fork's background child refuses pi-dynamic-workflows' workflow tool when its extension bindings limit Workflow
    Given pi runs with the scripted model and pi-dynamic-workflows as a pi-subagents background child with these extension bindings:
      """
      {"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":["Write","Agent","Workflow"]}}
      """
    Given the scripted model plays these steps:
      | reply | tool     | arguments            |
      |       | workflow | {"name":"demo:scan"} |
      | Done. |          |                      |
    When the user prompts "run the scan"
    Then the model receives these calls:
      | call | role        | text                                                                                                                           |
      | 1    | user        | run the scan                                                                                                                   |
      | 2    | user        | run the scan                                                                                                                   |
      | 2    | assistant   | tool call workflow {"name":"demo:scan"}                                                                                        |
      | 2    | tool result | workflow failed: Error: No such tool available: workflow. workflow is disabled for this session, in subagents as well as here. |

  @mcp
  Scenario: A typed skill that forks in the background runs in a real child under its Claude agent's name, keeps its limits, and wakes the model with pi-subagents' notice
    Given the plugin of the real children also has these hooks, each recording its runs:
      | name  | event         | matcher | form | on reentry | output |
      | begin | SubagentStart |         |      |            |        |
      | end   | SubagentStop  |         |      |            |        |
    When the user types "/skill:demo-scan" in a real main pi session whose plugin, with a stub mcp server, holds the skill "scan" that forks to a child calling bash with "touch out.txt":
      """
      ---
      name: scan
      description: Scans the project.
      context: fork
      agent: Explore
      disallowed-tools: Bash(touch *)
      ---

      Run touch out.txt, then reply Done.
      """
    Then the hooks of the real fork's child record these runs:
      | event         | tool name | agent type |
      | SubagentStart |           | Explore    |
      | PreToolUse    | Bash      | Explore    |
      | SubagentStop  |           | Explore    |
    Then the project of the real fork holds these files:
      | name |
    Then the main session receives one completion notice of pi-subagents with the child's text "Done."
    Then the typed line of the real fork posts this message:
      """
      /skill:demo-scan

      Running in the background as {async id}
      """

  Scenario: A typed skill that forks in the background by default runs in the session with a notice when pi-subagents is not loaded
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-fork" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork.\n\nSummarize the notes.\n</skill> |
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-fork ran in this session, not in a child. |
      | line   | pi-subagents did not answer.                                    |

  Scenario: A second typed start of a skill whose fork still runs in the background waits for its child
    Given pi runs with the scripted model and a stand-in for pi-subagents' launches
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    When the user prompts "/skill:demo-fork"
    Then the turn calls no model and posts one fork result message with this content:
      """
      /skill:demo-fork

      Running in the background as stand-in-run-1
      """
    When the user prompts "/skill:demo-fork"
    Then the turn calls no model and posts one fork result message with this content:
      """
      /skill:demo-fork

      Stand-in answer.
      """

  Scenario: A background fork of a skill that limits a tool also limits Agent and Workflow in its child
    Given pi runs with the scripted model and a stand-in for pi-subagents' launches
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      disallowed-tools: Write
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    When the user prompts "/skill:demo-fork"
    Then the turn calls no model and posts one fork result message with this content:
      """
      /skill:demo-fork

      Running in the background as stand-in-run-1
      """
    Then the stand-in received one background launch with these extension bindings:
      """
      {"pi-claude-marketplace/1":{"claudeAgent":"general-purpose","skill":"demo-fork","rules":["Write","Agent","Workflow"]}}
      """

  Scenario: The model's read of a skill that forks in the background gets Claude Code's launch text
    Given pi runs with the scripted model and a stand-in for pi-subagents' launches
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool | arguments                                                                              |
      |        | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md"} |
      | Noted. |      |                                                                                        |
    When the user prompts "Summarize the notes for me."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                    |
      | 1    | user        | Summarize the notes for me.                                                                                                             |
      | 2    | user        | Summarize the notes for me.                                                                                                             |
      | 2    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md"}                                   |
      | 2    | tool result | read returned: Skill "demo:fork" launched (forked execution, running in the background).\n\nRunning in the background as stand-in-run-1 |

  Scenario: Installing a plugin whose skill sets a context other than fork names the value
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "inline" with this skill file:
      """
      ---
      name: inline
      description: Summarizes the notes.
      context: inline
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                        |
      | cascade    | info     | true         |                                                                     |                                                                              |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [inline] unknown context value "inline" -- the body runs in the main session |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a plugin whose skill forks without pi-subagents names the missing companion
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | user  | 1.0.0   |

  Scenario: The list row of a plugin whose skill forks names the missing companion
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    When the user runs "/claude:plugin list --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | user  | 1.0.0   |

  Scenario Outline: Escape stops a waiting typed fork in the terminal and then works as before
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                             |
      |       | bash | {"command": "touch child-running; i=0; while [ -e child-running ] && [ $i -lt 600 ]; do sleep 0.1; i=$((i+1)); done"} |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 600 ]; do sleep 0.1; i=$((i+1)); done"}   |
    Given pi's terminal loads pi-subagents
    Given the user has started pi in the terminal with the scripted model
    When the user types "/skill:demo-fork" in pi's terminal and its running tool creates "child-running"
    Then pi's terminal comes to show "/skill:demo-fork runs in a child. Press Escape to stop it."
    When the user presses escape, which pi's terminal sends as "<sequence>"
    Then pi's terminal comes to show "[Request interrupted by user]"
    Then pi's terminal shows none of these texts:
      | text                 |
      | Press Escape to stop |
      | aborted              |
    When the user types "run the slow command" in pi's terminal and its running tool creates "tool-running"
    When the user presses escape, which pi's terminal sends as "<sequence>"
    Then pi's terminal comes to show "aborted"

    Examples:
      | sequence     |
      | ESC          |
      | ESC[27u      |
      | ESC[27;1;27~ |

  Scenario: The hooks of a waiting fork's child name its agent by its Claude agent name
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Find the files.
      context: fork
      agent: Explore
      background: false
      ---

      Find the files.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher |
      | before | PreToolUse  | Bash    |
      | after  | PostToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply           | tool | arguments               |
      |                 | bash | {"command":"echo a.md"} |
      | Found one file. |      |                         |
    When the user prompts "/skill:demo-fork"
    Then the hooks record these runs:
      | event       | session | agent type | agent id | tool name | tool use id  | duration ms    | tool input              | tool response                                                                | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse  | first   | Explore    | second   | Bash      | {tool use 1} |                | {"command":"echo a.md"} |                                                                              | {project dir} |                 | before    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUse | first   | Explore    | second   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo a.md"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"a.md\\n"}],"stdout":"a.md\\n","stderr":""} | {project dir} |                 | after     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A waiting fork refuses a call that a hook rewrote into one its disallowed-tools names
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Show the notes.
      context: fork
      disallowed-tools: Bash(rm *)
      background: false
      ---

      Show the notes.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher | form   | output                                                                                                                       |
      | rewrite | PreToolUse | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"rm notes.txt"}}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the project holds the file "notes.txt" with the text "kept" for a tool hook
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command":"echo notes"} |
      | Done. |      |                          |
    When the user prompts "/skill:demo-fork"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                      |
      | user        | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nShow the notes. |
      | assistant   | tool call bash {"command":"echo notes"}                                                                                   |
      | tool result | bash failed: Permission to use Bash with command rm notes.txt has been denied.                                            |
    Then the project file "notes.txt" has the text "kept" after a tool hook

  Scenario: A PreToolUse hook blocks a call of a waiting fork
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Write the notes.
      context: fork
      background: false
      ---

      Write the notes.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form   | output                                                                                                                      |
      | guard | PreToolUse | Write   | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"no new files"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                              |
      |       | write | {"path":"out.txt","content":"changed"} |
      | Done. |       |                                        |
    When the user prompts "/skill:demo-fork"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                       |
      | user        | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nWrite the notes. |
      | assistant   | tool call write {"path":"out.txt","content":"changed"}                                                                     |
      | tool result | write failed: PreToolUse:Write hook error: no new files                                                                    |
    Then the project has no file "out.txt"

  Scenario: A waiting fork still refuses a tool that its disallowed-tools names when a hook fails
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Write the notes.
      context: fork
      disallowed-tools: Write
      background: false
      ---

      Write the notes.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | form   | exit code | stderr |
      | guard | PreToolUse | Write   | script | 1         | boom   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                              |
      |       | write | {"path":"out.txt","content":"changed"} |
      | Done. |       |                                        |
    When the user prompts "/skill:demo-fork"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                       |
      | user        | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nWrite the notes. |
      | assistant   | tool call write {"path":"out.txt","content":"changed"}                                                                     |
      | tool result | write failed: Permission to use Write has been denied.                                                                     |
    Then the hooks show the user these messages:
      | severity | text                                                                    |
      | error    | PreToolUse:Write hook error: Failed with non-blocking status code: boom |
    Then the project has no file "out.txt"

  Scenario: A waiting fork that the user detaches goes on under its limits and runs its own end hooks
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Write the notes.
      context: fork
      disallowed-tools: Write
      background: false
      ---

      Write the notes.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event         | matcher |
      | start   | SubagentStart |         |
      | stop    | SubagentStop  |         |
      | failure | StopFailure   |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 | tool  | arguments                                                                                                             |
      |                       | read  | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md"}                                |
      |                       | bash  | {"command": "touch child-running; i=0; while [ -e child-running ] && [ $i -lt 600 ]; do sleep 0.1; i=$((i+1)); done"} |
      | The notes can wait.   |       |                                                                                                                       |
      |                       | bash  | {"command":"echo kept > notes.txt"}                                                                                   |
      |                       | write | {"path":"out.txt","content":"changed"}                                                                                |
      | The notes are done.   |       |                                                                                                                       |
      | The fork has ended.   |       |                                                                                                                       |
    When the user prompts "Write the notes.", detaches the subagent once its running tool has created "child-running", and waits until the subagent's end wakes the model
    Then the model call 6 receives these messages:
      | role        | text                                                                                                                                |
      | user        | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nWrite the notes.          |
      | assistant   | tool call bash {"command":"touch child-running; i=0; while [ -e child-running ] && [ $i -lt 600 ]; do sleep 0.1; i=$((i+1)); done"} |
      | tool result | bash returned: (no output)                                                                                                          |
      | assistant   | tool call bash {"command":"echo kept > notes.txt"}                                                                                  |
      | tool result | bash returned: (no output)                                                                                                          |
      | assistant   | tool call write {"path":"out.txt","content":"changed"}                                                                              |
      | tool result | write failed: Permission to use Write has been denied.                                                                              |
    Then the project file "notes.txt" has the text "kept\n" after a tool hook
    Then the project has no file "out.txt"
    Then the hooks record these runs:
      | event         | session | agent type      | agent id | stop hook active | last assistant message | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SubagentStart | first   | general-purpose | second   |                  |                        | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | SubagentStop  | first   | general-purpose | second   | false            | The notes are done.    | {project dir} |                 | stop      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A typed skill that forks to a plugin agent whose file cannot be read fails and starts no child
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description        | tools | body              |
      | reviewer.md | reviewer | Reviews the notes. | Read  | Review the notes. |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Reviews the notes.
      context: fork
      agent: demo:reviewer
      background: false
      ---

      Check the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the agents folder of the project scope holds the file "pi-claude-marketplace-demo-reviewer.md" damaged, with this text:
      """
      ---
      name: [
      ---

      Review the notes.
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 |
      | They need no summary. |
    When the user prompts "/skill:demo-fork"
    Then the turn calls no model and posts one fork result message with this content:
      """
      /skill:demo-fork

      The installed agent of this fork cannot be read, so the fork failed.
      """
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                                                                     |
      | 1    | user | /skill:demo-fork\n\nThe installed agent of this fork cannot be read, so the fork failed. |
      | 1    | user | And then?                                                                                |

  Scenario: A typed skill that forks fails when pi-subagents answers with a response that cannot be read
    Given pi runs with the scripted model and a stand-in for pi-subagents that answers a delegation unreadably
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 |
      | They need no summary. |
    When the user prompts "/skill:demo-fork"
    Then the turn calls no model and posts one fork result message with this content:
      """
      /skill:demo-fork

      pi-subagents sent a response that cannot be read.
      """
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                                                  |
      | 1    | user | /skill:demo-fork\n\npi-subagents sent a response that cannot be read. |
      | 1    | user | And then?                                                             |

  Scenario: A typed skill that forks gives its child a saved value letter for letter (D-PO2-02)
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      context: fork
      background: false
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-options"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                       |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options\n\nNote: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran` |
    Then the project has no file "option-ran"

  Scenario: A fork that the model's read starts gives its child a saved value letter for letter (D-PO2-02)
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports an option.
      context: fork
      background: false
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply             | tool | arguments                                                                                 |
      |                   | read | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"} |
      | The note is long. |      |                                                                                           |
      | Noted.            |      |                                                                                           |
    When the user prompts "Report the option."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                       |
      | 1    | user        | Report the option.                                                                                                                                                         |
      | 2    | user        | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options\n\nNote: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran` |
      | 3    | user        | Report the option.                                                                                                                                                         |
      | 3    | assistant   | tool call read {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-options/SKILL.md"}                                                                   |
      | 3    | tool result | read returned: Skill "demo:options" completed (forked execution).\n\nResult:\nThe note is long.                                                                            |
    Then the project has no file "option-ran"

  @mcp
  Scenario: A typed skill that forks in the background gives its child a saved value letter for letter, also with the text {previous} (D-PO2-02)
    Given the plugin of the real children has the option "note" with this saved value:
      """
      $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran` {previous}
      """
    When the user types "/skill:demo-options" in a real main pi session whose plugin, with a stub mcp server, holds the skill "options" that forks to a child calling bash with "pwd":
      """
      ---
      name: options
      description: Reports an option.
      context: fork
      ---

      Note: ${user_config.note}
      Keep {previous} and {task} as they are.
      """
    Then the task of the real fork's child holds these lines:
      """
      Note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran` {previous}
      Keep {previous} and {task} as they are.
      """
    Then the project of the real fork holds these files:
      | name |

  Scenario: A forked skill that needs an unset required option starts no subagent (D-PO3-04)
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "options" with this skill file:
      """
      ---
      name: options
      description: Reports the token.
      context: fork
      background: false
      ---

      Token: ${user_config.token}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user runs "/skill:demo-options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                      |
      | severity     | error                                                                                                                            |
      | needs reload | false                                                                                                                            |
      | message      | Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | usage        |                                                                                                                                  |
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text      |
      | 1    | user | And then? |

  Scenario: A typed skill that forks to Plan runs in a child that has only the read-only tools
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      license: &agent general-purpose
      name: &agent Plan
      description: Plans the notes.
      context: fork
      ? agent
      : *agent
      background: false
      ---

      Plan the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | Planned two notes.   |
    When the user prompts "/skill:demo-plan"
    Then the model receives these calls:
      | call | role | text                                                                                                                     |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-plan\n\nPlan the notes. |
    Then the agent's model call 1 is offered these of the tools an agent can name:
      | tool  |
      | read  |
      | grep  |
      | find  |
      | ls    |
      | bash  |

  Scenario: A typed skill that forks to general-purpose runs in a child that has every tool that an agent can name
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      agent: general-purpose
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
    Then the agent's model call 1 is offered these of the tools an agent can name:
      | tool  |
      | read  |
      | grep  |
      | find  |
      | ls    |
      | bash  |
      | edit  |
      | write |

  Scenario: A typed skill with an agent and no context runs in the conversation and starts no child
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "stay" with this skill file:
      """
      ---
      name: stay
      description: Finds the notes.
      agent: Explore
      ---

      Find the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply            |
      | Found two notes. |
    When the user prompts "/skill:demo-stay"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                        |
      | 1    | user | <skill name="demo-stay" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-stay/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-stay.\n\nFind the notes.\n</skill> |

  Scenario Outline: A fork gets its agent's instructions, git status and saved notes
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
      memory: <memory>
      ---
      Review the notes.
      """
    Given the agent "demo-reviewer" has the user note "I prefer pine." and the project note "We grow cedar."
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Reviews the notes.
      context: fork
      agent: <agent>
      background: false
      ---

      Check the notes.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               |
      | The notes are fine. |
    When the user prompts "/skill:demo-fork"
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
    Then the system prompt of model call 1 has these counts of the given texts:
      | text                     | count   |
      | Keep examples short.     | <files> |
      | Build the orange target. | <files> |
      | Current branch: main     | <git>   |
      | ?? untracked-orange.txt  | <git>   |
      | Recent commits:          | <git>   |
      | I prefer pine.           | <user>  |
      | We grow cedar.           | <repo>  |

    Examples:
      | agent           | omit  | memory  | files | git | user | repo |
      | demo:reviewer   | false | project | 1     | 1   | 0    | 1    |
      | demo:reviewer   | true  | user    | 0     | 1   | 1    | 0    |
      | general-purpose | false | project | 1     | 1   | 0    | 0    |
      | Explore         | false | project | 0     | 0   | 0    | 0    |
      | Plan            | false | project | 0     | 0   | 0    | 0    |

  Scenario: A typed skill waits for its fork when CLAUDE_CODE_DISABLE_BACKGROUND_TASKS is set to 1
    Given pi inherits the variable "CLAUDE_CODE_DISABLE_BACKGROUND_TASKS" set to "1" and runs with the scripted model, these extra models, and these companions:
      | kind      | name         |
      | companion | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: true
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 |
      | The notes are short.  |
      | They need no summary. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                       |
      | 2    | user | /skill:demo-fork\n\nThe notes are short.   |
      | 2    | user | And then?                                  |
