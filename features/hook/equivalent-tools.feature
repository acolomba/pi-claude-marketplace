Feature: Hook equivalent tools

  A scripted model calls Pi tools and installed companions. Each hook reports
  the operation it selects, including the resource tools of built-in MCP (PHRN-02).

  Scenario: MultiEdit hooks select edits and ignore ordinary reads
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event      | matcher   | form   | output                   |
      | edit | PreToolUse | MultiEdit | script | {"systemMessage":"edit"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "original.txt" with the text "before" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                    |
      |       | read | {"path":"original.txt"}                                      |
      |       | edit | {"path":"original.txt","oldText":"before","newText":"after"} |
      | Done. |      |                                                              |
    When the user prompts "Read and edit the file."
    Then the hooks show the user these messages:
      | severity | text                       |
      | info     | PreToolUse:Edit says: edit |

  Scenario: Skill hooks select staged skill reads and plugin commands
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      ---

      Deploy the branch.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event       | matcher | if            | form   | output                      |
      | read    | PreToolUse  | Read    |               | script | {"systemMessage":"read"}    |
      | path    | PreToolUse  | *       | Read          | script | {"systemMessage":"path"}    |
      | start   | PreToolUse  | Skill   | Skill         | script | {"systemMessage":"start"}   |
      | named   | PreToolUse  | *       | Skill(deploy) | script | {"systemMessage":"named"}   |
      | observe | PostToolUse | ^Skill$ |               | script | {"systemMessage":"observe"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the project holds the file "SKILL.md" with the text "unrelated" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool               | arguments                                                                               |
      |       | read               | {"path":"SKILL.md"}                                                                     |
      |       | read               | {"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md"} |
      |       | run_plugin_command | {"command":"demo:deploy"}                                                               |
      | Done. |                    |                                                                                         |
    When the user prompts "Read both files and deploy."
    Then the hooks show the user these messages:
      | severity | text                            |
      | info     | PreToolUse:Read says: read      |
      | info     | PreToolUse:Read says: path      |
      | info     | PreToolUse:Skill says: start    |
      | info     | PostToolUse:Skill says: observe |
      | info     | PreToolUse:Skill says: start    |
      | info     | PostToolUse:Skill says: observe |

  Scenario: A TaskStop hook reads and rewrites a single target in Claude Code form
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_stop", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event      | matcher  | form   | output                                                                                                              |
      | rewrite | PreToolUse | TaskStop | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"task_id":"run-2"}}} |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool          | arguments         |
      |       | subagent_stop | {"ids":["run-1"]} |
      | Done. |               |                   |
    When the user prompts "Stop the run."
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | TaskStop  | {tool use 1} | {"task_id":"run-1"} | {project dir} |                 | rewrite   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                                          |
      | 1    | user        | Stop the run.                                                 |
      | 2    | user        | Stop the run.                                                 |
      | 2    | assistant   | tool call subagent_stop {"ids":["run-1"]}                     |
      | 2    | tool result | subagent_stop failed: No stoppable async run found for 'run-2'. |

  Scenario: Workflow hooks select the workflow engine
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher  | form   | output                    |
      | start | PreToolUse | Workflow | script | {"systemMessage":"start"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool     | arguments          |
      |       | workflow | {"name":"missing"} |
      | Done. |          |                    |
    When the user prompts "Start the missing workflow."
    Then the hooks show the user these messages:
      | severity | text                            |
      | info     | PreToolUse:Workflow says: start |

  Scenario: SendMessage and TaskStop hooks select messages and stops independently
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_steer,subagent_resume,subagent_stop,subagent_status", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event              | matcher      | form   | output                      |
      | send    | PreToolUse         | SendMessage  | script | {"systemMessage":"send"}    |
      | native  | PreToolUse         | ^subagent_stop$ | script | {"systemMessage":"native"} |
      | stop    | PreToolUse         | TaskStop     | script | {"systemMessage":"stop"}    |
      | failure | PostToolUseFailure | ^TaskStop$   | script | {"systemMessage":"failure"} |
      | agents  | PreToolUse         | ^ListAgents$ | script | {"systemMessage":"agents"}  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool            | arguments                         |
      |       | subagent_steer  | {"id":"run-1","message":"Go on."} |
      |       | subagent_resume | {"id":"run-1","message":"Go on."} |
      |       | subagent_stop   | {"ids":["run-1"]}                 |
      |       | subagent_status | {}                                |
      | Done. |                 |                                   |
    When the user prompts "Message the agent and stop the run."
    Then the hooks show the user these messages:
      | severity | text                                      |
      | info     | PreToolUse:SendMessage says: send         |
      | info     | PreToolUse:SendMessage says: send         |
      | info     | PreToolUse:TaskStop says: stop            |
      | info     | PostToolUseFailure:TaskStop says: failure |

  Scenario Outline: Cron hooks require partial installation even with pi-subagents
    Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_schedule", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher   |
      | guard | PreToolUse | <matcher> |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | hint            |
      | fixtures         | project           | demo@fixtures | demo | partially-available | unsupported hooks | partial-install |
    Then the project scope has no installed plugins

    Examples:
      | matcher    |
      | CronCreate |
      | CronList   |
      | CronDelete |

  @builtin-only
  Scenario: ToolSearch and resource hooks distinguish tool discovery, resource lists and reads
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "stub" with the text resource "notes"
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher              | form   | output                     |
      | search | PreToolUse | ToolSearch           | script | {"systemMessage":"search"} |
      | list   | PreToolUse | ListMcpResourcesTool | script | {"systemMessage":"list"}   |
      | read   | PreToolUse | ReadMcpResourceTool  | script | {"systemMessage":"read"}   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "stub" of the plugin "demo"
    Given the scripted model plays these steps:
      | reply | tool               | arguments                                          |
      |       | tool_search        | {"query":"list_mcp_resources","limit":1}           |
      |       | list_mcp_resources | {"server":"plugin_demo_stub"}                      |
      |       | tool_search        | {"query":"read_mcp_resource","limit":1}            |
      |       | read_mcp_resource  | {"server":"plugin_demo_stub","uri":"stub://notes"} |
      | Done. |                    |                                                    |
    When the user prompts "List and read notes."
    Then the hooks show the user these messages:
      | severity | text                                       |
      | info     | PreToolUse:ToolSearch says: search         |
      | info     | PreToolUse:ListMcpResourcesTool says: list |
      | info     | PreToolUse:ToolSearch says: search         |
      | info     | PreToolUse:ReadMcpResourceTool says: read  |
