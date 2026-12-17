Feature: Skill fork

  A typed skill whose frontmatter says context fork runs its body in a pi-subagents child, and the
  child's result reaches the conversation under the typed line. A scripted model stands in for a
  real one, and a local marketplace for a published one.

  Scenario: A typed skill that forks with background false runs its body in a pi-subagents child and puts the result in the conversation
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                 |
      | The notes are short.  |
      | They need no summary. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                       |
      | 2    | user | /skill:demo-fork\n\nThe notes are short.   |
      | 2    | user | And then?                                  |

  Scenario: A typed skill that forks runs in the session with a notice when pi-subagents is not loaded
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      background: false
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user prompts "/skill:demo-fork"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-fork" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork.\n\nSummarize the notes.\n</skill> |
    Then the turn reports this warning diagnostic:
      | header | The skill /skill:demo-fork ran in this session, not in a child. |
      | line   | pi-subagents did not answer.                                    |

  Scenario: A typed skill that forks waits in pi's json mode and puts its result in a message event
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fork" with this skill file:
      """
      ---
      name: fork
      description: Summarizes the notes.
      context: fork
      ---

      Summarize the notes.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply                |
      | The notes are short. |
    When the user types "/skill:demo-fork" in pi's json mode with pi-subagents
    Then the json output holds one fork result message with this content:
      """
      /skill:demo-fork

      The notes are short.
      """
    Then the model receives these calls:
      | call | role | text                                                                                                                        |
      | 1    | user | task Base directory for this skill: {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fork\n\nSummarize the notes. |
