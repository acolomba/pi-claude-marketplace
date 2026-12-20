Feature: Plugin shared scope roots invocation

  When this project's .pi folder is the Pi agent folder, the store's skills and commands are the
  user's, so they run under either trust decision (ISO-01, ISO-04). A local marketplace and a
  scripted model stand in for published and real ones.

  Background:
    Given the project holds a pi settings file
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" with this skill file:
      """
      ---
      name: fancy
      description: Reports the status.
      ---

      Status: !`printf ran`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "check" with this command file:
      """
      ---
      name: probe
      description: Checks the status.
      ---

      Check: !`printf command-ran`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"

  Scenario: A shared store's skill runs its context command in a project pi does not trust (ISO-04)
    Given pi runs with the scripted model and its agent folder at this project's .pi folder, in an untrusted project
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-fancy"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                        |
      | 1    | user | <skill name="demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy.\n\nStatus: ran\n</skill> |

  Scenario: A shared store's skill runs its context command in a project pi trusts (ISO-04)
    Given pi runs with the scripted model and its agent folder at this project's .pi folder, trusting the project
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-fancy"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                        |
      | 1    | user | <skill name="demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy.\n\nStatus: ran\n</skill> |

  Scenario: A shared store's slash command runs its context command in a project pi does not trust (ISO-04)
    Given pi runs with the scripted model and its agent folder at this project's .pi folder, in an untrusted project
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:check"
    Then the model receives these calls:
      | call | role | text               |
      | 1    | user | Check: command-ran |
