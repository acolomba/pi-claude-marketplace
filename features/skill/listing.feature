Feature: Skill listing

  A reload lists each bridged skill under its generated name with the
  description Pi reads from its installed file. A local marketplace stands in for a published one.

  Scenario: A reload lists a bridged skill under its generated name with its description
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description              |
      | /skill:demo-greet | Greets a person by name. |
      | /skill:demo-skill | A skill of demo 1.0.0.   |

  Scenario: A skill without a description is listed with the first line of its body
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "brief" with this skill file:
      """
      ---
      name: brief
      ---

      First line of the brief.
      Second line of the same paragraph.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description              |
      | /skill:demo-brief | First line of the brief. |
      | /skill:demo-skill | A skill of demo 1.0.0.   |

  Scenario Outline: A skill without a description is listed with Claude Code's fallback for its body
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "<dir>" with this skill file:
      """
      ---
      name: <dir>
      ---

      <body>
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-<dir> | <listed description>   |
      | /skill:demo-skill | A skill of demo 1.0.0. |

    Examples:
      | dir     | body                                                                                                  | listed description                                                                                    |
      | heading | # Review a change                                                                                     | Review a change                                                                                       |
      | exact   | Reviews the open change, reads every file it touches, and reports each problem it finds to its owner  | Reviews the open change, reads every file it touches, and reports each problem it finds to its owner  |
      | long    | Reviews the open change, reads every file it touches, and reports each problem it finds to its owners | Reviews the open change, reads every file it touches, and reports each problem it finds to its ow... |
      | empty   |                                                                                                       | Plugin skill                                                                                          |

  Scenario: A skill's when_to_use follows its fallback description in the listing
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" with this skill file:
      """
      ---
      name: greet
      when_to_use: Use it when greeting.
      ---

      Greets.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description                   |
      | /skill:demo-greet | Greets. Use it when greeting. |
      | /skill:demo-skill | A skill of demo 1.0.0.        |

  Scenario: A skill two folders below skills/ is not found
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/greet/SKILL.md" with this text:
      """
      ---
      name: greet
      description: Greets a person by name.
      ---

      Greet the person.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/people/farewell/SKILL.md" with this text:
      """
      ---
      name: farewell
      description: Says goodbye to a person by name.
      ---

      Say goodbye to the person.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description              |
      | /skill:demo-greet | Greets a person by name. |
      | /skill:demo-skill | A skill of demo 1.0.0.   |

  Scenario: Pi lists complete marketplace skill descriptions despite Claude Code budgets and overrides
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Say hello.
      """
    Given pi runs with the scripted model and the environment variable "SLASH_COMMAND_TOOL_CHAR_BUDGET" set to "1"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope user and layer local, with this text:
      """
      {
        "skillListingMaxDescChars": 1,
        "skillListingBudgetFraction": 0.000001,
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
      | name       | description              | location                                                                     |
      | demo-greet | Greets a person by name. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md |
      | demo-skill | A skill of demo 1.0.0.   | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |

  Scenario: Pi names the only skill at the plugin root after the manifest name
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" has the file "plugins/demo/.claude-plugin/plugin.json" at its root with this text:
      """
      {"name":"notes","version":"1.0.0"}
      """
    Given the marketplace "fixtures" has the file "plugins/demo/SKILL.md" at its root with this text:
      """
      ---
      description: Writes notes.
      ---
      Write the notes.
      """
    Given the marketplace "fixtures" publishes this manifest:
      """
      {"name":"fixtures","owner":{"name":"features"},"plugins":[{"name":"demo","source":"./plugins/demo","version":"1.0.0"}]}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command      | description   |
      | /skill:notes | Writes notes. |

  Scenario: Pi offers a linked skill from the same marketplace
    Given the marketplace "fixtures" is published as a url source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" has the file "shared/guide/SKILL.md" at its root with this text:
      """
      ---
      description: Lists the rules.
      ---
      List the rules.
      """
    Given the marketplace "fixtures" has a link at "plugins/demo/skills/rules" to "../../../shared/guide"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-rules | Lists the rules.       |
      | /skill:demo-skill | A skill of demo 1.0.0. |
