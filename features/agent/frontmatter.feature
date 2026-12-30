Feature: Agent frontmatter

  A bridged agent's frontmatter converts to the fields pi-subagents reads, as
  Claude Code reads it. pi-subagents' own list and get results show them; a
  scripted model and a local marketplace stand in for real ones.

  Scenario: An ordinary bridged agent leaves its launch mode to pi-subagents
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file          | name       | description               | background | body               |
      | plain.md      | plain      | Runs when it is asked.    |            | Answer the task.   |
      | background.md | background | Runs in the background.   | true       | Work in the back.  |
      | quoted.md     | quoted     | Runs behind quoted words. | "true"     | Work behind quote. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 | tool            | arguments                   |
      |                       | subagent_agents | {"agent":"demo:plain"}      |
      |                       | subagent_agents | {"agent":"demo:background"} |
      |                       | subagent_agents | {"agent":"demo:quoted"}     |
      | The agents are shown. |                 |                             |
    When the user prompts "Show the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                |
      | 1    | user        | Show the agents.                                                                                                                                                                                                                                                                                                                    |
      | 2    | user        | Show the agents.                                                                                                                                                                                                                                                                                                                    |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:plain"}                                                                                                                                                                                                                                                                                    |
      | 2    | tool result | subagent_agents returned: agent demo:plain\npath {agent dir}/agents/pi-claude-marketplace-demo-plain.md\ndescription Runs when it is asked.\naliases pi-claude-marketplace-demo-plain\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                              |
      | 3    | user        | Show the agents.                                                                                                                                                                                                                                                                                                                    |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:plain"}                                                                                                                                                                                                                                                                                    |
      | 3    | tool result | subagent_agents returned: agent demo:plain\npath {agent dir}/agents/pi-claude-marketplace-demo-plain.md\ndescription Runs when it is asked.\naliases pi-claude-marketplace-demo-plain\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                              |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:background"}                                                                                                                                                                                                                                                                               |
      | 3    | tool result | subagent_agents returned: agent demo:background\npath {agent dir}/agents/pi-claude-marketplace-demo-background.md\ndescription Runs in the background.\naliases pi-claude-marketplace-demo-background\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nasync true\nsystem prompt:\nWork in the back. |
      | 4    | user        | Show the agents.                                                                                                                                                                                                                                                                                                                    |
      | 4    | assistant   | tool call subagent_agents {"agent":"demo:plain"}                                                                                                                                                                                                                                                                                    |
      | 4    | tool result | subagent_agents returned: agent demo:plain\npath {agent dir}/agents/pi-claude-marketplace-demo-plain.md\ndescription Runs when it is asked.\naliases pi-claude-marketplace-demo-plain\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                              |
      | 4    | assistant   | tool call subagent_agents {"agent":"demo:background"}                                                                                                                                                                                                                                                                               |
      | 4    | tool result | subagent_agents returned: agent demo:background\npath {agent dir}/agents/pi-claude-marketplace-demo-background.md\ndescription Runs in the background.\naliases pi-claude-marketplace-demo-background\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nasync true\nsystem prompt:\nWork in the back. |
      | 4    | assistant   | tool call subagent_agents {"agent":"demo:quoted"}                                                                                                                                                                                                                                                                                   |
      | 4    | tool result | subagent_agents returned: agent demo:quoted\npath {agent dir}/agents/pi-claude-marketplace-demo-quoted.md\ndescription Runs behind quoted words.\naliases pi-claude-marketplace-demo-quoted\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nasync true\nsystem prompt:\nWork behind quote.          |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  Scenario: A background value that keeps its own quote marks leaves the launch mode to pi-subagents, as Claude Code reads it
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/doubled.md" with this text:
      """
      ---
      name: doubled
      description: Quotes its quote marks.
      background: '"true"'
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments                |
      |                     | subagent_agents | {"agent":"demo:doubled"} |
      | The agent is shown. |                 |                          |
    When the user prompts "Show the agent."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                          |
      | 1    | user        | Show the agent.                                                                                                                                                                                                                                                                                               |
      | 2    | user        | Show the agent.                                                                                                                                                                                                                                                                                               |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:doubled"}                                                                                                                                                                                                                                                            |
      | 2    | tool result | subagent_agents returned: agent demo:doubled\npath {agent dir}/agents/pi-claude-marketplace-demo-doubled.md\ndescription Quotes its quote marks.\naliases pi-claude-marketplace-demo-doubled\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |

  Scenario: A user-scope agent's staged body keeps the project directory variable as written (PG-CORE-05)
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps with the task." with this body:
      """
      project ${CLAUDE_PROJECT_DIR}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-helper.md" with this text:
      """
      ---
      name: demo:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-demo-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/helper.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      project ${CLAUDE_PROJECT_DIR}
      """

  Scenario: A project-scope agent's staged body names the project folder in place of the project directory variable (PG-CORE-05)
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps with the task." with this body:
      """
      project ${CLAUDE_PROJECT_DIR}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-demo-helper.md" with this text:
      """
      ---
      name: demo:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-demo-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/helper.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      project {project dir}
      """

  Scenario: An installed ordinary agent adopts the delegated preference on update
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description            | background | body             |
      | plain.md | plain | Runs when it is asked. |            | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | will update |         | user  | 1.0.0 | 1.1.0 |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | updated |         | user  | 1.0.0 | 1.1.0 |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents index of the user scope holds these rows:
      | generated name                   | target file                         |
      | pi-claude-marketplace-demo-plain | pi-claude-marketplace-demo-plain.md |
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons    | scope |
      | fixtures         | user              | demo@fixtures | demo | skipped | up-to-date | user  |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  Scenario: An installed ordinary agent adopts the delegated preference on reinstall
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description            | background | body             |
      | plain.md | plain | Runs when it is asked. |            | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    When the user reloads pi
    Then the session reports no results
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled |         | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents index of the user scope holds these rows:
      | generated name                   | target file                         |
      | pi-claude-marketplace-demo-plain | pi-claude-marketplace-demo-plain.md |
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled |         | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-plain.md" with this text:
      """
      ---
      name: demo:plain
      description: Runs when it is asked.
      aliases: pi-claude-marketplace-demo-plain
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: plain
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/plain.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  @mcp
  Scenario: A call with no launch override runs the ordinary agent in the companion's default mode
    When pi-subagents, with its async-by-default setting unset, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name  | background | tools | tool calls |
      | plain |            | Bash  | bash       |
    Then pi-subagents ran the real children like this:
      | agent      | mode       | state    | runner process | session |
      | demo:plain | background | complete | recorded       | first   |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event       | tool name | agent type | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse  | Bash      | demo:plain | first    | session file of main | main                   |
      | main    | PostToolUse | Bash      | demo:plain | first    | session file of main | main                   |

  @mcp
  Scenario: Explicit background and MCP grants keep a child in the background
    When pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents of a plugin with a stub mcp server, whose hooks record every event and whose stop hook would send a main session back:
      | name          | background | tools                       | tool calls         |
      | runner        | true       | Bash, Read                  | bash, failing read |
      | granted       |            | mcp__plugin_demo_stub__echo | stub mcp tool      |
      | granted-false | false      | mcp__plugin_demo_stub__echo | stub mcp tool      |
      | plain         |            | Bash                        | bash               |
    Then pi-subagents ran the real children like this:
      | agent              | mode       | state    | runner process | session |
      | demo:runner        | background | complete | recorded       | first   |
      | demo:granted       | background | complete | recorded       | second  |
      | demo:granted-false | background | complete | recorded       | third   |
      | demo:plain         | foreground |          | none           | fourth  |
    Then the real children's hooks record these runs in any order, and no main-session run names a child:
      | session | event              | tool name                   | agent type         | agent id | transcript path      | CLAUDE_CODE_SESSION_ID |
      | main    | PreToolUse         | Bash                        | demo:runner        | first    | session file of main | main                   |
      | main    | PostToolUse        | Bash                        | demo:runner        | first    | session file of main | main                   |
      | main    | PreToolUse         | Read                        | demo:runner        | first    | session file of main | main                   |
      | main    | PostToolUseFailure | Read                        | demo:runner        | first    | session file of main | main                   |
      | main    | PreToolUse         | mcp__plugin_demo_stub__echo | demo:granted       | second   | session file of main | main                   |
      | main    | PostToolUse        | mcp__plugin_demo_stub__echo | demo:granted       | second   | session file of main | main                   |
      | main    | PreToolUse         | mcp__plugin_demo_stub__echo | demo:granted-false | third    | session file of main | main                   |
      | main    | PostToolUse        | mcp__plugin_demo_stub__echo | demo:granted-false | third    | session file of main | main                   |
      | main    | PreToolUse         | Bash                        | demo:plain         | fourth   | session file of main | main                   |
      | main    | PostToolUse        | Bash                        | demo:plain         | fourth   | session file of main | main                   |

  Scenario: Effort levels are listed as the thinking levels pi-subagents runs
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file       | name    | description      | effort | body             |
      | maximal.md | maximal | Thinks at max.   | max    | Answer the task. |
      | mid.md     | mid     | Thinks at med.   | med    | Answer the task. |
      | loud.md    | loud    | Thinks at HIGH.  | HIGH   | Answer the task. |
      | numeric.md | numeric | Thinks at 32000. | 32000  | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments                |
      |                        | subagent_agents | {"agent":"demo:loud"}    |
      |                        | subagent_agents | {"agent":"demo:maximal"} |
      |                        | subagent_agents | {"agent":"demo:mid"}     |
      |                        | subagent_agents | {"agent":"demo:numeric"} |
      | The agents are listed. |                 |                          |
    When the user prompts "List the agents."
    Then the model call 5 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                                                           |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                                                                               |
      | assistant   | tool call subagent_agents {"agent":"demo:loud"}                                                                                                                                                                                                                                                                                                                                |
      | tool result | subagent_agents returned: agent demo:loud\npath {agent dir}/agents/pi-claude-marketplace-demo-loud.md\ndescription Thinks at HIGH.\naliases pi-claude-marketplace-demo-loud\nthinking high\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                                                                    |
      | assistant   | tool call subagent_agents {"agent":"demo:maximal"}                                                                                                                                                                                                                                                                                                                             |
      | tool result | subagent_agents returned: agent demo:maximal\npath {agent dir}/agents/pi-claude-marketplace-demo-maximal.md\ndescription Thinks at max.\naliases pi-claude-marketplace-demo-maximal\nthinking max\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                                                             |
      | assistant   | tool call subagent_agents {"agent":"demo:mid"}                                                                                                                                                                                                                                                                                                                                 |
      | tool result | subagent_agents returned: agent demo:mid\npath {agent dir}/agents/pi-claude-marketplace-demo-mid.md\ndescription Thinks at med.\naliases pi-claude-marketplace-demo-mid\nthinking medium\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                                                                      |
      | assistant   | tool call subagent_agents {"agent":"demo:numeric"}                                                                                                                                                                                                                                                                                                                             |
      | tool result | subagent_agents returned: agent demo:numeric\npath {agent dir}/agents/pi-claude-marketplace-demo-numeric.md\ndescription Thinks at 32000.\naliases pi-claude-marketplace-demo-numeric\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\n<!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-numeric -->\nAnswer the task. |

  Scenario: An agent is listed without a model, whatever model its plugin names
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file         | name      | description              | model           | body             |
      | sonnet.md    | sonnet    | Runs on sonnet.          | sonnet          | Answer the task. |
      | opus.md      | opus      | Runs on opus.            | opus            | Answer the task. |
      | opusplan.md  | opusplan  | Runs on opusplan.        | opusplan        | Answer the task. |
      | haiku.md     | haiku     | Runs on haiku.           | haiku           | Answer the task. |
      | fable.md     | fable     | Runs on fable.           | fable           | Answer the task. |
      | best.md      | best      | Runs on best.            | best            | Answer the task. |
      | sonnet-1m.md | sonnet-1m | Runs on sonnet[1m].      | sonnet[1m]      | Answer the task. |
      | full-id.md   | full-id   | Runs on claude-opus-4-7. | claude-opus-4-7 | Answer the task. |
      | inherit.md   | inherit   | Runs on inherit.         | inherit         | Answer the task. |
      | unknown.md   | unknown   | Runs on gpt-5.           | gpt-5           | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments                  |
      |                        | subagent_agents | {"agent":"demo:best"}      |
      |                        | subagent_agents | {"agent":"demo:fable"}     |
      |                        | subagent_agents | {"agent":"demo:full-id"}   |
      |                        | subagent_agents | {"agent":"demo:haiku"}     |
      |                        | subagent_agents | {"agent":"demo:inherit"}   |
      |                        | subagent_agents | {"agent":"demo:opus"}      |
      |                        | subagent_agents | {"agent":"demo:opusplan"}  |
      |                        | subagent_agents | {"agent":"demo:sonnet"}    |
      |                        | subagent_agents | {"agent":"demo:sonnet-1m"} |
      |                        | subagent_agents | {"agent":"demo:unknown"}   |
      | The agents are listed. |                 |                            |
    When the user prompts "List the agents."
    Then the model call 11 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                            |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                |
      | assistant   | tool call subagent_agents {"agent":"demo:best"}                                                                                                                                                                                                                                                                 |
      | tool result | subagent_agents returned: agent demo:best\npath {agent dir}/agents/pi-claude-marketplace-demo-best.md\ndescription Runs on best.\naliases pi-claude-marketplace-demo-best\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                      |
      | assistant   | tool call subagent_agents {"agent":"demo:fable"}                                                                                                                                                                                                                                                                |
      | tool result | subagent_agents returned: agent demo:fable\npath {agent dir}/agents/pi-claude-marketplace-demo-fable.md\ndescription Runs on fable.\naliases pi-claude-marketplace-demo-fable\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                  |
      | assistant   | tool call subagent_agents {"agent":"demo:full-id"}                                                                                                                                                                                                                                                              |
      | tool result | subagent_agents returned: agent demo:full-id\npath {agent dir}/agents/pi-claude-marketplace-demo-full-id.md\ndescription Runs on claude-opus-4-7.\naliases pi-claude-marketplace-demo-full-id\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.  |
      | assistant   | tool call subagent_agents {"agent":"demo:haiku"}                                                                                                                                                                                                                                                                |
      | tool result | subagent_agents returned: agent demo:haiku\npath {agent dir}/agents/pi-claude-marketplace-demo-haiku.md\ndescription Runs on haiku.\naliases pi-claude-marketplace-demo-haiku\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                  |
      | assistant   | tool call subagent_agents {"agent":"demo:inherit"}                                                                                                                                                                                                                                                              |
      | tool result | subagent_agents returned: agent demo:inherit\npath {agent dir}/agents/pi-claude-marketplace-demo-inherit.md\ndescription Runs on inherit.\naliases pi-claude-marketplace-demo-inherit\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.          |
      | assistant   | tool call subagent_agents {"agent":"demo:opus"}                                                                                                                                                                                                                                                                 |
      | tool result | subagent_agents returned: agent demo:opus\npath {agent dir}/agents/pi-claude-marketplace-demo-opus.md\ndescription Runs on opus.\naliases pi-claude-marketplace-demo-opus\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                      |
      | assistant   | tool call subagent_agents {"agent":"demo:opusplan"}                                                                                                                                                                                                                                                             |
      | tool result | subagent_agents returned: agent demo:opusplan\npath {agent dir}/agents/pi-claude-marketplace-demo-opusplan.md\ndescription Runs on opusplan.\naliases pi-claude-marketplace-demo-opusplan\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.      |
      | assistant   | tool call subagent_agents {"agent":"demo:sonnet"}                                                                                                                                                                                                                                                               |
      | tool result | subagent_agents returned: agent demo:sonnet\npath {agent dir}/agents/pi-claude-marketplace-demo-sonnet.md\ndescription Runs on sonnet.\naliases pi-claude-marketplace-demo-sonnet\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.              |
      | assistant   | tool call subagent_agents {"agent":"demo:sonnet-1m"}                                                                                                                                                                                                                                                            |
      | tool result | subagent_agents returned: agent demo:sonnet-1m\npath {agent dir}/agents/pi-claude-marketplace-demo-sonnet-1m.md\ndescription Runs on sonnet[1m].\naliases pi-claude-marketplace-demo-sonnet-1m\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | assistant   | tool call subagent_agents {"agent":"demo:unknown"}                                                                                                                                                                                                                                                              |
      | tool result | subagent_agents returned: agent demo:unknown\npath {agent dir}/agents/pi-claude-marketplace-demo-unknown.md\ndescription Runs on gpt-5.\naliases pi-claude-marketplace-demo-unknown\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.            |

  Scenario: Tool lists split on commas and spaces as Claude Code splits them
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file         | name      | description               | tools                 | disallowedTools | body             |
      | spaced.md    | spaced    | Uses the spaced tools.    | Read Grep             |                 | Answer the task. |
      | patterned.md | patterned | Uses the patterned tools. | Bash(git log *), Read |                 | Answer the task. |
      | starred.md   | starred   | Uses the starred tools.   | *                     |                 | Answer the task. |
      | narrowed.md  | narrowed  | Uses the narrowed tools.  | [Read, Grep, Edit]    | Edit Write      | Answer the task. |
      | excluded.md  | excluded  | Uses the excluded tools.  |                       | [Bash, Edit]    | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments                  |
      |                        | subagent_agents | {"agent":"demo:excluded"}  |
      |                        | subagent_agents | {"agent":"demo:narrowed"}  |
      |                        | subagent_agents | {"agent":"demo:patterned"} |
      |                        | subagent_agents | {"agent":"demo:spaced"}    |
      |                        | subagent_agents | {"agent":"demo:starred"}   |
      | The agents are listed. |                 |                            |
    When the user prompts "List the agents."
    Then the model call 6 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                                         |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                                             |
      | assistant   | tool call subagent_agents {"agent":"demo:excluded"}                                                                                                                                                                                                                                                                                          |
      | tool result | subagent_agents returned: agent demo:excluded\npath {agent dir}/agents/pi-claude-marketplace-demo-excluded.md\ndescription Uses the excluded tools.\naliases pi-claude-marketplace-demo-excluded\nexcluded tools bash, edit\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | assistant   | tool call subagent_agents {"agent":"demo:narrowed"}                                                                                                                                                                                                                                                                                          |
      | tool result | subagent_agents returned: agent demo:narrowed\npath {agent dir}/agents/pi-claude-marketplace-demo-narrowed.md\ndescription Uses the narrowed tools.\naliases pi-claude-marketplace-demo-narrowed\ntools read, grep\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task.         |
      | assistant   | tool call subagent_agents {"agent":"demo:patterned"}                                                                                                                                                                                                                                                                                         |
      | tool result | subagent_agents returned: agent demo:patterned\npath {agent dir}/agents/pi-claude-marketplace-demo-patterned.md\ndescription Uses the patterned tools.\naliases pi-claude-marketplace-demo-patterned\ntools bash, read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task.     |
      | assistant   | tool call subagent_agents {"agent":"demo:spaced"}                                                                                                                                                                                                                                                                                            |
      | tool result | subagent_agents returned: agent demo:spaced\npath {agent dir}/agents/pi-claude-marketplace-demo-spaced.md\ndescription Uses the spaced tools.\naliases pi-claude-marketplace-demo-spaced\ntools read, grep\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task.                 |
      | assistant   | tool call subagent_agents {"agent":"demo:starred"}                                                                                                                                                                                                                                                                                           |
      | tool result | subagent_agents returned: agent demo:starred\npath {agent dir}/agents/pi-claude-marketplace-demo-starred.md\ndescription Uses the starred tools.\naliases pi-claude-marketplace-demo-starred\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.                                |

  Scenario: A Skill entry with a pattern grants or disallows the skills as the Skill tool does
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file       | name    | description             | tools               | disallowedTools | body             |
      | granted.md | granted | Uses the granted skill. | Read, Skill(helper) |                 | Answer the task. |
      | denied.md  | denied  | Has no skills.          |                     | Skill(helper)   | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 | tool            | arguments                |
      |                       | subagent_agents | {"agent":"demo:granted"} |
      |                       | subagent_agents | {"agent":"demo:denied"}  |
      | The agents are shown. |                 |                          |
    When the user prompts "Show the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                      |
      | 1    | user        | Show the agents.                                                                                                                                                                                                                                                                                                          |
      | 2    | user        | Show the agents.                                                                                                                                                                                                                                                                                                          |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:granted"}                                                                                                                                                                                                                                                                        |
      | 2    | tool result | subagent_agents returned: agent demo:granted\npath {agent dir}/agents/pi-claude-marketplace-demo-granted.md\ndescription Uses the granted skill.\naliases pi-claude-marketplace-demo-granted\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | 3    | user        | Show the agents.                                                                                                                                                                                                                                                                                                          |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:granted"}                                                                                                                                                                                                                                                                        |
      | 3    | tool result | subagent_agents returned: agent demo:granted\npath {agent dir}/agents/pi-claude-marketplace-demo-granted.md\ndescription Uses the granted skill.\naliases pi-claude-marketplace-demo-granted\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:denied"}                                                                                                                                                                                                                                                                         |
      | 3    | tool result | subagent_agents returned: agent demo:denied\npath {agent dir}/agents/pi-claude-marketplace-demo-denied.md\ndescription Has no skills.\naliases pi-claude-marketplace-demo-denied\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task.                        |

  Scenario: Apply reports each plugin agent field Claude Code also ignores
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps with the task." with this body:
      """
      Help with the task.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | initialPrompt | observer | observerMessage | observeSubagents | maxTurns | isolation | body                |
      | helper.md | helper | Helps with the task. | Start here.   | true     | Watch the run.  | true             | 5        | worktree  | Help with the task. |
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count | header                                               | lines                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |                                                      |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
      | diagnostic                | warning  | false        |             |                |                |                     | Plugin "demo" [project] updated; 5 staging warnings. | [helper] agent-level `initialPrompt` is not converted -- dropped (Claude Code ignores it for plugin agents too)., [helper] agent-level `observer` is not converted -- dropped (Claude Code ignores it for plugin agents too)., [helper] agent-level `observerMessage` is not converted -- dropped (Claude Code ignores it for plugin agents too)., [helper] agent-level `observeSubagents` is not converted -- dropped (Claude Code ignores it for plugin agents too)., [helper] dropped fields: isolation |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | requires pi-subagents | project | 1.0.0 | 1.1.0 |

  Scenario: Apply reports no staging warning for an agent that disallows a tool without a tools list
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper" described as "Helps with the task." with this body:
      """
      Help with the task.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | disallowedTools | body                |
      | helper.md | helper | Helps with the task. | Bash            | Help with the task. |
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons               | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated | requires pi-subagents | project | 1.0.0 | 1.1.0 |

  Scenario: Quoted frontmatter values are listed without their quote marks
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description             | model    | body             |
      | colon.md | colon | "Reviews: code."        |          | Answer the task. |
      | named.md | "x"   | Names itself in quotes. |          | Answer the task. |
      | mixed.md | mixed | Reviews: code and tests | "sonnet" | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments              |
      |                        | subagent_agents | {"agent":"demo:colon"} |
      |                        | subagent_agents | {"agent":"demo:mixed"} |
      |                        | subagent_agents | {"agent":"demo:x"}     |
      | The agents are listed. |                 |                        |
    When the user prompts "List the agents."
    Then the model call 4 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                    |
      | user        | List the agents.                                                                                                                                                                                                                                                                                        |
      | assistant   | tool call subagent_agents {"agent":"demo:colon"}                                                                                                                                                                                                                                                        |
      | tool result | subagent_agents returned: agent demo:colon\npath {agent dir}/agents/pi-claude-marketplace-demo-colon.md\ndescription Reviews: code.\naliases pi-claude-marketplace-demo-colon\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.          |
      | assistant   | tool call subagent_agents {"agent":"demo:mixed"}                                                                                                                                                                                                                                                        |
      | tool result | subagent_agents returned: agent demo:mixed\npath {agent dir}/agents/pi-claude-marketplace-demo-mixed.md\ndescription Reviews: code and tests\naliases pi-claude-marketplace-demo-mixed\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | assistant   | tool call subagent_agents {"agent":"demo:x"}                                                                                                                                                                                                                                                            |
      | tool result | subagent_agents returned: agent demo:x\npath {agent dir}/agents/pi-claude-marketplace-demo-x.md\ndescription Names itself in quotes.\naliases pi-claude-marketplace-demo-x\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.             |

  Scenario: A comment after a frontmatter value is not part of the value
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description                | tools       | body             |
      | noted.md  | noted  | Notes its tool list.       | Read # note | Answer the task. |
      | hidden.md | hidden | Hides a tool in a comment. | Read # Bash | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments               |
      |                        | subagent_agents | {"agent":"demo:hidden"} |
      |                        | subagent_agents | {"agent":"demo:noted"}  |
      | The agents are listed. |                 |                         |
    When the user prompts "List the agents."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                       |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                           |
      | assistant   | tool call subagent_agents {"agent":"demo:hidden"}                                                                                                                                                                                                                                                                          |
      | tool result | subagent_agents returned: agent demo:hidden\npath {agent dir}/agents/pi-claude-marketplace-demo-hidden.md\ndescription Hides a tool in a comment.\naliases pi-claude-marketplace-demo-hidden\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |
      | assistant   | tool call subagent_agents {"agent":"demo:noted"}                                                                                                                                                                                                                                                                           |
      | tool result | subagent_agents returned: agent demo:noted\npath {agent dir}/agents/pi-claude-marketplace-demo-noted.md\ndescription Notes its tool list.\naliases pi-claude-marketplace-demo-noted\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task.          |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-noted.md" with this text:
      """
      ---
      name: demo:noted
      description: Notes its tool list.
      aliases: pi-claude-marketplace-demo-noted
      tools: read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: noted
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/noted.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  Scenario: A key written twice keeps its last value, as Claude Code keeps it
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/twice.md" with this text:
      """
      ---
      name: twice
      description: Lists its tools twice.
      tools: Read
      tools: Read, Grep
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments              |
      |                        | subagent_agents | {"agent":"demo:twice"} |
      | The agents are listed. |                 |                        |
    When the user prompts "List the agents."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                      |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                          |
      | assistant   | tool call subagent_agents {"agent":"demo:twice"}                                                                                                                                                                                                                                                                          |
      | tool result | subagent_agents returned: agent demo:twice\npath {agent dir}/agents/pi-claude-marketplace-demo-twice.md\ndescription Lists its tools twice.\naliases pi-claude-marketplace-demo-twice\ntools read, grep\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |

  Scenario Outline: An earlier copy of a key that lists its items at column 0 gives way to the last copy
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/twice.md" with this text:
      """
      ---
      name: twice
      description: Lists its tools twice.
      <earlier key line>
      - Bash
      <middle line>
      - Write
      tools: Read, Grep
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments              |
      |                        | subagent_agents | {"agent":"demo:twice"} |
      | The agents are listed. |                 |                        |
    When the user prompts "List the agents."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                                      |
      | user        | List the agents.                                                                                                                                                                                                                                                                                                          |
      | assistant   | tool call subagent_agents {"agent":"demo:twice"}                                                                                                                                                                                                                                                                          |
      | tool result | subagent_agents returned: agent demo:twice\npath {agent dir}/agents/pi-claude-marketplace-demo-twice.md\ndescription Lists its tools twice.\naliases pi-claude-marketplace-demo-twice\ntools read, grep\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |

    Examples:
      | earlier key line          | middle line         |
      | tools:                    | - Edit              |
      | tools: # the earlier list | - Edit              |
      | "tools":                  | - Edit              |
      | 'tools':                  | - Edit              |
      | tools :                   | - Edit              |
      | tools:                    | # a column-0 remark |

  Scenario: Installing an agent whose frontmatter cannot be parsed reports the agent
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/broken.md" with this text:
      """
      ---
      name: fixer
      description: "Fixes the code
      tools: Read
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | summary                             | header                                                           | lines                                                                                                                                                                                                                         |
      | cascade    | warning  | true         | A plugin operation needs attention. |                                                                  |                                                                                                                                                                                                                               |
      | diagnostic | warning  | false        |                                     | Plugin "demo" [user] installed; 1 declared component has a note. | agent "demo:broken": its source frontmatter could not be parsed (Missing closing "quote at line 3, column 12); the agent is loaded with no frontmatter fields, so its tools, model, and description settings are not applied. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | user  | 1.0.0   |

  Scenario: Installing an agent whose frontmatter holds no keys reports the agent
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/keyless.md" with this text:
      """
      ---
      tools Read
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | summary                             | header                                                           | lines                                                                                                                                                                                                                       |
      | cascade    | warning  | true         | A plugin operation needs attention. |                                                                  |                                                                                                                                                                                                                             |
      | diagnostic | warning  | false        |                                     | Plugin "demo" [user] installed; 1 declared component has a note. | agent "demo:keyless": its source frontmatter could not be parsed (the frontmatter is not a mapping of keys); the agent is loaded with no frontmatter fields, so its tools, model, and description settings are not applied. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | user  | 1.0.0   |

  Scenario: Installing an agent whose frontmatter still fails after the repair reports the defect the repair left
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/broken.md" with this text:
      """
      ---
      description: Fixes: the code
      tools: 'Read' Grep
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind       | severity | needs reload | summary                             | header                                                           | lines                                                                                                                                                                                                                                |
      | cascade    | warning  | true         | A plugin operation needs attention. |                                                                  |                                                                                                                                                                                                                                      |
      | diagnostic | warning  | false        |                                     | Plugin "demo" [user] installed; 1 declared component has a note. | agent "demo:broken": its source frontmatter could not be parsed (Unexpected scalar at node end at line 2, column 15); the agent is loaded with no frontmatter fields, so its tools, model, and description settings are not applied. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-subagents | user  | 1.0.0   |

  Scenario: An agent whose frontmatter cannot be parsed is listed under its file name with Claude Code's fallback description
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/broken.md" with this text:
      """
      ---
      name: fixer
      description: "Fixes the code
      tools: Read
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments               |
      |                        | subagent_agents | {"agent":"demo:broken"} |
      | The agents are listed. |                 |                         |
    When the user prompts "List the agents."
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                                      |
      | user        | List the agents.                                                                                                                                                                                                                                                                                          |
      | assistant   | tool call subagent_agents {"agent":"demo:broken"}                                                                                                                                                                                                                                                         |
      | tool result | subagent_agents returned: agent demo:broken\npath {agent dir}/agents/pi-claude-marketplace-demo-broken.md\ndescription Agent from demo plugin\naliases pi-claude-marketplace-demo-broken\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-broken.md" with this text:
      """
      ---
      name: demo:broken
      description: Agent from demo plugin
      aliases: pi-claude-marketplace-demo-broken
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: broken
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/broken.md
        droppedFields: []
        droppedTools: []
        warnings:
          - source description was missing or empty -- using fallback
      ---

      Answer the task.
      """

  Scenario: A description block keeps its lines
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "agents/block.md" with this text:
      """
      ---
      name: block
      description: |
        Reviews the change.
        Then it reports each finding.
      tools: Read
      ---

      Answer the task.
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments              |
      |                     | subagent_agents | {"agent":"demo:block"} |
      | The agent is shown. |                 |                        |
    When the user prompts "Show the agent."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user        | Show the agent.                                                                                                                                                                                                                                                                                                                                 |
      | 2    | user        | Show the agent.                                                                                                                                                                                                                                                                                                                                 |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:block"}                                                                                                                                                                                                                                                                                                |
      | 2    | tool result | subagent_agents returned: agent demo:block\npath {agent dir}/agents/pi-claude-marketplace-demo-block.md\ndescription Reviews the change.\nThen it reports each finding.\naliases pi-claude-marketplace-demo-block\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-block.md" with this text:
      """
      ---
      name: demo:block
      description: |-
        Reviews the change.
        Then it reports each finding.
      aliases: pi-claude-marketplace-demo-block
      tools: read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: block
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/block.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  Scenario: An update renames an agent that was installed under a name with quote marks
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description             | body             |
      | named.md | '"x"' | Names itself in quotes. | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-\"x\".md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:"x"
      description: Names itself in quotes.
      aliases: pi-claude-marketplace-demo-"x"
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: "x"
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/named.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name | description             | body             |
      | named.md | "x"  | Names itself in quotes. | Answer the task. |
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | will update |         | user  | 1.0.0 | 1.1.0 |
    Then the agents directory of the user scope holds these file names:
      | file                              |
      | pi-claude-marketplace-demo-"x".md |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-\"x\".md" with this text:
      """
      ---
      name: demo:"x"
      description: Names itself in quotes.
      aliases: pi-claude-marketplace-demo-"x"
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: "x"
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/named.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents index of the user scope holds these rows:
      | generated name                 | target file                       |
      | pi-claude-marketplace-demo-"x" | pi-claude-marketplace-demo-"x".md |
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | updated |         | user  | 1.0.0 | 1.1.0 |
    Then the agents directory of the user scope holds these file names:
      | file                            |
      | pi-claude-marketplace-demo-x.md |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-x.md" with this text:
      """
      ---
      name: demo:x
      description: Names itself in quotes.
      aliases: pi-claude-marketplace-demo-x
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: x
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/named.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents index of the user scope holds these rows:
      | generated name               | target file                     |
      | pi-claude-marketplace-demo-x | pi-claude-marketplace-demo-x.md |
    Then the installation record of the user scope holds these agents of "demo@fixtures":
      | agent                        |
      | pi-claude-marketplace-demo-x |

  Scenario: A reinstall renames an agent that was installed under a name with quote marks
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description             | body             |
      | named.md | '"x"' | Names itself in quotes. | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-\"x\".md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:"x"
      description: Names itself in quotes.
      aliases: pi-claude-marketplace-demo-"x"
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: "x"
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/named.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name | description             | body             |
      | named.md | "x"  | Names itself in quotes. | Answer the task. |
    When the user reloads pi
    Then the session reports no results
    Then the agents directory of the user scope holds these file names:
      | file                              |
      | pi-claude-marketplace-demo-"x".md |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-\"x\".md" with this text:
      """
      ---
      name: demo:"x"
      description: Names itself in quotes.
      aliases: pi-claude-marketplace-demo-"x"
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      advertise: true
      async: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: "x"
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/named.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents index of the user scope holds these rows:
      | generated name                 | target file                       |
      | pi-claude-marketplace-demo-"x" | pi-claude-marketplace-demo-"x".md |
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled |         | user  | 1.0.0   |
    Then the agents directory of the user scope holds these file names:
      | file                            |
      | pi-claude-marketplace-demo-x.md |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-x.md" with this text:
      """
      ---
      name: demo:x
      description: Names itself in quotes.
      aliases: pi-claude-marketplace-demo-x
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: x
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/named.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents index of the user scope holds these rows:
      | generated name               | target file                     |
      | pi-claude-marketplace-demo-x | pi-claude-marketplace-demo-x.md |
    Then the installation record of the user scope holds these agents of "demo@fixtures":
      | agent                        |
      | pi-claude-marketplace-demo-x |

  Scenario Outline: An agent that grants <grant> gets pi-subagents' subagent tool
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file    | name | description          | tools         | body             |
      | lead.md | lead | Delegates the tasks. | Read, <grant> | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments             |
      |                     | subagent_agents | {"agent":"demo:lead"} |
      | The agent is shown. |                 |                       |
    When the user prompts "Show the agent."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                     |
      | 1    | user        | Show the agent.                                                                                                                                                                                                                                                                                                          |
      | 2    | user        | Show the agent.                                                                                                                                                                                                                                                                                                          |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:lead"}                                                                                                                                                                                                                                                                          |
      | 2    | tool result | subagent_agents returned: agent demo:lead\npath {agent dir}/agents/pi-claude-marketplace-demo-lead.md\ndescription Delegates the tasks.\naliases pi-claude-marketplace-demo-lead\ntools read, subagent\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |

    Examples:
      | grant              |
      | Agent              |
      | Agent(demo:helper) |
      | Task               |
      | Task(a, b)         |

  Scenario: A disallowed Agent or Task entry removes the subagent tool from a tools list
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description   | tools       | disallowedTools | body             |
      | agent.md | agent | Denies Task.  | Read, Agent | Task            | Answer the task. |
      | task.md  | task  | Denies Agent. | Read, Task  | Agent           | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 | tool            | arguments              |
      |                       | subagent_agents | {"agent":"demo:agent"} |
      |                       | subagent_agents | {"agent":"demo:task"}  |
      | The agents are shown. |                 |                        |
    When the user prompts "Show the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                      |
      | 1    | user        | Show the agents.                                                                                                                                                                                                                                                                                          |
      | 2    | user        | Show the agents.                                                                                                                                                                                                                                                                                          |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:agent"}                                                                                                                                                                                                                                                          |
      | 2    | tool result | subagent_agents returned: agent demo:agent\npath {agent dir}/agents/pi-claude-marketplace-demo-agent.md\ndescription Denies Task.\naliases pi-claude-marketplace-demo-agent\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |
      | 3    | user        | Show the agents.                                                                                                                                                                                                                                                                                          |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:agent"}                                                                                                                                                                                                                                                          |
      | 3    | tool result | subagent_agents returned: agent demo:agent\npath {agent dir}/agents/pi-claude-marketplace-demo-agent.md\ndescription Denies Task.\naliases pi-claude-marketplace-demo-agent\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:task"}                                                                                                                                                                                                                                                           |
      | 3    | tool result | subagent_agents returned: agent demo:task\npath {agent dir}/agents/pi-claude-marketplace-demo-task.md\ndescription Denies Agent.\naliases pi-claude-marketplace-demo-task\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task.   |

  Scenario: An agent that grants Workflow gets no workflow tool, as Claude Code gives the tool to no subagent
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-dynamic-workflows |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "scan" described as "Scans the project." that returns "Scan done."
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file    | name | description          | tools                               | body             |
      | lead.md | lead | Delegates the tasks. | Read, Workflow, Workflow(demo:scan) | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments             |
      |                     | subagent_agents | {"agent":"demo:lead"} |
      | The agent is shown. |                 |                       |
    When the user prompts "Show the agent."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                           |
      | 1    | user        | Show the agent.                                                                                                                                                                                                                                                                                                |
      | 2    | user        | Show the agent.                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:lead"}                                                                                                                                                                                                                                                                |
      | 2    | tool result | subagent_agents returned: agent demo:lead\npath {agent dir}/agents/pi-claude-marketplace-demo-lead.md\ndescription Delegates the tasks.\naliases pi-claude-marketplace-demo-lead\ntools read\nsystem prompt mode replace\ninherit project context true\ninherit skills false\nsystem prompt:\nAnswer the task. |

  Scenario: An agent without a tools list that disallows Agent or Task shows the subagent tool as excluded
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description   | disallowedTools | body             |
      | agent.md | agent | Denies Agent. | Agent           | Answer the task. |
      | task.md  | task  | Denies Task.  | Task(helper)    | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 | tool            | arguments              |
      |                       | subagent_agents | {"agent":"demo:agent"} |
      |                       | subagent_agents | {"agent":"demo:task"}  |
      | The agents are shown. |                 |                        |
    When the user prompts "Show the agents."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                   |
      | 1    | user        | Show the agents.                                                                                                                                                                                                                                                                                                       |
      | 2    | user        | Show the agents.                                                                                                                                                                                                                                                                                                       |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:agent"}                                                                                                                                                                                                                                                                       |
      | 2    | tool result | subagent_agents returned: agent demo:agent\npath {agent dir}/agents/pi-claude-marketplace-demo-agent.md\ndescription Denies Agent.\naliases pi-claude-marketplace-demo-agent\nexcluded tools subagent\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | 3    | user        | Show the agents.                                                                                                                                                                                                                                                                                                       |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:agent"}                                                                                                                                                                                                                                                                       |
      | 3    | tool result | subagent_agents returned: agent demo:agent\npath {agent dir}/agents/pi-claude-marketplace-demo-agent.md\ndescription Denies Agent.\naliases pi-claude-marketplace-demo-agent\nexcluded tools subagent\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
      | 3    | assistant   | tool call subagent_agents {"agent":"demo:task"}                                                                                                                                                                                                                                                                        |
      | 3    | tool result | subagent_agents returned: agent demo:task\npath {agent dir}/agents/pi-claude-marketplace-demo-task.md\ndescription Denies Task.\naliases pi-claude-marketplace-demo-task\nexcluded tools subagent\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.     |

  Scenario: A source model of inherit runs the child on the session's model over pi-subagents' default model
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given pi-subagents runs subagents on the model "claude-haiku-5-5" by default
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file       | name    | description      | model   | body             |
      | inherit.md | inherit | Runs on inherit. | inherit | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply              | tool     | arguments                                                  |
      |                    | subagent | {"agent":"demo:inherit","task":"Answer it.","async":false} |
      | The answer.        |          |                                                            |
      | The agent replied. |          |                                                            |
    When the user prompts "Ask the agent."
    Then the model receives these calls:
      | call | role        | text                                                                          |
      | 1    | user        | Ask the agent.                                                                |
      | 2    | user        | task Answer it.                                                               |
      | 3    | user        | Ask the agent.                                                                |
      | 3    | assistant   | tool call subagent {"agent":"demo:inherit","task":"Answer it.","async":false} |
      | 3    | tool result | subagent returned: The answer.                                                |

  Scenario: The flag --map-model changes nothing about an installed agent
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file     | name  | description     | model | body             |
      | opus.md  | opus  | Runs on opus.   | opus  | Answer the task. |
      | plain.md | plain | Names no model. |       | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --map-model"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                  | tool            | arguments              |
      |                        | subagent_agents | {"agent":"demo:opus"}  |
      |                        | subagent_agents | {"agent":"demo:plain"} |
      | The agents are listed. |                 |                        |
    When the user prompts "List the agents."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                                                            |
      | user        | List the agents.                                                                                                                                                                                                                                                                                |
      | assistant   | tool call subagent_agents {"agent":"demo:opus"}                                                                                                                                                                                                                                                 |
      | tool result | subagent_agents returned: agent demo:opus\npath {agent dir}/agents/pi-claude-marketplace-demo-opus.md\ndescription Runs on opus.\naliases pi-claude-marketplace-demo-opus\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task.      |
      | assistant   | tool call subagent_agents {"agent":"demo:plain"}                                                                                                                                                                                                                                                |
      | tool result | subagent_agents returned: agent demo:plain\npath {agent dir}/agents/pi-claude-marketplace-demo-plain.md\ndescription Names no model.\naliases pi-claude-marketplace-demo-plain\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-opus.md" with this text:
      """
      ---
      name: demo:opus
      description: Runs on opus.
      aliases: pi-claude-marketplace-demo-opus
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: opus
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/opus.md
        originalModel: opus
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  Scenario: Reinstalling a plugin gives an agent of an earlier release its memory
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description            | tools | memory | body                          |
      | keeper.md | keeper | Keeps the build notes. | Grep  | user   | Keep notes about the project. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-keeper.md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:keeper
      description: Keeps the build notes.
      aliases: pi-claude-marketplace-demo-keeper
      tools: grep
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      advertise: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: keeper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/keeper.md
        droppedFields:
          - memory
        droppedTools: []
        warnings: []
      ---

      Keep notes about the project.
      """
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled | requires pi-subagents | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-keeper.md" with this text:
      """
      ---
      name: demo:keeper
      description: Keeps the build notes.
      aliases: pi-claude-marketplace-demo-keeper
      tools: grep,write,edit,read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      memory:
        scope: user
        path: demo-keeper
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: keeper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/keeper.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-keeper -->
      Keep notes about the project.
      """

  Scenario: Reloading pi keeps the file of an agent of an earlier release
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file       | name    | description     | tools | model | body                               |
      | planner.md | planner | Plans the work. | Grep  | opus  | Plan the work that the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-planner.md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:planner
      description: Plans the work.
      aliases: pi-claude-marketplace-demo-planner
      tools: grep
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      advertise: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: planner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/planner.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Plan the work that the task names.
      """
    When the user reloads pi
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-planner.md" with this text:
      """
      ---
      name: demo:planner
      description: Plans the work.
      aliases: pi-claude-marketplace-demo-planner
      tools: grep
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      advertise: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: planner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/planner.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Plan the work that the task names.
      """

  Scenario: Reinstalling a plugin records the model that an agent of an earlier release names
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file       | name    | description     | tools | model | body                               |
      | planner.md | planner | Plans the work. | Grep  | opus  | Plan the work that the task names. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the agents folder of the user scope holds the file "pi-claude-marketplace-demo-planner.md" as an earlier release wrote it, with this text:
      """
      ---
      name: demo:planner
      description: Plans the work.
      aliases: pi-claude-marketplace-demo-planner
      tools: grep
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      advertise: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: planner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/planner.md
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Plan the work that the task names.
      """
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons               | scope | version |
      | fixtures         | user              | demo@fixtures | demo | reinstalled | requires pi-subagents | user  | 1.0.0   |
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-planner.md" with this text:
      """
      ---
      name: demo:planner
      description: Plans the work.
      aliases: pi-claude-marketplace-demo-planner
      tools: grep
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: planner
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/planner.md
        originalModel: opus
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Plan the work that the task names.
      """

  Scenario: Installing an agent with memory whose own tools have no Pi form gives it the memory tools
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description            | tools    | memory | body                          |
      | keeper.md | keeper | Keeps the build notes. | WebFetch | user   | Keep notes about the project. |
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
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-keeper.md" with this text:
      """
      ---
      name: demo:keeper
      description: Keeps the build notes.
      aliases: pi-claude-marketplace-demo-keeper
      tools: write,edit,read
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: false
      memory:
        scope: user
        path: demo-keeper
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: keeper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/keeper.md
        droppedFields: []
        droppedTools:
          - WebFetch
        warnings: []
      ---

      <!-- pi-claude-marketplace:user:pi-claude-marketplace-demo-keeper -->
      Keep notes about the project.
      """

  Scenario: Applying a config that declares a plugin with a local memory agent reports the memory field as dropped
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description            | memory | body                          |
      | keeper.md | keeper | Keeps the build notes. | local  | Keep notes about the project. |
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count | header                                                   | lines                           |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |                                                          |                                 |
      | diagnostic                | warning  | false        |             |                |                |                     | 1 post-install warning surfaced from reconcile installs. | [keeper] dropped fields: memory |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |

  Scenario: An agent whose background field is false leaves the launch mode to pi-subagents, as Claude Code reads it
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file       | name    | description            | background | body             |
      | waiting.md | waiting | Runs when it is asked. | false      | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool            | arguments                |
      |                     | subagent_agents | {"agent":"demo:waiting"} |
      | The agent is shown. |                 |                          |
    When the user prompts "Show the agent."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                         |
      | 1    | user        | Show the agent.                                                                                                                                                                                                                                                                                              |
      | 2    | user        | Show the agent.                                                                                                                                                                                                                                                                                              |
      | 2    | assistant   | tool call subagent_agents {"agent":"demo:waiting"}                                                                                                                                                                                                                                                           |
      | 2    | tool result | subagent_agents returned: agent demo:waiting\npath {agent dir}/agents/pi-claude-marketplace-demo-waiting.md\ndescription Runs when it is asked.\naliases pi-claude-marketplace-demo-waiting\nsystem prompt mode replace\ninherit project context true\ninherit skills true\nsystem prompt:\nAnswer the task. |

  Scenario: An agent with only unknown tools installs and names those tools when asked to run
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description      | tools           | body             |
      | reader.md | reader | Reads the notes. | BadTool, NoTool | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply              | tool     | arguments                                                 |
      |                    | subagent | {"agent":"demo:reader","task":"Answer it.","async":false} |
      | The agent stopped. |          |                                                           |
    When the user prompts "Ask the agent."
    Then the model receives these calls:
      | call | role        | text                                                                               |
      | 1    | user        | Ask the agent.                                                                     |
      | 2    | user        | Ask the agent.                                                                     |
      | 2    | assistant   | tool call subagent {"agent":"demo:reader","task":"Answer it.","async":false}       |
      | 2    | tool result | subagent failed: Agent "demo:reader" cannot start. Unknown tools: BadTool, NoTool. |

  Scenario Outline: An agent starts without tools when its list is <list>
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description      | tools   | disallowedTools | body             |
      | reader.md | reader | Reads the notes. | <tools> | <deny>          | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply              | tool     | arguments                                                 |
      |                    | subagent | {"agent":"demo:reader","task":"Answer it.","async":false} |
      | The answer.        |          |                                                           |
      | The agent replied. |          |                                                           |
    When the user prompts "Ask the agent."
    Then the agent's model call 2 is offered no tools an agent can name
    Then the model receives these calls:
      | call | role        | text                                                                         |
      | 1    | user        | Ask the agent.                                                               |
      | 2    | user        | task Answer it.                                                              |
      | 3    | user        | Ask the agent.                                                               |
      | 3    | assistant   | tool call subagent {"agent":"demo:reader","task":"Answer it.","async":false} |
      | 3    | tool result | subagent returned: The answer.                                               |

    Examples:
      | list                    | tools | deny |
      | an empty sequence       | []    |      |
      | an empty string         | ""    |      |
      | removed by a denial     | Read  | Read |

  Scenario: An agent that grants PowerShell gets the PowerShell tool
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given pi-subagents hides its builtin agents
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description      | tools      | body             |
      | reader.md | reader | Reads the notes. | PowerShell | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply              | tool     | arguments                                                 |
      |                    | subagent | {"agent":"demo:reader","task":"Answer it.","async":false} |
      | The answer.        |          |                                                           |
      | The agent replied. |          |                                                           |
    When the user prompts "Ask the agent."
    Then the agent's model call 2 is offered these of the tools an agent can name:
      | tool       |
      | powershell |
    Then the model call 3 receives these messages:
      | role        | text                                                                         |
      | user        | Ask the agent.                                                               |
      | assistant   | tool call subagent {"agent":"demo:reader","task":"Answer it.","async":false} |
      | tool result | subagent returned: The answer.                                               |
