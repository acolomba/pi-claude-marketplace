Feature: Skill frontmatter

  Each frontmatter field of a bridged skill either behaves in Pi as in Claude Code or is reported
  as a recorded divergence. A local marketplace and a scripted model stand in for published and real ones.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |

  Scenario: Installing a skill that sets fields pi cannot honor reports them
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews a change.
      paths: src/**
      effort: high
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                          |
      | cascade    | info     | true         |                                                                     |                                |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [review] dropped fields: paths |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a skill whose effort pi does not know reports the value
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews a change.
      effort: turbo
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                         |
      | cascade    | info     | true         |                                                                     |                                                                               |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [review] unknown effort value "turbo" -- the session's thinking level applies |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a skill whose effort holds a control or bidi character shows each one by its code point
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews a change.
      effort: "turbo\x9b2J\u202eobrut"
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                                                 |
      | cascade    | info     | true         |                                                                     |                                                                                                       |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [review] unknown effort value "turbo\\u{9B}2J\\u{202E}obrut" -- the session's thinking level applies |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a skill whose effort holds an address with a long password shows no part of the password
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews a change.
      effort: https://reader:fixture-fixture-fixture-fixture-fixture-fixture-fixture-fixture-end@host.example
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                                                 |
      | cascade    | info     | true         |                                                                     |                                                                                                       |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [review] unknown effort value "https://***@host.example" -- the session's thinking level applies |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A skill that sets every field pi cannot honor reports them in its frontmatter order
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "audit" with this skill file:
      """
      ---
      name: audit
      description: Audits a change.
      paths: src/**
      hooks: {}
      background: true
      context: fork
      agent: reviewer
      effort: high
      model: opus
      disallowed-tools: Bash
      ---

      Audit the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | summary                             | header                                                              | lines                         |
      | cascade    | warning  | true         | A plugin operation needs attention. |                                                                     |                               |
      | diagnostic | warning  | false        |                                     | Plugin "demo" [project] installed; 1 declared component has a note. | [audit] dropped fields: paths |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |

  Scenario: A skill that sets only fields pi honors or that have their own decision reports no dropped field
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "tidy" with this skill file:
      """
      ---
      name: tidy
      description: Tidies a change.
      allowed-tools: Read
      effort: high
      disallowed-tools: Bash
      arguments: target
      shell: bash
      user-invocable: false
      ---

      Tidy the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a skill whose block-scalar description holds an indented rule line installs it
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: |
        Part one.
        ---
        Part two.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario Outline: Installing a skill whose block-scalar description holds an indented rule line before another key installs it
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      <first line>
      description: |
        Part one.
        ---
        Part two.
      <following line>
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

    Examples:
      | first line   | following line                   |
      | name: review | when_to_use: Use it for reviews. |
      | license: MIT | name: review                     |
      | name: review | audience: Use this: carefully    |

  Scenario Outline: Installing a skill whose frontmatter spells this extension's own key differently installs it
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews a change.
      <key and colon> set by the author
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

    Examples:
      | key and colon            |
      | "pi-claude-marketplace": |
      | 'pi-claude-marketplace': |
      | pi-claude-marketplace :  |

  Scenario Outline: Installing a skill whose frontmatter spells its name or description key differently installs it
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      <name line>
      <description line>
      when_to_use: Use it for reviews.
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

    Examples:
      | name line      | description line                 |
      | "name": review | description: Reviews a change.   |
      | name : review  | description: Reviews a change.   |
      | name: review   | "description": Reviews a change. |
      | name: review   | description : Reviews a change.  |

  Scenario: Installing a skill whose frontmatter holds its name in one flow mapping with other keys fails and names the skill
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      {name: review, description: Reviews a change., disable-model-invocation: true}
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons | scope   | version | cause chain                                                                                                                                                             | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed |         | project | 1.0.0   | The frontmatter of the skill "review" holds "name" on line 2 in one node with other keys (name, description, disable-model-invocation); write each key on its own line. | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: A skill that disables model invocation stays listed
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "hidden" with this skill file:
      """
      ---
      name: hidden
      description: Runs only when the user asks.
      disable-model-invocation: true
      ---

      Run the hidden check.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command            | description                   |
      | /skill:demo-greet  | Greets a person by name.      |
      | /skill:demo-hidden | Runs only when the user asks. |
      | /skill:demo-skill  | A skill of demo 1.0.0.        |

  Scenario: A skill that disables model invocation runs on its slash command and is left out of the model's skill list
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "hidden" with this skill file:
      """
      ---
      name: hidden
      description: Runs only when the user asks.
      disable-model-invocation: true
      ---

      Run the hidden check.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply             |
      | The check passed. |
    When the user prompts "/skill:demo-hidden"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                     |
      | 1    | user | <skill name="demo-hidden" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-hidden/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-hidden.\n\nRun the hidden check.\n</skill> |
    Then the model call 1 lists these skills in its system prompt:
      | name       | description              | location                                                                     |
      | demo-greet | Greets a person by name. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md |
      | demo-skill | A skill of demo 1.0.0.   | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |

  Scenario: A skill that is not user-invocable stays in pi's own list of skills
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
    When the user reloads pi
    Then the session offers these skills:
      | command           | description              |
      | /skill:demo-quiet | Works in the background. |
      | /skill:demo-skill | A skill of demo 1.0.0.   |

  Scenario: A skill that is not user-invocable is refused when the user types it, and the next model call holds the refusal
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
      | reply             |
      | The work is done. |
    When the user prompts "/skill:demo-quiet"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /skill:demo-quiet

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you.
      """
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                                                                                                                          |
      | 1    | user | /skill:demo-quiet\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "skill:demo-quiet" skill for you. |
      | 1    | user | And then?                                                                                                                                     |

  Scenario: A skill is listed under the name of its frontmatter, not under the name of its folder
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
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-fancy | Reviews a change.      |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: The first of two skills that share a frontmatter name takes it, and the second keeps the name of its folder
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
    When the user reloads pi
    Then the session offers these skills:
      | command            | description                  |
      | /skill:demo-dupe-b | The second skill named same. |
      | /skill:demo-same   | The first skill named same.  |
      | /skill:demo-skill  | A skill of demo 1.0.0.       |

  Scenario: A skill keeps the name of its folder when its frontmatter name is the folder of another skill
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "draft" with this skill file:
      """
      ---
      name: review
      description: Drafts a review.
      ---

      Draft the review.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews a change." with this body:
      """
      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session offers these skills:
      | command            | description            |
      | /skill:demo-draft  | Drafts a review.       |
      | /skill:demo-review | Reviews a change.      |
      | /skill:demo-skill  | A skill of demo 1.0.0. |

  Scenario: A skill that names a sibling skill by its folder sends the model the name of the sibling's frontmatter
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: fancy
      description: Reviews a change.
      ---

      Review the change.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "ship" described as "Ships a change." with this body:
      """
      Run demo:review, then ship the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply             |
      | The work is done. |
    When the user prompts "/skill:demo-ship"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                      |
      | 1    | user | <skill name="demo-ship" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-ship/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-ship.\n\nRun /skill:demo-fancy, then ship the change.\n</skill> |

  Scenario: A skill whose hooks name events that do not run from a skill installs with a note naming them
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "watch" with these hooks, each recording its runs:
      | name    | event        | matcher |
      | before  | PreToolUse   | Bash    |
      | notice  | Notification |         |
      | unknown | FooEvent     |         |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                 |
      | cascade    | info     | true         |                                                                     |                                                                       |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [watch] hooks: Notification, "FooEvent" hooks do not run from a skill |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A skill whose hooks value is not a mapping installs with a note giving the reason
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "watch" with this skill file:
      """
      ---
      name: watch
      description: Watches the change.
      hooks: run-checks.sh
      ---

      Watch the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                         |
      | cascade    | info     | true         |                                                                     |                               |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [watch] hooks: must be object |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a skill whose disallowed-tools holds an entry that is not text reports that it limits nothing (D-RG5-04)
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" with this skill file:
      """
      ---
      name: review
      description: Reviews a change.
      disallowed-tools:
        - Bash(rm -rf: x)
        - Write
      ---

      Review the change.
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                                  |
      | cascade    | info     | true         |                                                                     |                                                                        |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | [review] unknown disallowed-tools value a mapping -- it limits no tool |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A skill whose frontmatter does not parse sends its body when typed and is left out of the model's skill list
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "repair" with this skill file:
      """
      ---
      name: fix
      description: 'one' two
      disallowed-tools: Write
      ---

      Repair the build.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     |
      | Repaired. |
    When the user prompts "/demo:repair"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                 |
      | 1    | user | <skill name="demo-repair" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-repair/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-repair.\n\nRepair the build.\n</skill> |
    Then the model call 1 lists these skills in its system prompt:
      | name       | description            | location                                                                     |
      | demo-skill | A skill of demo 1.0.0. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |

  Scenario: A skill that disables model invocation with yes stays out of the model's list
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "manual" with this skill file:
      """
      ---
      name: manual
      description: Runs by hand.
      disable-model-invocation: yes
      ---

      Run by hand.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Ready. |
    When the user prompts "List skills."
    Then the model call 1 lists these skills in its system prompt:
      | name       | description            | location                                                                     |
      | demo-skill | A skill of demo 1.0.0. | {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-skill/SKILL.md |

  Scenario: Installing a skill with more than 64 kb of frontmatter names the skipped file
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "huge" with a description of 65536 bytes
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind       | severity | needs reload | header                                                              | lines                                                        |
      | cascade    | info     | true         |                                                                     |                                                              |
      | diagnostic | warning  | false        | Plugin "demo" [project] installed; 1 declared component has a note. | Skipped "huge/SKILL.md" because its frontmatter exceeds 64 KB. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
