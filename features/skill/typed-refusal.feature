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

  Scenario: A skill that the user may not type runs no UserPromptSubmit or UserPromptExpansion hook when typed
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
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event               | matcher |
      | submit | UserPromptSubmit    |         |
      | expand | UserPromptExpansion |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """
    Then the hooks record no runs

  Scenario: A skill that the user may not type changes neither the model nor the thinking level when typed
    Given pi runs with a scripted model that reasons and the extra model "claude-haiku-5-5" that lacks the thinking level "high"
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      model: haiku
      effort: high
      user-invocable: false
      ---

      Do the quiet work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the user has set the thinking level "low"
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """
    Then the session holds no entry of the type "claude-run-settings"
    Then pi's model is "faux/faux-1"
    Then pi's thinking level is "low"

  Scenario: A skill that the user may not type runs no shell command of its body when typed
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      ---

      Status: !`touch quiet-ran`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """
    Then the project has no file "quiet-ran" after the refusal

  Scenario: A skill that the user may not type starts no fork when typed
    Given pi runs with the scripted model and a stand-in for pi-subagents' launches
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      context: fork
      user-invocable: false
      ---

      Do the quiet work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """

  Scenario Outline: A skill whose user-invocable value is <what> is refused when the user types it
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: <value>
      ---

      Do the quiet work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """

    Examples:
      | what               | value   |
      | false              | false   |
      | no                 | no      |
      | the string "false" | "false" |
      | 0                  | 0       |
      | an empty value     |         |

  Scenario: A skill that the user may not type is refused when typed after its scope's installation record became one of another generation (GEN-02)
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
    Given the installation record of the project scope is rewritten with a schema version this release does not read
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """

  Scenario Outline: A skill whose user-invocable value is <what> still runs when the user types it
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: <value>
      ---

      Do the quiet work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply             |
      | The work is done. |
    When the user prompts "/skill:demo-quiet"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                 |
      | 1    | user | <skill name="demo-quiet" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-quiet/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-quiet.\n\nDo the quiet work.\n</skill> |

    Examples:
      | what     | value |
      | true     | true  |
      | yes      | yes   |
      | on       | on    |
      | 1        | 1     |
      | TRUE     | TRUE  |
