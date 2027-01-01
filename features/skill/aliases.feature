Feature: Skill aliases

  Protects the names a user can type for a bridged skill: Claude Code's names for it, over
  RPC and in the terminal UI. A local marketplace stands in for a published one, and a
  scripted model for a real one.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario Outline: Each name Claude Code gives a skill sends it to the model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "<typed name> Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                 |
      | 1    | user | <skill name="demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy.\n\nReview the change.\n\nARGUMENTS: Ada\n</skill> |

    Examples:
      | typed name   |
      | /demo:review |
      | /demo:fancy  |
      | /fancy       |

  Scenario: A bare frontmatter name two skills share goes to the first skill
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "dupe-a" with this skill file:
      """
      ---
      name: same
      description: The first skill named same.
      ---

      First skill body.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "dupe-b" with this skill file:
      """
      ---
      name: same
      description: The second skill named same.
      ---

      Second skill body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/same Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                             |
      | 1    | user | <skill name="demo-same" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-same/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-same.\n\nFirst skill body.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: A plugin-qualified frontmatter name two skills share goes to the first skill
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "dupe-a" with this skill file:
      """
      ---
      name: same
      description: The first skill named same.
      ---

      First skill body.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "dupe-b" with this skill file:
      """
      ---
      name: same
      description: The second skill named same.
      ---

      Second skill body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:same Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                             |
      | 1    | user | <skill name="demo-same" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-same/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-same.\n\nFirst skill body.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: A skill no longer answers to the name its plugin prefix was cut from
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "demo-tool" described as "Runs the tool." with this body:
      """
      Run the tool.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:tool Ada"
    Then the model receives these calls:
      | call | role | text           |
      | 1    | user | /demo:tool Ada |

  Scenario: A skill whose staged file holds no stored names gets no alias (RMV-04)
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the staged skill "demo-greet" of the project scope holds no stored names
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:greet Ada"
    Then the model receives these calls:
      | call | role | text            |
      | 1    | user | /demo:greet Ada |

  Scenario: A skill answers to its plugin and directory name
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "demo-tool" described as "Runs the tool." with this body:
      """
      Run the tool.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:demo-tool Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                         |
      | 1    | user | <skill name="demo-tool" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-tool/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-tool.\n\nRun the tool.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: A frontmatter name a command of the plugin has leaves the name to the command
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: clash
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "commands/clash.md" with this text:
      """
      ---
      description: Clash command
      ---

      COMMAND CLASH BODY
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply      |
      | Clash ran. |
    When the user prompts "/demo:clash"
    Then the model receives these calls:
      | call | role | text               |
      | 1    | user | COMMAND CLASH BODY |

  Scenario: A name no skill claims reaches the model as typed
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:nothing Ada"
    Then the model receives these calls:
      | call | role | text              |
      | 1    | user | /demo:nothing Ada |

  Scenario: A disabled plugin's skill alias reaches the model as typed
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/demo:greet Ada"
    Then the model receives these calls:
      | call | role | text            |
      | 1    | user | /demo:greet Ada |

  Scenario: Enabling the plugin again restores its skill alias
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has run "/claude:plugin enable demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/demo:greet Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-greet" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet.\n\nGreet the person named in the arguments.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: Completing a skill alias in the terminal sends the skill to the model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user completes the skill alias "/demo:fa" in the terminal and sends it with "Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                 |
      | 1    | user | <skill name="demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fancy.\n\nReview the change.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: Pi's terminal menu shows a skill alias with its argument hint and its description (PG-SKILL-11)
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      argument-hint: <change>
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/demo:fa" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command    | argument hint | description       |
      | demo:fancy | <change>      | Reviews a change. |

  Scenario: Pi's terminal menu lists a plugin's skills by their aliases, not by pi's names, before the user types a colon
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "commands/deploy.md" with this text:
      """
      ---
      description: Deploys the app.
      ---

      Deploys the app.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/demo" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command         | argument hint | description            |
      | demo:deploy     |               | Deploys the app.       |
      | demo:review     |               | Reviews a change.      |
      | demo:fancy      |               | Reviews a change.      |
      | demo:demo-skill |               | A skill of demo 1.0.0. |
      | demo-skill      |               | A skill of demo 1.0.0. |

  Scenario: Pi's terminal menu offers a skill's bare alias
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Reviews a change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/fanc" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command    | argument hint | description       |
      | demo:fancy |               | Reviews a change. |
      | fancy      |               | Reviews a change. |

  Scenario: Pi's terminal menu puts an alias that the user types in full first
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "alpha" with this skill file:
      """
      ---
      name: fancy-tools
      description: Lists the tools.
      ---

      Lists the tools.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "beta" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Reviews a change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "commands/fancy-list.md" with this text:
      """
      ---
      description: Lists the fancy things.
      ---

      Lists the fancy things.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/demo:fancy" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command          | argument hint | description             |
      | demo:fancy       |               | Reviews a change.       |
      | demo:fancy-list  |               | Lists the fancy things. |
      | demo:fancy-tools |               | Lists the tools.        |

  Scenario: Pi's terminal menu shows a skill's bracketed argument hint without its brackets (PG-SKILL-11)
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      argument-hint: [change]
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/demo:fa" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command    | argument hint | description       |
      | demo:fancy | change        | Reviews a change. |

  Scenario: Pi's terminal menu leaves out the alias of a skill the user may not type
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      ---

      Do the quiet work.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quick" with this skill file:
      """
      ---
      name: quick
      description: Works fast.
      ---

      Do the quick work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/demo:qu" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command    | argument hint | description |
      | demo:quick |               | Works fast. |

  Scenario: The skill alias menu shows the description and argument hint on one plain line
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: "\u001b[31mReviews\n\u202e  a change."
      argument-hint: "\u001b[32m<change>\n\u202e  now"
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/demo:fa" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command    | argument hint | description       |
      | demo:fancy | <change> now  | Reviews a change. |
  Scenario Outline: A skill answers to the names that its plugin's plugin.json name gives it
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "team:demo", "version": "1.0.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "<typed name> Ada"
    Then the model receives these calls:
      | call | role | text      |
      | 1    | user | <message> |

    Examples:
      | typed name        | message                                                                                                                                                                                                                                                                             |
      | /team:demo:review | <skill name="team-demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-fancy.\n\nReview the change.\n\nARGUMENTS: Ada\n</skill> |
      | /team:demo:fancy  | <skill name="team-demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-fancy.\n\nReview the change.\n\nARGUMENTS: Ada\n</skill> |
      | /fancy            | <skill name="team-demo-fancy" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-fancy/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/team-demo-fancy.\n\nReview the change.\n\nARGUMENTS: Ada\n</skill> |
      | /demo:review      | /demo:review Ada                                                                                                                                                                                                                                                                    |

  Scenario: Pi's terminal menu hides a skill the user may not type after the skill prefix
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quiet" with this skill file:
      """
      ---
      name: quiet
      description: Works in the background.
      user-invocable: false
      ---

      Do the quiet work.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "quick" with this skill file:
      """
      ---
      name: quick
      description: Works fast.
      ---

      Do the quick work.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user types the slash command prefix "/skill:demo-qu" in pi's terminal
    Then pi's terminal menu offers these slash commands:
      | command          | argument hint | description |
      | skill:demo-quick |               | Works fast. |
