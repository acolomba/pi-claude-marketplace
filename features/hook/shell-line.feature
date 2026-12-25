Feature: Hook shell line

  As in Claude Code, a shell line that the user types with ! in Pi's terminal
  runs no hook, so a guard that blocks the model's Bash calls does not stop it.
  Script hooks that record each run, and a scripted model, stand in for the real ones.

  Scenario: A shell line that the user types with ! runs no hook
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event               | matcher | form   | exit code | stderr            |
      | prompt    | UserPromptSubmit    |         | script |           |                   |
      | expansion | UserPromptExpansion |         | script |           |                   |
      | guard     | PreToolUse          | Bash    | script | 2         | blocked by policy |
      | after     | PostToolUse         |         | script |           |                   |
      | failure   | PostToolUseFailure  |         | script |           |                   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    Given the user has started pi in the terminal with the scripted model
    When the user types the shell line "!echo typed-$((20 + 22))" in pi's terminal, which shows "typed-42", and then prompts "run the echo"
    Then the hooks record these runs:
      | event            | session | prompt       | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | prompt    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse       | first   |              | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                                                                               |
      | 1    | user        | Ran `echo typed-$((20 + 22))`\n```\ntyped-42\n\n```                                                |
      | 1    | user        | run the echo                                                                                       |
      | 2    | user        | Ran `echo typed-$((20 + 22))`\n```\ntyped-42\n\n```                                                |
      | 2    | user        | run the echo                                                                                       |
      | 2    | assistant   | tool call bash {"command":"echo from-model"}                                                       |
      | 2    | tool result | bash failed: PreToolUse:Bash hook error: [${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: blocked by policy |
