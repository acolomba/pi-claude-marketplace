Feature: Slash command model runs

  Protects how the model runs a bridged command on its own, as Claude Code's Skill tool does: a tool
  lists the described commands and returns a command's filled body without running its context
  commands. A local marketplace and a scripted model stand in for published and real ones.

  Background:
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

      Deploy $ARGUMENTS now. Status: !`printf ran`
      """

  Scenario: The model is offered a tool that lists the described commands
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "advise" with this command file:
      """
      ---
      when_to_use: Use when the user asks for advice.
      ---

      Give advice.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "plain" with this command file:
      """
      Plain body.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "manual" with this command file:
      """
      ---
      description: Runs by hand only.
      disable-model-invocation: true
      ---

      Manual body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |
    Then the model call 1 is offered the tool "run_plugin_command" with this description:
      """
      Run a slash command of an installed Claude Code plugin when the user's request matches it. The result is the command's instructions with the arguments filled in. Follow them as if the user had typed the command. Its !`command` lines are not run.

      The following commands are available:
      - demo:advise: Give advice. - Use when the user asks for advice.
      - demo:deploy: Deploys the branch.
      """

  Scenario: The model runs a command through the tool and gets its filled body with its context command not run
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool               | arguments                                     |
      |           | run_plugin_command | {"command":"demo:deploy","args":"production"} |
      | Deployed. |                    |                                               |
    When the user prompts "Deploy to production."
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | Deploy to production.                                                      |
      | 2    | user        | Deploy to production.                                                      |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:deploy","args":"production"} |
      | 2    | tool result | run_plugin_command returned: Deploy production now. Status: !`printf ran`  |

  Scenario: The model gets the project directory of a user-scope command through the tool (PG-CORE-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "where" with this command file:
      """
      ---
      description: Reports the project.
      ---

      project ${CLAUDE_PROJECT_DIR}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool               | arguments                |
      |        | run_plugin_command | {"command":"demo:where"} |
      | Noted. |                    |                          |
    When the user prompts "Where is the project?"
    Then the model receives these calls:
      | call | role        | text                                                  |
      | 1    | user        | Where is the project?                                 |
      | 2    | user        | Where is the project?                                 |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:where"} |
      | 2    | tool result | run_plugin_command returned: project {project dir}    |

  Scenario: The tool refuses a command that only the user may run
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "manual" with this command file:
      """
      ---
      description: Runs by hand only.
      disable-model-invocation: true
      ---

      Manual body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                 |
      |          | run_plugin_command | {"command":"demo:manual"} |
      | Refused. |                    |                           |
    When the user prompts "Run the manual command."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                   |
      | 1    | user        | Run the manual command.                                                                                                                                                                                                                                                                                                |
      | 2    | user        | Run the manual command.                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:manual"}                                                                                                                                                                                                                                                                 |
      | 2    | tool result | run_plugin_command failed: Command demo:manual cannot be used with run_plugin_command due to disable-model-invocation. Ask the user to run /demo:manual themselves; it cannot be invoked via run_plugin_command. Do not replicate this command's workflow by other means; it is reserved for explicit user invocation. |

  Scenario: A new session after the plugin's commands are gone no longer offers the tool
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Again. |
    Given the user has prompted "hello"
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project"
    Given the user has started a new pi session
    When the user prompts "hello again"
    Then the model receives these calls:
      | call | role | text        |
      | 2    | user | hello again |
    Then the model call 2 is not offered the tool "run_plugin_command"

  Scenario: A command that the user may not type is refused when typed and runs through run_plugin_command
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "hidden" with this command file:
      """
      ---
      description: Runs the hidden check.
      user-invocable: false
      ---

      Run the hidden check.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool               | arguments                 |
      |       | run_plugin_command | {"command":"demo:hidden"} |
      | Done. |                    |                           |
    When the user prompts "/demo:hidden"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /demo:hidden

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:hidden" skill for you.
      """
    When the user prompts "Run the hidden check for me."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                |
      | 1    | user        | /demo:hidden\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:hidden" skill for you. |
      | 1    | user        | Run the hidden check for me.                                                                                                        |
      | 2    | user        | /demo:hidden\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:hidden" skill for you. |
      | 2    | user        | Run the hidden check for me.                                                                                                        |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:hidden"}                                                                              |
      | 2    | tool result | run_plugin_command returned: Run the hidden check.                                                                                  |

  Scenario: A command that neither the user nor the model may start is refused when typed and refused by run_plugin_command
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "locked" with this command file:
      """
      ---
      description: Runs for nobody.
      user-invocable: false
      disable-model-invocation: true
      ---

      Locked body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                 |
      |          | run_plugin_command | {"command":"demo:locked"} |
      | Refused. |                    |                           |
    When the user prompts "/demo:locked"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /demo:locked

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:locked" skill for you.
      """
    When the user prompts "Run the locked command."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                   |
      | 1    | user        | /demo:locked\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:locked" skill for you.                                                                                                                                                                                    |
      | 1    | user        | Run the locked command.                                                                                                                                                                                                                                                                                                |
      | 2    | user        | /demo:locked\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:locked" skill for you.                                                                                                                                                                                    |
      | 2    | user        | Run the locked command.                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:locked"}                                                                                                                                                                                                                                                                 |
      | 2    | tool result | run_plugin_command failed: Command demo:locked cannot be used with run_plugin_command due to disable-model-invocation. Ask the user to run /demo:locked themselves; it cannot be invoked via run_plugin_command. Do not replicate this command's workflow by other means; it is reserved for explicit user invocation. |
