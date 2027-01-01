Feature: Hook disable all hooks

  The disableAllHooks setting stops installed hooks and those a skill adds when it starts.
  A scripted model calls Bash and local hook scripts record each run.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name         | event      | matcher |
      | plugin-guard | PreToolUse | Bash    |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with these hooks, each recording its runs:
      | name        | event      | matcher |
      | skill-guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given a config in scope user and layer local, with this text:
      """
      {"disableAllHooks":true}
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                  |
      |       | bash | {"command":"touch marker"} |
      | Done. |      |                            |

  Scenario: A user setting stops installed and skill hooks while Bash still runs
    When the user prompts "/skill:demo-guard"
    Then the hooks record no runs
    Then the project file "marker" has the text "" after a tool hook

  Scenario Outline: Hooks run again after the user <change>
    Given a config in scope <scope> and layer <layer>, with this text:
      """
      <config>
      """
    Given the user has reloaded pi
    When the user prompts "/skill:demo-guard"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                 | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"touch marker"} | {project dir} |                 | plugin-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"touch marker"} | {project dir} |                 | skill-guard  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo |                                                            | first                  | first             | 1          | 1                         | {pi pid}   |

    Examples:
      | change                              | scope   | layer | config                    |
      | removes the setting                 | user    | local | {}                        |
      | overrides it in the project         | project | base  | {"disableAllHooks":false} |
      | overrides it locally in the project | project | local | {"disableAllHooks":false} |
