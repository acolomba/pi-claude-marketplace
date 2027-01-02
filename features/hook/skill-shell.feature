Feature: Hook skill shell

  A plugin checks shell commands before they run. A local marketplace supplies
  the plugin and a scripted model records the text it receives.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: A hook receives the hook event name PreSkillShellCommand and matches the shell and filled command
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" described as "Reports status." with this body:
      """
      Status: !`printf $ARGUMENTS`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event                | matcher    | if             |
      | guard  | PreSkillShellCommand | Bash       | Bash(printf *) |
      | wrong  | PreSkillShellCommand | PowerShell |                |
      | skip   | PreSkillShellCommand | Bash       | Bash(ls *)     |
      | before | PreToolUse           | Bash       |                |
      | after  | PostToolUse          | Bash       |                |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/skill:demo-status ready"
    Then the hooks record these runs:
      | event                | session | tool name | tool use id  | tool input                 | command name | command source | invoked by | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreSkillShellCommand | first   | Bash      | {tool use 1} | {"command":"printf ready"} | demo:status  | plugin         | user       | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                             |
      | 1    | user | <skill name="demo-status" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status.\n\nStatus: ready\n</skill> |

  Scenario: An allowed rewrite blocks only the original command and never runs its replacement
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "check" described as "Checks the build." with this body:
      """
      First: !`touch original` Other: !`printf kept`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event                | matcher | if            | form   | output                                                                                                                            |
      | guard | PreSkillShellCommand | Bash    | Bash(touch *) | script | {"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"allow","updatedInput":{"command":"touch replacement"}}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/demo:check"
    Then the model receives these calls:
      | call | role | text                                                                                                    |
      | 1    | user | First: [not run: blocked by hook: the hook changed the command, which isn't supported here] Other: kept |
    Then the project has no file "original"
    Then the project has no file "replacement"

  Scenario: A stop on the second shell command prevents both launches
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "check" described as "Checks the build." with this body:
      """
      First: !`touch first` Second: !`touch second`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event                | matcher | if                 | form   | output                                       |
      | guard | PreSkillShellCommand | Bash    | Bash(touch second) | script | {"continue":false,"stopReason":"No writes."} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    When the user runs "/demo:check"
    Then the result has these fields:
      | kind         | usage-error                           |
      | severity     | error                                 |
      | needs reload | false                                 |
      | message      | Operation stopped by hook: No writes. |
      | usage        |                                       |
    Then the project has no file "first"
    Then the project has no file "second"

  Scenario: A shell hook denies a fenced command that the model starts explicitly
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" described as "Reports progress." with this body:
      """
      Report:
      ```!
      echo ' !`touch nested`'
      ```
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event                | matcher | if           | form   | output                                                                                                                             |
      | guard | PreSkillShellCommand | Bash    | Bash(echo *) | script | {"hookSpecificOutput":{"hookEventName":"PreSkillShellCommand","permissionDecision":"deny","permissionDecisionReason":"read only"}} |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool               | arguments                 |
      |       | run_plugin_command | {"command":"demo:report"} |
      | Done. |                    |                           |
    When the user prompts "Run the report."
    Then the hooks record these runs:
      | event                | session | tool name | tool use id  | tool input                            | command name | command source | invoked by | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreSkillShellCommand | first   | Bash      | {tool use 1} | {"command":"echo ' !`touch nested`'"} | demo:report  | plugin         | claude     | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role        | text                                                                        |
      | 1    | user        | Run the report.                                                             |
      | 2    | user        | Run the report.                                                             |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:report"}                      |
      | 2    | tool result | run_plugin_command returned: Report:\n[not run: blocked by hook: read only] |
    Then the project has no file "nested"

  Scenario: An exit code of two blocks the embedded command and names the hook plugin
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" described as "Reports progress." with this body:
      """
      Report: !`touch report`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event                | matcher | form   | exit code | stderr |
      | guard | PreSkillShellCommand | Bash    | script | 2         | paused |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/demo:report"
    Then the model receives these calls:
      | call | role | text                                                                                      |
      | 1    | user | Report: [not run: blocked by hook: paused This hook comes from the demo@fixtures plugin.] |
    Then the project has no file "report"

  Scenario: A disabled shell command runs neither the hook nor the command
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" described as "Reports progress." with this body:
      """
      Report: !`touch report`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event                | matcher |
      | guard | PreSkillShellCommand | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given a config in scope project and layer local, with this text:
      """
      {"disableSkillShellExecution":true}
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/demo:report"
    Then the hooks record no runs
    Then the model receives these calls:
      | call | role | text                                                 |
      | 1    | user | Report: [shell command execution disabled by policy] |
    Then the project has no file "report"

  Scenario: A skill's own shell hook becomes active after the first expansion
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      description: Review the changes.
      hooks:
        PreSkillShellCommand:
          - matcher: Bash
            hooks:
              - type: command
                command: "echo later >&2; exit 2"
      ---

      Review: !`printf now`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
      | Done. |
    When the user prompts "/demo:review"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                           |
      | 1    | user | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nReview: now\n</skill> |
    When the user prompts "/demo:review"
    Then the model receives these calls:
      | call | role      | text                                                                                                                                                                                                                                                                         |
      | 2    | user      | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nReview: now\n</skill>                               |
      | 2    | assistant | Done.                                                                                                                                                                                                                                                                        |
      | 2    | user      | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nReview: [not run: blocked by hook: later]\n</skill> |
