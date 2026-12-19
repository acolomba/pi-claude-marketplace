Feature: Skill typed refusal

  Protects Claude Code's refusal of a skill whose frontmatter says the user may not type it,
  under every name the user can type. A local marketplace and a scripted model stand in for
  published and real ones.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario Outline: Typing <typed line> for a skill that the user may not type is refused under the name <typed name>
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      ---

      Do the quiet work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "<typed line>"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /<typed name>

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<typed name>" skill for you.
      """

    Examples:
      | typed line            | typed name       |
      | /skill:demo-quiet a b | skill:demo-quiet |
      | /demo:quiet           | demo:quiet       |
      | /quiet                | quiet            |

  Scenario: In pi's terminal, a skill that the user may not type shows the refusal when typed
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      ---

      Do the quiet work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/skill:demo-quiet" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for
      you.
      """

  Scenario: A skill that the user may not type, typed while a run is open, adds nothing to the run, and the run's next model call holds the refusal
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      ---

      Do the quiet work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                                                                           |
      |       | bash | {"command": "touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"} |
      | Done. |      |                                                                                                                     |
    When the user prompts "Wait for the tool." and types "/skill:demo-quiet" once the running tool has created "tool-running", which pi handles at once
    Then the model receives these calls:
      | call | role        | text                                                                                                                                          |
      | 1    | user        | Wait for the tool.                                                                                                                            |
      | 2    | user        | Wait for the tool.                                                                                                                            |
      | 2    | assistant   | tool call bash {"command":"touch tool-running; i=0; while [ -e tool-running ] && [ $i -lt 200 ]; do sleep 0.1; i=$((i+1)); done"}             |
      | 2    | tool result | bash returned: (no output)                                                                                                                    |
      | 2    | user        | /skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you. |
