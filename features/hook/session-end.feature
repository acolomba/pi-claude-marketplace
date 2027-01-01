Feature: Hook session end

  The SessionEnd hooks of a bridged plugin run on each way Pi ends a session, with the reason Claude Code
  gives, their matchers select on that reason, and a failing hook never keeps the session open. A scripted
  model, a hook that records each run, and a one-shot Pi in json mode stand in for a real session.

  Scenario: Resuming a saved session runs SessionEnd with reason resume and SessionStart with source resume
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher |
      | end   | SessionEnd   | *       |
      | start | SessionStart | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    Given the user has a saved pi session "saved" in the project
    When the user resumes the saved pi session "saved" with the hooks recording
    Then the hooks record these runs:
      | event        | session | reason | source | model  | cwd           | transcript path                  | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd   | first   | resume |        |        | {project dir} |                                  | end       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                            | first                  | first             | 1          | 1                         | {pi pid}   |
      | SessionStart | second  |        | resume | faux-1 | {project dir} | {agent dir}/sessions/saved.jsonl | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-second.env | second                 | second            | 1          | 1                         | {pi pid}   |

  Scenario: A command in pi's json mode runs SessionStart with source startup and SessionEnd with reason other
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher |
      | start | SessionStart | *       |
      | end   | SessionEnd   | *       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin list" in pi's json mode with the hooks recording
    Then the hooks record these runs:
      | event        | session | reason | source  | model  | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                           | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionStart | first   |        | startup | faux-1 | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env | first                  | first             | 1          | 1                         | {pi pid}   |
      | SessionEnd   | first   | other  |         |        | {project dir} |                 | end       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                           | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A SessionEnd matcher selects only the clear run of a new session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name                  | event      | matcher           |
      | end-clear             | SessionEnd | clear             |
      | end-resume            | SessionEnd | resume            |
      | end-logout            | SessionEnd | logout            |
      | end-prompt-input-exit | SessionEnd | prompt_input_exit |
      | end-other             | SessionEnd | other             |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    When the user starts a new pi session with the hooks recording
    Then the hooks record these runs:
      | event      | session | reason | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd | first   | clear  | {project dir} |                 | end-clear | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A SessionEnd matcher selects only the resume run of a resumed session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name                  | event      | matcher           |
      | end-clear             | SessionEnd | clear             |
      | end-resume            | SessionEnd | resume            |
      | end-logout            | SessionEnd | logout            |
      | end-prompt-input-exit | SessionEnd | prompt_input_exit |
      | end-other             | SessionEnd | other             |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    Given the user has a saved pi session "saved" in the project
    When the user resumes the saved pi session "saved" with the hooks recording
    Then the hooks record these runs:
      | event      | session | reason | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd | first   | resume | {project dir} |                 | end-resume | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A SessionEnd matcher selects only the other run of an RPC stop
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name                  | event      | matcher           |
      | end-clear             | SessionEnd | clear             |
      | end-resume            | SessionEnd | resume            |
      | end-logout            | SessionEnd | logout            |
      | end-prompt-input-exit | SessionEnd | prompt_input_exit |
      | end-other             | SessionEnd | other             |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    When the user quits pi with the hooks recording
    Then the hooks record these runs:
      | event      | session | reason | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd | first   | other  | {project dir} |                 | end-other | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A SessionEnd matcher selects only the prompt_input_exit run of a terminal quit
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name                  | event        | matcher           |
      | start                 | SessionStart | *                 |
      | end-clear             | SessionEnd   | clear             |
      | end-resume            | SessionEnd   | resume            |
      | end-logout            | SessionEnd   | logout            |
      | end-prompt-input-exit | SessionEnd   | prompt_input_exit |
      | end-other             | SessionEnd   | other             |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has started pi in the terminal with the hooks recording
    When the user quits pi in the terminal with the hooks recording
    Then the hooks record these runs:
      | event      | session | reason            | cwd           | transcript path | arguments             | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd | first   | prompt_input_exit | {project dir} |                 | end-prompt-input-exit | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario Outline: A SessionEnd hook that fails or outlasts its budget does not keep the next session from starting
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher | form   | arguments   | exit code   | stderr   | timeout   | sleep   | sigterm   |
      | end   | SessionEnd   | *       | script | <arguments> | <exit code> | <stderr> | <timeout> | <sleep> | <sigterm> |
      | start | SessionStart | *       |        |             |             |          |           |         |           |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user starts a new pi session with the hooks recording
    Then the hooks record these runs:
      | event        | session | reason | source | model  | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd   | first   | clear  |        |        | {project dir} |                 | end       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                            | first                  | first             | 1          | 1                         | {pi pid}   |
      | SessionStart | second  |        | clear  | faux-1 | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-second.env | second                 | second            | 1          | 1                         | {pi pid}   |

    Examples:
      | arguments        | exit code | stderr         | timeout | sleep | sigterm |
      |                  | 1         | cleanup failed |         |       |         |
      |                  |           |                |         | 30    |         |
      |                  |           |                | 60      | 60    |         |
      | ["\|\|", "true"] |           |                |         | 30    |         |
      | ["\|\|", "true"] |           |                |         | 30    | ignore  |

  Scenario: A SessionEnd hook that exits 1 shows its error and does not keep the next session from starting
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher | form   | exit code | stderr         |
      | end   | SessionEnd   | *       | script | 1         | cleanup failed |
      | start | SessionStart | *       |        |           |                |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user starts a new pi session with the hooks recording
    Then the hooks record these runs:
      | event        | session | reason | source | model  | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd   | first   | clear  |        |        | {project dir} |                 | end       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                            | first                  | first             | 1          | 1                         | {pi pid}   |
      | SessionStart | second  |        | clear  | faux-1 | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-second.env | second                 | second            | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                                                |
      | error    | SessionEnd:clear hook error: Failed with non-blocking status code: cleanup failed |

  Scenario: A SessionEnd hook that exits 2 shows its error and does not keep the next session from starting
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher | form   | exit code | stderr         |
      | end   | SessionEnd   | *       | script | 2         | cleanup failed |
      | start | SessionStart | *       |        |           |                |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user starts a new pi session with the hooks recording
    Then the hooks record these runs:
      | event        | session | reason | source | model  | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                            | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd   | first   | clear  |        |        | {project dir} |                 | end       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                                                                            | first                  | first             | 1          | 1                         | {pi pid}   |
      | SessionStart | second  |        | clear  | faux-1 | {project dir} |                 | start     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-second.env | second                 | second            | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                                                |
      | error    | SessionEnd:clear hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/end.sh]: cleanup failed |

  Scenario Outline: A SessionEnd hook that fails or outlasts its budget does not keep pi from exiting after a command in json mode
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event      | matcher | form   | arguments   | exit code   | stderr   | timeout   | sleep   | sigterm   |
      | end  | SessionEnd | *       | script | <arguments> | <exit code> | <stderr> | <timeout> | <sleep> | <sigterm> |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin list" in pi's json mode with the hooks recording
    Then the hooks record these runs:
      | event      | session | reason | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionEnd | first   | other  | {project dir} |                 | end       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

    Examples:
      | arguments        | exit code | stderr         | timeout | sleep | sigterm |
      |                  | 1         | cleanup failed |         |       |         |
      |                  | 2         | cleanup failed |         |       |         |
      |                  |           |                |         | 30    |         |
      |                  |           |                | 60      | 60    |         |
      | ["\|\|", "true"] |           |                |         | 30    |         |
      | ["\|\|", "true"] |           |                |         | 30    | ignore  |

  Scenario: A SessionEnd hook that asks for 60 seconds is stopped before 3 seconds have passed, and a short one finishes
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionEnd": [{
            "hooks": [
              { "type": "command", "command": "sleep 0.5 && printf quick >> ended.txt", "timeout": 60 },
              { "type": "command", "command": "sleep 3 && printf slow >> ended.txt", "timeout": 60 }
            ]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments             |
      |       | bash | {"command":"sleep 4"} |
      | Done. |      |                       |
    When the user starts a new pi session
    When the user prompts "wait"
    Then the model receives these calls:
      | call | role        | text                                 |
      | 1    | user        | wait                                 |
      | 2    | user        | wait                                 |
      | 2    | assistant   | tool call bash {"command":"sleep 4"} |
      | 2    | tool result | bash returned: (no output)           |
    Then the project directory holds the file "ended.txt" with the text "quick"

  Scenario: A SessionEnd hook gets the extra time the user sets
    Given pi runs with the scripted model and the environment variable "CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS" set to "4000"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionEnd": [{
            "hooks": [
              { "type": "command", "command": "printf started > progress.txt; sleep 2; printf finished >> progress.txt", "timeout": 30 }
            ]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command":"cat progress.txt"} |
      | Done. |      |                                |
    When the user starts a new pi session
    When the user prompts "read progress"
    Then the model receives these calls:
      | call | role        | text                                          |
      | 1    | user        | read progress                                 |
      | 2    | user        | read progress                                 |
      | 2    | assistant   | tool call bash {"command":"cat progress.txt"} |
      | 2    | tool result | bash returned: startedfinished                |

  Scenario: A SessionEnd hook that ignores SIGTERM cannot delay the next session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionEnd": [{
            "hooks": [
              { "type": "command", "command": "trap '' TERM; printf started > progress.txt; sleep 4; printf late >> progress.txt", "timeout": 30 }
            ]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command":"cat progress.txt"} |
      | Done. |      |                                |
    When the user starts a new pi session
    When the user prompts "read progress"
    Then the model receives these calls:
      | call | role        | text                                          |
      | 1    | user        | read progress                                 |
      | 2    | user        | read progress                                 |
      | 2    | assistant   | tool call bash {"command":"cat progress.txt"} |
      | 2    | tool result | bash returned: started                        |
