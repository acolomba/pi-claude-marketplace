Feature: Skill listing budget

  A scripted model records the skill descriptions it gets from Pi.
  The installed skills come from a local marketplace.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Say hello.
      """

  Scenario: The description cap shortens a long skill and marketplace skills ignore skillOverrides
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope user and layer local, with this text:
      """
      {
        "skillListingMaxDescChars": 22,
        "skillOverrides": { "demo:greet": "off", "demo-skill": "name-only", "demo:skill": "name-only" }
      }
      """
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description              |
      | /skill:demo-greet | Greets a person by name. |
      | /skill:demo-skill | A skill of demo 1.0.0.   |
    When the user prompts "Hello."
    Then the model call 1 lists these skills in its system prompt:
      | name       | description            | location                                                                     |
      | demo-greet | Greets a person by nam | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md |
      | demo-skill | A skill of demo 1.0.0. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |

  Scenario: A small fraction of the context leaves every skill name and location
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given a config in scope project and layer local, with this text:
      """
      { "skillListingBudgetFraction": 0.000001 }
      """
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "Hello."
    Then the model call 1 lists these skills in its system prompt:
      | name       | description | location                                                                     |
      | demo-greet |             | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md |
      | demo-skill |             | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |

  Scenario: A fixed character budget takes precedence over the context fraction
    Given pi runs with the scripted model and the environment variable "SLASH_COMMAND_TOOL_CHAR_BUDGET" set to "1"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given a config in scope project and layer local, with this text:
      """
      { "skillListingBudgetFraction": 1 }
      """
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "Hello."
    Then the model call 1 lists these skills in its system prompt:
      | name       | description | location                                                                     |
      | demo-greet |             | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md |
      | demo-skill |             | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |

  Scenario: A skill the user invoked keeps its description ahead of an unused skill
    Given pi runs with the scripted model and the environment variable "SLASH_COMMAND_TOOL_CHAR_BUDGET" set to "1300"
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "demo-skill" with this skill file:
      """
      ---
      name: demo-skill
      description: >-
        Compare these XML records to a customer report.
        <customer id="1" country="AU" first="A" last="B" status="active" />
        <customer id="2" country="BE" first="C" last="D" status="active" />
        <customer id="3" country="CA" first="E" last="F" status="closed" />
        <customer id="4" country="DE" first="G" last="H" status="active" />
        <customer id="5" country="ES" first="I" last="J" status="closed" />
        <customer id="6" country="FR" first="K" last="L" status="active" />
        <customer id="7" country="GB" first="M" last="N" status="closed" />
        <customer id="8" country="HU" first="O" last="P" status="active" />
        <customer id="9" country="IN" first="Q" last="R" status="closed" />
        <customer id="10" country="JP" first="S" last="T" status="active" />
        <customer id="11" country="KR" first="U" last="V" status="closed" />
      ---

      Report changed records.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply   |
      | Hello.  |
      | Noted.  |
    Given the user has prompted "/skill:demo-greet"
    When the user prompts "Thanks."
    Then the model call 2 lists these skills in its system prompt:
      | name       | description              | location                                                                     |
      | demo-greet | Greets a person by name. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md |
      | demo-skill |                          | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |
