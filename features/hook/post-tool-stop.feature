Feature: Hook post tool stop

  A scripted model runs a tool. The plugin ends the turn after the tool returns
  and records each hook so that a user interrupt would show up separately.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: A PostToolUse hook ends the turn without firing Interrupt
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event         | matcher | form   | output                                               |
      | post      | PostToolUse   | Bash    | script | {"continue":false,"stopReason":"inspect the output"} |
      | batch     | PostToolBatch |         | script |                                                      |
      | interrupt | Interrupt     |         | script |                                                      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments              |
      |       | bash | {"command":"echo one"} |
      | Done. |      |                        |
    When the user prompts "run one" and a hook stops the run
    Then the hooks record these runs:
      | event       | session | tool name | tool use id  | duration ms    | tool input             | tool response                                                                                             | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUse | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"echo one"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"one\\n"}],"stdout":"one\\n","stderr":""} | {project dir} |                 | post      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                           |
      | info     | PostToolUse:Bash hook stopped continuation: inspect the output |
    Then the model receives these calls:
      | call | role | text    |
      | 1    | user | run one |
    When the user prompts "continue"
    Then the model receives these calls:
      | call | role        | text                                                           |
      | 2    | user        | run one                                                        |
      | 2    | assistant   | tool call bash {"command":"echo one"}                          |
      | 2    | tool result | bash returned: one\n                                           |
      | 2    | user        | PostToolUse:Bash hook stopped continuation: inspect the output |
      | 2    | assistant   |                                                                |
      | 2    | user        | continue                                                       |

  Scenario: A PostToolUseFailure hook ends the turn without firing Interrupt
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event              | matcher | form   | output                                             |
      | failure   | PostToolUseFailure | Read    | script | {"continue":false,"stopReason":"restore the file"} |
      | batch     | PostToolBatch      |         | script |                                                    |
      | interrupt | Interrupt          |         | script |                                                    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments              |
      |       | read | {"path":"missing.txt"} |
    When the user prompts "read notes" and a hook stops the run
    Then the hooks record these runs:
      | event              | session | tool name | tool use id  | duration ms    | tool input                                | error                                                                 | is interrupt | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUseFailure | first   | Read      | {tool use 1} | {milliseconds} | {"file_path":"{project dir}/missing.txt"} | ENOENT: no such file or directory, access '{project dir}/missing.txt' | false        | {project dir} |                 | failure   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                                |
      | info     | PostToolUseFailure:Read hook stopped continuation: restore the file |
    Then the model receives these calls:
      | call | role | text       |
      | 1    | user | read notes |
