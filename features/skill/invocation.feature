Feature: Skill invocation

  Invoking a bridged skill sends the model the skill's body in Pi's skill
  block, with the typed arguments filled in as Claude Code fills them. A
  scripted model stands in for a real one, and a local marketplace for a
  published one.

  Scenario: Invoking a skill sends the model its body in a skill block
    Given pi runs with the scripted model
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
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/skill:demo-greet Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-greet" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet.\n\nGreet the person named in the arguments.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: Invoking a skill with the companions loaded sends the model the same skill block
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-subagents         |
      | pi-mcp-adapter       |
      | pi-dynamic-workflows |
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
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/skill:demo-greet Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-greet" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet.\n\nGreet the person named in the arguments.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: A context command in a skill runs before the model sees the skill
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" described as "Reports the status." with this body:
      """
      Status: !`printf ok`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-status"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                          |
      | 1    | user | <skill name="demo-status" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status.\n\nStatus: ok\n</skill> |

  Scenario: A skill sends its own image alongside the one the user supplied
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" described as "Reports the status." with this body:
      """
      Look @${CLAUDE_PLUGIN_ROOT}/logo.png
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the png image "logo.png"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-status" with a png image
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                          |
      | 1    | user | <skill name="demo-status" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status.\n\nLook @{home}/marketplaces/fixtures/plugins/demo/logo.png\n</skill>\nimage\nimage |
    Then the model receives the user image before the plugin image

  Scenario: A skill receives standard output and errors in write order
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" described as "Reports the status." with this body:
      """
      Status: !`printf a; printf b >&2; printf c`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-status"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                           |
      | 1    | user | <skill name="demo-status" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status.\n\nStatus: abc\n</skill> |

  Scenario: A search with no matches lets the skill start
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" described as "Reports the status." with this body:
      """
      Status: !`grep absent /dev/null`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-status"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-status" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status.\n\nStatus: (Bash completed with no output)\n</skill> |

  Scenario: A context command in a skill does not get the telemetry and token variables that Claude Code removes
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name                       | value              |
      | OTEL_EXPORTER_OTLP_HEADERS | header-of-the-user |
      | CLAUDE_CODE_OAUTH_TOKEN    | login-of-the-user  |
      | REVIEW_LANGUAGE            | french             |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "status" described as "Reports the status." with this body:
      """
      Status: !`echo "[$OTEL_EXPORTER_OTLP_HEADERS] [$CLAUDE_CODE_OAUTH_TOKEN] [$REVIEW_LANGUAGE]"`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "/skill:demo-status"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                      |
      | 1    | user | <skill name="demo-status" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status.\n\nStatus: [] [] [french]\n</skill> |

  Scenario: A failing context command stops the skill and reports Claude Code's message
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "check" described as "Checks the build." with this body:
      """
      Check: !`printf partial; exit 3`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/skill:demo-check"
    Then the result has these fields:
      | kind         | usage-error                                                           |
      | severity     | error                                                                 |
      | needs reload | false                                                                 |
      | message      | Shell command failed for pattern "!`printf partial; exit 3`": partial |
      | usage        |                                                                       |

  Scenario: An argument that starts with an exclamation mark reaches the model escaped and runs nothing
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "echo" described as "Echoes the arguments." with this body:
      """
      Echo: $ARGUMENTS
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts '/skill:demo-echo !`printf pwned`'
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                  |
      | 1    | user | <skill name="demo-echo" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-echo/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-echo.\n\nEcho: \\! `printf pwned`\n</skill> |

  Scenario Outline: Arguments fill a skill's placeholders as Claude Code fills them
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fill" with this skill file:
      """
      ---
      name: fill
      description: Fills its placeholders.
      arguments: [name, place]
      ---

      <body>
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-fill <arguments>"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                    |
      | 1    | user | <skill name="demo-fill" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fill/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fill.\n\n<received>\n</skill> |

    Examples:
      | placeholder   | body                     | arguments      | received                          |
      | named         | Hello $name from $place. | Ada 'New York' | Hello Ada from New York.          |
      | positional    | $0 and $1                | Ada Grace      | Ada and Grace                     |
      | indexed       | Second: $ARGUMENTS[1]    | Ada Grace      | Second: Grace                     |
      | missing index | Third: $2                | Ada Grace      | Third: $2\n\nARGUMENTS: Ada Grace |
      | raw           | All: $ARGUMENTS          | Ada 'New York' | All: Ada 'New York'               |

  Scenario: A skill's session id and effort are filled in when it runs
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "session" with this skill file:
      """
      ---
      name: session
      description: Reports the session.
      ---

      Session ${CLAUDE_SESSION_ID} at effort ${CLAUDE_EFFORT}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-session"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                |
      | 1    | user | <skill name="demo-session" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-session/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-session.\n\nSession {uuid} at effort low.\n</skill> |

  Scenario: A skill's path variables are filled in when it runs
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "paths" with this skill file:
      """
      ---
      name: paths
      description: Reports the paths.
      ---

      Skill ${CLAUDE_SKILL_DIR} root ${CLAUDE_PLUGIN_ROOT} data ${CLAUDE_PLUGIN_DATA} project ${CLAUDE_PROJECT_DIR}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-paths"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                                                                                                                                                            |
      | 1    | user | <skill name="demo-paths" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-paths/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-paths.\n\nSkill {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-paths root {home}/marketplaces/fixtures/plugins/demo data {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo project {project dir}.\n</skill> |

  Scenario: A user-scope skill gets the project directory when the user invokes it (PG-CORE-05)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "where" with this skill file:
      """
      ---
      name: where
      description: Reports the project.
      ---

      project ${CLAUDE_PROJECT_DIR}
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-where"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                      |
      | 1    | user | <skill name="demo-where" location="{agent dir}/pi-claude-marketplace/resources/skills/demo-where/SKILL.md">\nReferences are relative to {agent dir}/pi-claude-marketplace/resources/skills/demo-where.\n\nproject {project dir}\n</skill> |

  Scenario: Invoking a skill through its plugin-qualified name over RPC sends the same skill block
    Given pi runs with the scripted model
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
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/demo:greet Ada"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-greet" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-greet.\n\nGreet the person named in the arguments.\n\nARGUMENTS: Ada\n</skill> |

  Scenario: A skill whose body starts with a command sends that line to the model inside the skill block
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "release" described as "Releases the branch." with this body:
      """
      /demo:deploy production
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" described as "Deploys the branch." with this body:
      """
      Deploy the branch to $ARGUMENTS.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-release"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                          |
      | 1    | user | <skill name="demo-release" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-release/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-release.\n\n/demo:deploy production\n</skill> |

  Scenario: A fenced block in a skill runs as one script and its output replaces the block
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "fenced" described as "Reports." with this body:
      """
      Build:
      ```!
      word=one
      echo "$word"
      ```
      Done.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-fenced"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-fenced" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fenced/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-fenced.\n\nBuild:\none\nDone.\n</skill> |

  Scenario: A failing context command in a skill reports what it wrote to stderr
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "oops" described as "Reports." with this body:
      """
      Check: !`printf partial; printf bad >&2; exit 3`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/skill:demo-oops"
    Then the result has these fields:
      | kind         | usage-error                                                                                          |
      | severity     | error                                                                                                |
      | needs reload | false                                                                                                |
      | message      | Shell command failed for pattern "!`printf partial; printf bad >&2; exit 3`": partialbad |
      | usage        |                                                                                                      |

  Scenario: A skill that declares shell powershell runs its context command through bash off Windows
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "pwsh" with this skill file:
      """
      ---
      name: pwsh
      description: Reports.
      shell: powershell
      ---

      Shell: !`printf ran`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-pwsh"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                    |
      | 1    | user | <skill name="demo-pwsh" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-pwsh/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-pwsh.\n\nShell: ran\n</skill> |

  Scenario: A skill attaches the file that its body mentions when the user types its alias (PG-SKILL-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews the draft." with this body:
      """
      Follow @${CLAUDE_SKILL_DIR}/role.md
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/review/role.md" with this text:
      """
      Review as a careful editor.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:review"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
      | 1    | user | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nFollow @{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/role.md\n\n<file name="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/role.md">\nReview as a careful editor.\n</file>\n</skill> |

  Scenario: A file that a typed argument mentions is not attached to a skill (PG-SKILL-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews the named file." with this body:
      """
      Review $ARGUMENTS
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "templates/x.md" with this text:
      """
      Check the spelling.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:review @{home}/marketplaces/fixtures/plugins/demo/templates/x.md"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                |
      | 1    | user | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nReview @{home}/marketplaces/fixtures/plugins/demo/templates/x.md\n</skill> |

  Scenario Outline: A backslash before a skill's <placeholder> placeholder keeps the placeholder as text
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "price" with this skill file:
      """
      ---
      name: price
      description: Names a price.
      arguments: [name, place]
      ---

      <body>
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-price Ada Grace"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-price" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-price/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-price.\n\n<received>\n</skill> |

    Examples:
      | placeholder | body                   | received              |
      | position    | $0 pays \\$1.00.       | Ada pays $1.00.       |
      | named       | $0 types \\$name.      | Ada types $name.      |
      | ARGUMENTS   | $0 types \\$ARGUMENTS. | Ada types $ARGUMENTS. |

  Scenario: A skill that declares shell powershell runs its context command through PowerShell when the user turns that tool on
    Given pi runs with a scripted model that reasons and inherits these variables:
      | name                            | value |
      | CLAUDE_CODE_USE_POWERSHELL_TOOL | 1     |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the executable file "bin/pwsh" with this text:
      """
      #!/bin/bash
      Write-Output() { echo "$*"; }
      eval "$3"
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "pwsh" with this skill file:
      """
      ---
      name: pwsh
      description: Reports.
      shell: powershell
      ---

      Shell: !`Write-Output ran`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-pwsh"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                    |
      | 1    | user | <skill name="demo-pwsh" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-pwsh/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-pwsh.\n\nShell: ran\n</skill> |

  Scenario Outline: The effort variable of a skill holds the session's level <session level>
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "level" with this skill file:
      """
      ---
      name: level
      description: Reports the level.
      ---

      Level ${CLAUDE_EFFORT}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the user has set the thinking level "<session level>"
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/skill:demo-level"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                              |
      | 1    | user | <skill name="demo-level" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-level/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-level.\n\nLevel <value>.\n</skill> |

    Examples:
      | session level | value  |
      | low           | low    |
      | medium        | medium |
      | high          | high   |

  Scenario: A skill lists its referenced folder once
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews notes." with this body:
      """
      See @${CLAUDE_SKILL_DIR}/notes and @${CLAUDE_SKILL_DIR}/notes. Given $ARGUMENTS. Printed !`printf '%s' '@${CLAUDE_SKILL_DIR}/notes/examples'`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/review/notes/outline.md" with this text:
      """
      Draft outline.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "skills/review/notes/examples/first.md" with this text:
      """
      First example.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:review @{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
      | 1    | user | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nSee @{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/notes and @{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/notes. Given @{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review. Printed @{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/notes/examples\n\n<file name="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/notes">\nexamples/\noutline.md\n</file>\n</skill> |

  Scenario: A skill includes the pages of an authored PDF
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews the brief." with this body:
      """
      Read @${CLAUDE_SKILL_DIR}/brief.pdf
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the pdf "skills/review/brief.pdf" with one page per line:
      """
      Introduction.
      Findings.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:review"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
      | 1    | user | <skill name="demo-review" location="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md">\nReferences are relative to {project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review.\n\nRead @{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/brief.pdf\n\n<file name="{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-review/brief.pdf">\nIntroduction.\nFindings.\n</file>\n</skill> |
