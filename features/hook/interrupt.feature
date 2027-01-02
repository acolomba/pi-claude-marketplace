Feature: Hook interrupt

  A script records the interruption of a command in the terminal. The idle witness waits for the turn to end.

  Scenario: Escape sends the hook event name Interrupt to a user matcher and ignores exit code 2
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher | form   | exit code | async |
      | notice | Interrupt    | user    | script | 2         | true  |
      | skip   | Interrupt    | system  | script | 0         |       |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
    Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "1000"
    Given the idle witness watches pi's terminal
    Given the user has started pi in the terminal with the scripted model
    When the user types "run the slow command" in pi's terminal, presses escape once the running tool has created "tool-running", and waits for the idle witness
    Then the hooks record these runs:
      | event     | session | source | reason | via      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | context window                 | model  |
      | Interrupt | first   | user   | stop   | terminal | {project dir} |                 | notice    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | {"context_window_size":128000} | faux-1 |

  Scenario: Interrupt stops a hook after 30 seconds by default
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event             | matcher | form   | output                                                                                                                       | waits |
      | guard | PreToolUse        | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"please confirm"}} |       |
      | check | PermissionRequest | Bash    | script | {"hookSpecificOutput":{"hookEventName":"PermissionRequest","decision":{"behavior":"deny","interrupt":true}}}                 |       |
      | watch | Interrupt         | system  | script |                                                                                                                              | true  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
    Given the user has started pi in the terminal with the scripted model
    When the user types "run the echo" in pi's terminal and waits for 3 hook runs
    Then the hooks record these runs:
      | event             | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | context window                 | model  | source | reason            |
      | PreToolUse        | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |                                | faux-1 |        |                   |
      | PermissionRequest | first   | Bash      |              | {"command":"echo from-model"} | {project dir} |                 | check     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | {"context_window_size":128000} | faux-1 |        |                   |
      | Interrupt         | first   |           |              |                               | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | {"context_window_size":128000} | faux-1 | system | permission_denied |
    Then the waiting hook "watch" stops after 30 seconds
