Feature: Hook model switch

  A PostModelSwitch hook runs after the user switches the model in RPC mode, with source sdk. Its matcher
  is tested against Claude Code's canonical name of the target model, and a model with no such name runs
  every hook. A scripted model with extra models stands in for a real one, and a script hook that records
  each run stands in for a plugin's hook.

  Scenario: A model switch runs the PostModelSwitch hook with the switch in its input
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher         |
      | switch | PostModelSwitch | claude-opus-4-6 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user switches the model to "claude-opus-4-6" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 0              | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A switch to a model with no Claude Code name runs every PostModelSwitch hook
    Given pi runs with the scripted model and the extra model "my-gateway-model"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event           | matcher         |
      | named   | PostModelSwitch | claude-opus-4-6 |
      | family  | PostModelSwitch | opus            |
      | invalid | PostModelSwitch | claude-(opus    |
      | all     | PostModelSwitch | *               |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user switches the model to "my-gateway-model" and waits for 4 hook runs
    Then the hooks record these runs in any order:
      | event           | session | from model | to model         | requested model  | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | my-gateway-model | my-gateway-model | sdk    | 0              | {project dir} |                 | named     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostModelSwitch | first   | faux-1     | my-gateway-model | my-gateway-model | sdk    | 0              | {project dir} |                 | family    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostModelSwitch | first   | faux-1     | my-gateway-model | my-gateway-model | sdk    | 0              | {project dir} |                 | invalid   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostModelSwitch | first   | faux-1     | my-gateway-model | my-gateway-model | sdk    | 0              | {project dir} |                 | all       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A PostModelSwitch matcher compares the canonical model name and not the model id
    Given pi runs with the scripted model and the extra model "us.anthropic.claude-opus-4-6-v1"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event           | matcher                         |
      | canonical | PostModelSwitch | claude-opus-4-6                 |
      | id        | PostModelSwitch | us.anthropic.claude-opus-4-6-v1 |
      | family    | PostModelSwitch | opus                            |
      | cased     | PostModelSwitch | Claude-Opus-4-6                 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user switches the model to "us.anthropic.claude-opus-4-6-v1" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model                        | requested model                 | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | us.anthropic.claude-opus-4-6-v1 | us.anthropic.claude-opus-4-6-v1 | sdk    | 0              | {project dir} |                 | canonical | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Cycling the model in RPC mode runs the PostModelSwitch hook with source sdk
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher |
      | switch | PostModelSwitch |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user cycles the model and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 0              | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A model switch in a pi-subagents background child runs no PostModelSwitch hook
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event           | matcher |
      | switch     | PostModelSwitch |         |
      | bash-guard | PreToolUse      | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given pi runs with the scripted model and the extra model "claude-opus-4-6" as a pi-subagents background child
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user switches the model to "claude-opus-4-6" and prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | bash-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
