Feature: Hook idle notification

  A Notification hook installs and stays staged, as Claude Code stages it: with no reason when its matcher admits
  idle_prompt, the one notification type that Pi raises, and with the reason hook matcher mismatch when it cannot.
  The idle notification runs in Pi's terminal after a run ends, a delay later, unless the user acts first. In the
  scenario with a key press and in the two background scenarios, the variable sets the delay to 2000 ms. The other
  terminal and RPC scenarios set it to 1000 ms, and the print scenario keeps the 60-second default. The idle witness,
  a harness extension, ends each terminal and RPC scenario. A script hook that records each run stands in for a plugin's hook.

  Scenario: A plugin whose Notification hook matches idle_prompt installs with no reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Info on a plugin whose Notification hook matches idle_prompt names the plugin available
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                |
      | marketplace details autoupdate | false                      |
      | marketplace name               | fixtures                   |
      | marketplace scope              | project                    |
      | needs reload                   | false                      |
      | plugin components hooks        | [{"event":"Notification"}] |
      | plugin components resolved     | true                       |
      | plugin components skills       | demo-skill                 |
      | plugin id                      | demo@fixtures              |
      | plugin name                    | demo                       |
      | plugin reasons                 |                            |
      | plugin status                  | available                  |
      | plugin version                 | 1.0.0                      |
      | severity                       | info                       |

  Scenario: A plugin whose Notification matcher cannot match idle_prompt installs and reports a hook matcher mismatch
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "Notification": [{ "matcher": "permission_prompt", "hooks": [{ "type": "command", "command": "true" }] }] } }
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

  Scenario: Info on a plugin whose Notification matcher cannot match idle_prompt shows one note for the matcher
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "Notification": [
            {
              "matcher": "permission_prompt",
              "hooks": [{ "type": "command", "command": "true" }, { "type": "command", "command": "echo second" }]
            }
          ]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                            |
      | marketplace details autoupdate | false                                                                                                                                  |
      | marketplace name               | fixtures                                                                                                                               |
      | marketplace scope              | project                                                                                                                                |
      | needs reload                   | false                                                                                                                                  |
      | plugin components hooks        | [{"event":"Notification"}]                                                                                                             |
      | plugin components resolved     | true                                                                                                                                   |
      | plugin components skills       | demo-skill                                                                                                                             |
      | plugin id                      | demo@fixtures                                                                                                                          |
      | plugin name                    | demo                                                                                                                                   |
      | plugin notes                   | hook on Notification (matcher "permission_prompt") does not match idle_prompt, the one notification type that Pi raises: it never runs |
      | plugin reasons                 |                                                                                                                                        |
      | plugin status                  | available                                                                                                                              |
      | plugin version                 | 1.0.0                                                                                                                                  |
      | severity                       | info                                                                                                                                   |

  Scenario: A Notification hook for idle_prompt runs once after a run ends and the terminal stays idle
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "hello" in pi's terminal and waits for 1 hook run and the idle witness
    Then the hooks record these runs:
      | event        | session | message                          | notification type | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A Notification hook for idle_prompt runs once after a run that ends in an error
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | error                       |
      |       | Authentication failed (401) |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "hello" in pi's terminal and waits for 1 hook run and the idle witness
    Then the hooks record these runs:
      | event        | session | message                          | notification type | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A run that the user stops with Escape runs no Notification hook for idle_prompt
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "run the slow command" in pi's terminal, presses escape once the running tool has created "tool-running", and waits for the idle witness
    Then the hooks record no runs

  Scenario: The first key after a run ends cancels the Notification hook for idle_prompt
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "2000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "hello" in pi's terminal, presses a key once the run has ended, and waits for the idle witness
    Then the hooks record no runs

  Scenario: A Notification hook for idle_prompt waits while a background run runs and runs once after it ends
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply    | tool                 | arguments                               |
      |          | start_background_run | {"id": "run-1", "releaseAfterMs": 6000} |
      | Started. |                      |                                         |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "2000"
    Given the idle witness watches pi's terminal
    Given a stand-in for pi-subagents runs background runs in pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "start a background run" in pi's terminal and waits until the background run completes
    Then the hooks record no runs
    When the idle witness writes its line after 1 hook run
    Then the hooks record these runs:
      | event        | session | message                          | notification type | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A Notification hook for idle_prompt waits while a workflow's child outlives its workflow and runs once after the child ends
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply    | tool                 | arguments                                                                      |
      |          | start_background_run | {"id": "child-1", "releaseAfterMs": 6000, "parentWorkflowRunId": "workflow-1"} |
      | Started. |                      |                                                                                |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "2000"
    Given the idle witness watches pi's terminal
    Given a stand-in for pi-subagents runs background runs in pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "start a workflow child" in pi's terminal and waits until the background run completes
    Then the hooks record no runs
    When the idle witness writes its line after 1 hook run
    Then the hooks record these runs:
      | event        | session | message                          | notification type | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A run in pi's RPC mode runs no Notification hook for idle_prompt
    Given pi runs with the scripted model, the idle witness, and the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "hello" and waits for the idle witness
    Then the hooks record no runs

  Scenario: A print run with an idle_prompt Notification hook prints its reply and exits
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "hello" in pi's print mode
    Then pi's print mode exits with code 0 and prints the reply "Done."

  Scenario: A Notification hook whose matcher names another notification type does not run beside one for idle_prompt
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher           |
      | notice | Notification | idle_prompt       |
      | other  | Notification | permission_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "hello" in pi's terminal and waits for 1 hook run and the idle witness
    Then the hooks record these runs:
      | event        | session | message                          | notification type | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: What an idle_prompt Notification hook prints and exits with changes nothing the user or the model sees
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     | form   | exit code | stderr          | output                                                                                                                                                                         |
      | notice | Notification | idle_prompt | script | 2         | idle-stderr-text | {"decision":"block","reason":"idle-block-text","systemMessage":"idle-message-text","hookSpecificOutput":{"hookEventName":"Notification","additionalContext":"idle-context-text"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "hello" in pi's terminal and waits for 1 hook run and the idle witness
    Then the hooks record these runs:
      | event        | session | message                          | notification type | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the scripted model was called 1 time
    Then pi's terminal shows none of these texts:
      | text              |
      | idle-stderr-text  |
      | idle-block-text   |
      | idle-message-text |
      | idle-context-text |

  Scenario: A skill's Notification hook for idle_prompt does not run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher     |
      | notice | Notification | idle_prompt |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "watch" with these hooks, each recording its runs:
      | name         | event        | matcher     |
      | skill-notice | Notification | idle_prompt |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "/skill:demo-watch" in pi's terminal and waits for 1 hook run and the idle witness
    Then the hooks record these runs:
      | event        | session | message                          | notification type | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
