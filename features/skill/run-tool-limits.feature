Feature: Skill run tool limits

  Protects the tools that a typed skill's disallowed-tools frontmatter limits during the run it
  starts: a call of a limited tool is refused, the tool stays offered, and the limit ends with the
  run. A local marketplace and a scripted model stand in for published and real ones.

  Scenario: A skill that limits Write has its write call refused while write stays offered
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                |
      |       | write | {"path":"notes.txt","content":"changed"} |
      | Kept. |       |                                          |
    When the user prompts "/skill:demo-guard"
    Then the model call 2 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                    |
      | tool result | write failed: Permission to use Write has been denied.                                                                                                                                                                                                      |
    Then the model call 2 is offered the tool "write"

  Scenario: The limits of a skill end with its run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "guard" with this skill file:
      """
      ---
      name: guard
      description: Guards the notes.
      disallowed-tools: Write
      ---

      Keep the notes as they are.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool  | arguments                                |
      | Kept.    |       |                                          |
      |          | write | {"path":"notes.txt","content":"changed"} |
      | Written. |       |                                          |
    Given the user has prompted "/skill:demo-guard"
    When the user prompts "Write the notes."
    Then the model call 3 receives these messages:
      | role        | text                                                                                                                                                                                                                                                        |
      | user        | <skill name="demo-guard" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-guard.\n\nKeep the notes as they are.\n</skill> |
      | assistant   | Kept.                                                                                                                                                                                                                                                       |
      | user        | Write the notes.                                                                                                                                                                                                                                            |
      | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                                                                    |
      | tool result | write returned: Successfully wrote to notes.txt                                                                                                                                                                                                             |
