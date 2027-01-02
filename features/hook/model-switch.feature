Feature: Hook model switch

  A PostModelSwitch hook runs after the user switches the model: with source sdk in RPC mode, and with
  source command or picker in the terminal. The switch to a typed skill's model and the switch back run none. A continued session whose model is not the one a new session
  starts on runs it with source resume, after its SessionStart hooks. Its matcher is tested against Claude Code's canonical name of
  the target model, and a model with no such name runs every hook. The input carries the cache lifetime, the
  estimated cache write cost, and whether the prompt cache of the model before is warm, from Pi's model data. The context of the last switch's hooks reaches the model with the next request. A scripted
  model with extra models, some with a prompt cache and prices, stands in for a real one, and a script hook that records each run stands in for
  a plugin's hook.

  Scenario: A matching PreModelSwitch hook allows the switch and each hook records its own hook_event_name
    Given pi runs with the scripted model and these extra models:
      | model            | short cache seconds | long cache seconds | input price per million | cache write price per million |
      | claude-opus-4-6  | 300                 | 3600               | 3                       | 3.75                          |
      | claude-haiku-4-5 | 300                 | 3600               | 3                       | 3.75                          |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher           | form   | output                                                                                 |
      | other  | PreModelSwitch  | claude-sonnet-4-6 | script | {"hookSpecificOutput":{"hookEventName":"PreModelSwitch","permissionDecision":"deny"}}  |
      | allow  | PreModelSwitch  | claude-haiku-4-5  | script | {"hookSpecificOutput":{"hookEventName":"PreModelSwitch","permissionDecision":"allow"}} |
      | switch | PostModelSwitch | *                 | script |                                                                                        |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Hello. | 2000           |
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    Given the user has prompted "hello"
    When the user switches the model to "claude-haiku-4-5" and waits for 2 hook runs
    Then the hooks record these runs:
      | event           | session | from model      | to model         | requested model  | source | context tokens | prompt cache warm | cache ttl | estimated cache write usd | pricing    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreModelSwitch  | first   | claude-opus-4-6 | claude-haiku-4-5 | claude-haiku-4-5 | sdk    | 2000           | true              | 5m        | 0.0075                    | configured | {project dir} |                 | allow     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostModelSwitch | first   | claude-opus-4-6 | claude-haiku-4-5 | claude-haiku-4-5 | sdk    | 2000           | true              | 5m        | 0.0075                    | configured | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then pi's model is "faux/claude-haiku-4-5"

  Scenario Outline: A PreModelSwitch refusal in RPC restores the session model and shows the reason
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher | form   | output     | stderr   | exit code   |
      | guard | PreModelSwitch  |         | script | <output>   | <stderr> | <exit code> |
      | after | PostModelSwitch |         | script | unexpected |          | 0           |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Hi.   |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks record these runs:
      | event          | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 0              | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                            |
      | warning  | Model switch blocked by a PreModelSwitch hook: Budget exhausted |
    Then pi's model is "faux/faux-1"
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |

    Examples:
      | output                                                                                                                              | stderr           | exit code |
      | {"hookSpecificOutput":{"hookEventName":"PreModelSwitch","permissionDecision":"deny","permissionDecisionReason":"Budget exhausted"}} |                  | 0         |
      | {"hookSpecificOutput":{"hookEventName":"PreModelSwitch","permissionDecision":"ask","permissionDecisionReason":"Budget exhausted"}}  |                  | 0         |
      |                                                                                                                                     | Budget exhausted | 2         |

  Scenario: The user confirms a PreModelSwitch request in the terminal
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher | form   | output                                                                                                                                 |
      | guard  | PreModelSwitch  |         | script | {"hookSpecificOutput":{"hookEventName":"PreModelSwitch","permissionDecision":"ask","permissionDecisionReason":"Use the higher rate?"}} |
      | switch | PostModelSwitch |         | script |                                                                                                                                        |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started pi in the terminal with the scripted model
    When the user types "/model claude-opus-4-6" in pi's terminal, confirms "Use the higher rate?" and waits for 2 hook runs
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source  | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreModelSwitch  | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | command | 0              | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | command | 0              | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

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
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "us.anthropic.claude-opus-4-6-v1" and prompts "hello"
    Then the hooks record these runs:
      | event           | session | from model | to model                        | requested model                 | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | us.anthropic.claude-opus-4-6-v1 | us.anthropic.claude-opus-4-6-v1 | sdk    | 0              | {project dir} |                 | canonical | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario: A PostModelSwitch regular expression runs its hook on a switch to a model whose name it matches
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher    |
      | opus   | PostModelSwitch | .*opus.*   |
      | sonnet | PostModelSwitch | .*sonnet.* |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 0              | {project dir} |                 | opus      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario Outline: A PostModelSwitch hook that names a 5.6 model runs on a switch to that model and one that names the 5.5 model does not
    Given pi runs with the scripted model and the extra model "<model>"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher         |
      | named | PostModelSwitch | <matcher>       |
      | other | PostModelSwitch | <other matcher> |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "<model>" and prompts "hello"
    Then the hooks record these runs:
      | event           | session | from model | to model | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | <model>  | <model>         | sdk    | 0              | {project dir} |                 | named     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

    Examples:
      | model                        | matcher           | other matcher     |
      | claude-opus-5-6              | claude-opus-5-6   | claude-opus-5-5   |
      | claude-sonnet-5-6            | claude-sonnet-5-6 | claude-sonnet-5-5 |
      | us.anthropic.claude-opus-5-6 | claude-opus-5-6   | claude-opus-5-5   |

  Scenario: Continuing a saved session on another model runs the PostModelSwitch hook with source resume after the SessionStart hook
    Given the user's pi settings name "faux-1" as the default model
    Given pi runs with the scripted model and the extra model "claude-opus-4-6" and saves its session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher |
      | start  | SessionStart    |         |
      | switch | PostModelSwitch |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Hello. | 1000           |
    Given the user has prompted "hello"
    When the user starts pi again, continues the last session on its model, and waits for 2 hook runs
    Then the hooks record these runs:
      | event           | session | source | model           | from model | to model        | requested model | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                           | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionStart    | first   | resume | claude-opus-4-6 |            |                 |                 | 1000           | {project dir} | {session file}  | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostModelSwitch | first   | resume |                 | faux-1     | claude-opus-4-6 | claude-opus-4-6 | 1000           | {project dir} | {session file}  | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |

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

  Scenario: Switching the model in the terminal runs the PostModelSwitch hook with source command and cycling runs it with source picker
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
    Given the user has started pi in the terminal with the scripted model
    When the user types "/model claude-opus-4-6" in pi's terminal and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source  | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | command | 0              | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    When the user presses ctrl+p in pi's terminal and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model      | to model | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | claude-opus-4-6 | faux-1   | faux-1          | picker | 0              | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A switch to a model with a prompt cache sends the cache lifetime and the estimated cache write cost
    Given pi runs with the scripted model and these extra models:
      | model           | short cache seconds | long cache seconds | input price per million | cache write price per million |
      | claude-opus-4-6 | 300                 | 3600               | 3                       | 3.75                          |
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
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Hello. | 2000           |
    Given the user has prompted "hello"
    When the user switches the model to "claude-opus-4-6" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cache ttl | estimated cache write usd | pricing    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 2000           | 5m        | 0.0075                    | configured | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A switch from a model that answered within its cache lifetime reports a warm prompt cache
    Given pi runs with the scripted model and these extra models:
      | model            | short cache seconds | long cache seconds | input price per million | cache write price per million |
      | claude-opus-4-6  | 300                 | 3600               | 3                       | 3.75                          |
      | claude-haiku-4-5 | 300                 | 3600               | 3                       | 3.75                          |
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
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Hello. | 2000           |
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    Given the user has prompted "hello"
    When the user switches the model to "claude-haiku-4-5" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model      | to model         | requested model  | source | context tokens | prompt cache warm | cache ttl | estimated cache write usd | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | claude-opus-4-6 | claude-haiku-4-5 | claude-haiku-4-5 | sdk    | 2000           | true              | 5m        | 0.0075                    | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A switch from a model that has not answered reports a cold prompt cache
    Given pi runs with the scripted model and these extra models:
      | model            | short cache seconds | long cache seconds | input price per million | cache write price per million |
      | claude-opus-4-6  | 300                 | 3600               | 3                       | 3.75                          |
      | claude-haiku-4-5 | 300                 | 3600               | 3                       | 3.75                          |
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
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    When the user switches the model to "claude-haiku-4-5" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model      | to model         | requested model  | source | context tokens | prompt cache warm | cache ttl | estimated cache write usd | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | claude-opus-4-6 | claude-haiku-4-5 | claude-haiku-4-5 | sdk    | 0              | false             | 5m        | 0                         | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: With long cache retention a switch sends the one-hour cache lifetime and its write cost
    Given pi inherits the variable "PI_CACHE_RETENTION" set to "long" and runs with the scripted model and these extra models:
      | model           | short cache seconds | long cache seconds | input price per million | cache write price per million |
      | claude-opus-4-6 | 300                 | 3600               | 3                       | 3.75                          |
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
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Hello. | 2000           |
    Given the user has prompted "hello"
    When the user switches the model to "claude-opus-4-6" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cache ttl | estimated cache write usd | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 2000           | 1h        | 0.012                     | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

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

  Scenario: A typed skill with a model runs no PostModelSwitch hook for its switch or for the return
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event           | matcher | form   | output     |
      | ctx  | PostModelSwitch |         | script | ctx-switch |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     |
      | Reviewed. |
      | Done.     |
    When the user prompts "/skill:demo-review"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    When the user prompts "Thanks."
    Then no model call holds a user message containing "PostModelSwitch hook additional context"
    Then the model calls run on these models:
      | call | model       |
      | 2    | faux/faux-1 |

  Scenario: A model switch by the user during the run of a skill with a model still runs the PostModelSwitch hooks
    Given pi runs with the scripted model and the extra models "claude-haiku-5-5" and "claude-opus-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews the change.
      model: haiku
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher |
      | switch | PostModelSwitch |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments                                                                                                           | context tokens |
      |           | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} | 1500           |
      | Reviewed. |      |                                                                                                                     |                |
    When the user prompts "/skill:demo-review", switches the model to "claude-opus-5-5" once the running tool has created "tool-running", and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model       | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | claude-haiku-5-5 | claude-opus-5-5 | claude-opus-5-5 | sdk    | 1500           | {project dir} |                 | switch    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: The PostModelSwitch hook context reaches the next request once
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event           | matcher         | form   | output                                                                                    |
      | ctx  | PostModelSwitch | claude-opus-4-6 | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-opus"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Again. |
    When the user switches the model to "claude-opus-4-6" and prompts "first"
    Then the model receives these calls:
      | call | role | text                                              |
      | 1    | user | first                                             |
      | 1    | user | PostModelSwitch hook additional context: ctx-opus |
    When the user prompts "second"
    Then the model receives these calls:
      | call | role      | text                                              |
      | 2    | user      | first                                             |
      | 2    | user      | PostModelSwitch hook additional context: ctx-opus |
      | 2    | assistant | Done.                                             |
      | 2    | user      | second                                            |

  Scenario: Plain output of a PostModelSwitch hook reaches the next request
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event           | matcher         | form   | output    |
      | ctx  | PostModelSwitch | claude-opus-4-6 | script | ctx-plain |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the model receives these calls:
      | call | role | text                                               |
      | 1    | user | hello                                              |
      | 1    | user | PostModelSwitch hook additional context: ctx-plain |

  Scenario: A top-level additionalContext of a PostModelSwitch hook is not sent
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event           | matcher         | form   | output                                                                                                           |
      | ctx  | PostModelSwitch | claude-opus-4-6 | script | {"additionalContext":"top","hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"inner"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the model receives these calls:
      | call | role | text                                           |
      | 1    | user | hello                                          |
      | 1    | user | PostModelSwitch hook additional context: inner |

  Scenario: After two model switches only the last target sends its hook context
    Given pi runs with the scripted model and the extra models "claude-opus-4-6" and "claude-haiku-4-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher          | form   | output                                                                                     |
      | opus  | PostModelSwitch | claude-opus-4-6  | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-opus"}}  |
      | haiku | PostModelSwitch | claude-haiku-4-5 | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-haiku"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    When the user switches the model to "claude-haiku-4-5" and prompts "hello"
    Then the model receives these calls:
      | call | role | text                                               |
      | 1    | user | hello                                              |
      | 1    | user | PostModelSwitch hook additional context: ctx-haiku |

  Scenario: A model switch after the plugin is uninstalled drops the hook context of an earlier switch
    Given pi runs with the scripted model and the extra models "claude-opus-4-6" and "claude-haiku-4-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event           | matcher         | form   | output                                                                                    |
      | opus | PostModelSwitch | claude-opus-4-6 | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-opus"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project"
    When the user switches the model to "claude-haiku-4-5" and prompts "hello"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario: A late result of an older model switch is dropped
    Given pi runs with the scripted model and the extra models "claude-opus-4-6" and "claude-haiku-4-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher          | form   | output                                                                                     | waits |
      | opus  | PostModelSwitch | claude-opus-4-6  | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-opus"}}  | true  |
      | haiku | PostModelSwitch | claude-haiku-4-5 | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-haiku"}} |       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the user has switched the model to "claude-opus-4-6" and the hook "opus" has started
    Given the user has switched the model to "claude-haiku-4-5" and waited for 1 hook run
    Given the user has released the hook "opus" and pi has handled its exit
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text                                               |
      | 1    | user | hello                                              |
      | 1    | user | PostModelSwitch hook additional context: ctx-haiku |

  Scenario: A prompt waits at most 5 seconds for the PostModelSwitch hooks and the next request carries the late text
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event           | matcher         | form   | output                                                                                    | waits |
      | opus | PostModelSwitch | claude-opus-4-6 | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-opus"}} | true  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Done.  |
      | Again. |
    Given the user has switched the model to "claude-opus-4-6" and the hook "opus" has started
    When the user prompts "first"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | first |
    When the user releases the hook "opus" and pi handles its exit
    Then the hooks record no runs
    When the user prompts "second"
    Then the model receives these calls:
      | call | role      | text                                              |
      | 2    | user      | first                                             |
      | 2    | assistant | Done.                                             |
      | 2    | user      | second                                            |
      | 2    | user      | PostModelSwitch hook additional context: ctx-opus |

  Scenario: A long PostModelSwitch hook context is saved to a file
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event           | matcher         | form   | output                                                                         | output bytes | trailing output |
      | big  | PostModelSwitch | claude-opus-4-6 | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":" | 12000        | "}}             |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the model receives these saved hook outputs:
      | label                                   | size   | path                                                                                               | preview characters | saved characters |
      | PostModelSwitch hook additional context | 11.7KB | {project dir}/.pi/pi-claude-marketplace/data/_shared/hook-output/hook-{uuid}-additionalContext.txt | 2000               | 12000            |

  Scenario: A reload empties the PostModelSwitch hook context of an earlier switch
    Given pi runs with the scripted model and the extra models "claude-opus-4-6" and "claude-haiku-4-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher          | form   | output                                                                                     |
      | opus  | PostModelSwitch | claude-opus-4-6  | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-opus"}}  |
      | haiku | PostModelSwitch | claude-haiku-4-5 | script | {"hookSpecificOutput":{"hookEventName":"PostModelSwitch","additionalContext":"ctx-haiku"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Done.  | 1000           |
      | Again. |                |
    When the user switches the model to "claude-opus-4-6" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 0              | {project dir} |                 | opus      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "first"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | first |
    When the user switches the model to "claude-haiku-4-5" and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model      | to model         | requested model  | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | claude-opus-4-6 | claude-haiku-4-5 | claude-haiku-4-5 | sdk    | 1000           | {project dir} |                 | haiku     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    When the user prompts "second"
    Then the model receives these calls:
      | call | role      | text                                               |
      | 2    | user      | first                                              |
      | 2    | assistant | Done.                                              |
      | 2    | user      | second                                             |
      | 2    | user      | PostModelSwitch hook additional context: ctx-haiku |

  Scenario: A PostModelSwitch systemMessage is shown to the user and not sent to the model
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event           | matcher         | form   | output                       |
      | speaker | PostModelSwitch | claude-opus-4-6 | script | {"systemMessage":"switched"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks show the user these messages:
      | severity | text                                           |
      | info     | PostModelSwitch:claude-opus-4-6 says: switched |
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario: A PostModelSwitch hook that exits with code 2 shows its stderr to the user only
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher         | form   | exit code | stderr |
      | guard | PostModelSwitch | claude-opus-4-6 | script | 2         | nope   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks show the user these messages:
      | severity | text                                                                                     |
      | error    | PostModelSwitch:claude-opus-4-6 hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: nope |
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |
    Then the model calls run on these models:
      | call | model                |
      | 1    | faux/claude-opus-4-6 |

  Scenario: A failing PostModelSwitch hook shows a failure notice
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher         | form   | exit code | stderr | output   |
      | broken | PostModelSwitch | claude-opus-4-6 | script | 1         | boom   | not json |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks show the user these messages:
      | severity | text                                                                                   |
      | error    | PostModelSwitch:claude-opus-4-6 hook error: Failed with non-blocking status code: boom |
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario: Failed HTTP hooks report both errors without blocking the model switch
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the http hook server listens for requests
    Given the http hook server answers at "/audit" with status 500 and "text/plain" containing "unavailable"
    Given the http hook server answers at "/guard" with status 503 and "text/plain" containing "unavailable"
    Given the published plugin "demo" of the marketplace "fixtures" has these http hooks:
      | name  | event           | matcher         | type | url                      | on failure |
      | audit | PostModelSwitch | claude-opus-4-6 | http | {http hook server}/audit | continue   |
      | guard | PostModelSwitch | claude-opus-4-6 | http | {http hook server}/guard | block      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks show the user these messages:
      | severity | text                                                                                    |
      | error    | PostModelSwitch:claude-opus-4-6 hook error: HTTP 500 from http://{http hook host}/audit |
      | error    | PostModelSwitch:claude-opus-4-6 hook error: HTTP 503 from http://{http hook host}/guard |
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario: A PostModelSwitch hook that answers continue false stops nothing
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event           | matcher         | form   | output                                 |
      | stopper | PostModelSwitch | claude-opus-4-6 | script | {"continue":false,"stopReason":"halt"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 0              | {project dir} |                 | stopper   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user no messages
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario: A PostModelSwitch hook that answers decision block blocks nothing
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event           | matcher         | form   | output                             |
      | blocker | PostModelSwitch | claude-opus-4-6 | script | {"decision":"block","reason":"no"} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 0              | {project dir} |                 | blocker   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user no messages
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |

  Scenario: A plugin whose PostModelSwitch matcher matches no Claude Code model name installs and reports a hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PostModelSwitch": [{ "matcher": "opus", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook matcher mismatch | project | 1.0.0   |

  Scenario: A plugin whose PostModelSwitch matchers name the 5.6 models installs with no hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PostModelSwitch": [{ "matcher": "claude-opus-5-6", "hooks": [{ "type": "command", "command": "true" }] }, { "matcher": "claude-sonnet-5-6", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A plugin whose PostModelSwitch regular expression matches no Claude Code model name reports a hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PostModelSwitch": [{ "matcher": "gpt-5.*", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook matcher mismatch | project | 1.0.0   |

  Scenario: A plugin whose PostModelSwitch regular expression takes too long to test installs with no hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PostModelSwitch": [{ "matcher": "(.*.*)*X", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A PostModelSwitch regular expression after one that takes too long to test gives no hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PostModelSwitch": [{ "matcher": "(.*.*)*X", "hooks": [{ "type": "command", "command": "true" }] }, { "matcher": "gpt-5.*", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A plugin whose PostModelSwitch matcher is not a valid regular expression installs and reports a hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PostModelSwitch": [{ "matcher": "claude-(opus", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook matcher mismatch | project | 1.0.0   |

  Scenario: Info on a plugin with a PostModelSwitch matcher that matches no Claude Code model name shows one note for the matcher
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PostModelSwitch": [
            {
              "matcher": "opus",
              "hooks": [{ "type": "command", "command": "true" }, { "type": "command", "command": "echo second" }]
            }
          ]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                           |
      | marketplace details autoupdate | false                                                                                                                                 |
      | marketplace name               | fixtures                                                                                                                              |
      | marketplace scope              | project                                                                                                                               |
      | needs reload                   | false                                                                                                                                 |
      | plugin components hooks        | [{"event":"PostModelSwitch"}]                                                                                                         |
      | plugin components resolved     | true                                                                                                                                  |
      | plugin components skills       | demo-skill                                                                                                                            |
      | plugin id                      | demo@fixtures                                                                                                                         |
      | plugin name                    | demo                                                                                                                                  |
      | plugin notes                   | hook on PostModelSwitch (matcher "opus") matches no Claude Code model name: it runs only for a model that Claude Code has no name for |
      | plugin reasons                 |                                                                                                                                       |
      | plugin status                  | available                                                                                                                             |
      | plugin version                 | 1.0.0                                                                                                                                 |
      | severity                       | info                                                                                                                                  |

  Scenario: Info on a plugin whose PostModelSwitch matcher is not a valid regular expression names the pattern in a note
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PostModelSwitch": [{ "matcher": "claude-(opus", "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                         |
      | marketplace details autoupdate | false                                                                                                                                                                               |
      | marketplace name               | fixtures                                                                                                                                                                            |
      | marketplace scope              | project                                                                                                                                                                             |
      | needs reload                   | false                                                                                                                                                                               |
      | plugin components hooks        | [{"event":"PostModelSwitch"}]                                                                                                                                                       |
      | plugin components resolved     | true                                                                                                                                                                                |
      | plugin components skills       | demo-skill                                                                                                                                                                          |
      | plugin id                      | demo@fixtures                                                                                                                                                                       |
      | plugin name                    | demo                                                                                                                                                                                |
      | plugin notes                   | hook on PostModelSwitch (matcher "claude-(opus") is not a valid regular expression and matches no Claude Code model name: it runs only for a model that Claude Code has no name for |
      | plugin reasons                 |                                                                                                                                                                                     |
      | plugin status                  | available                                                                                                                                                                           |
      | plugin version                 | 1.0.0                                                                                                                                                                               |
      | severity                       | info                                                                                                                                                                                |

  Scenario: Apply that installs a missing dependency names the hook matcher mismatch on the row of the closure member that has the hook
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | lib  | 1.0.0   | bar          |
      | bar  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   | bar          |
      | bar  | 1.0.0   |              |
    Given the published plugin "bar" of the marketplace "tools" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "PostModelSwitch": [{ "matcher": "opus", "hooks": [{ "type": "command", "command": "true" }] }],
          "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "true" }] }]
        }
      }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons                                     | scope   | version |
      | tools            | project           | bar@tools | bar  | installed | dependency installed, hook matcher mismatch | project | 1.0.0   |
      | tools            | project           | lib@tools | lib  | installed | dependency installed                        | project | 1.0.0   |

  Scenario: A PreModelSwitch hook that times out restores the previous model
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {"hooks":{"PreModelSwitch":[{"hooks":[{"type":"command","command":"sleep 5","timeout":1}]}]}}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Hi.   |
    When the user switches the model to "claude-opus-4-6" and prompts "hello"
    Then the hooks show the user these messages:
      | severity | text                                                                                   |
      | warning  | Model switch blocked by a PreModelSwitch hook: A hook timed out before it could answer. |
    Then pi's model is "faux/faux-1"
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |

  Scenario: A skill keeps its once PreModelSwitch guard after an unanswered confirmation
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with these hooks, each recording its runs:
      | name  | event          | matcher | form   | once | output |
      | guard | PreModelSwitch |         | script | true | {"hookSpecificOutput":{"hookEventName":"PreModelSwitch","permissionDecision":"ask","permissionDecisionReason":"Budget exhausted"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | context tokens |
      | Ready. | 2000           |
    Given the user has prompted "/skill:demo-guard"
    Given the user has switched the model to "claude-opus-4-6" and waited for 1 hook run
    When the user switches the model to "claude-opus-4-6" and waits for 1 hook run
    Then the hooks record these runs:
      | event          | session | from model | to model        | requested model | source | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreModelSwitch | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | sdk    | 2000           | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                            |
      | warning  | Model switch blocked by a PreModelSwitch hook: Budget exhausted |
    Then pi's model is "faux/faux-1"

  Scenario: PreModelSwitch stops a hook after 30 seconds by default
    Given pi runs with the scripted model and the extra model "claude-opus-4-6"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event          | matcher | form   | waits |
      | guard | PreModelSwitch |         | script | true  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started pi in the terminal with the scripted model
    When the user types "/model claude-opus-4-6" in pi's terminal and waits for 1 hook run
    Then the hooks record these runs:
      | event           | session | from model | to model        | requested model | source  | context tokens | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreModelSwitch  | first   | faux-1     | claude-opus-4-6 | claude-opus-4-6 | command | 0              | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the waiting hook "guard" stops after 30 seconds
