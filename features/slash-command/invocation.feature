Feature: Slash command invocation

  Invoking a bridged command sends the model the command's body, with the
  typed arguments filled in as Claude Code fills them. A scripted model stands
  in for a real one, and a local marketplace for a published one.

  Scenario: Invoking a command sends the model its body with the typed arguments
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "greet" described as "Greets a person by name." with this body:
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
      | call | role | text                                                       |
      | 1    | user | Greet the person named in the arguments.\n\nARGUMENTS: Ada |

  Scenario: A command sends the image named in its body
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "greet" described as "Greets a person by name." with this body:
      """
      Look @${CLAUDE_PLUGIN_ROOT}/logo.png
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the png image "logo.png"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/demo:greet"
    Then the model receives these calls:
      | call | role | text                                                       |
      | 1    | user | Look @{home}/marketplaces/fixtures/plugins/demo/logo.png\nimage |

  Scenario: A long shell result gives the model a preview and the saved file
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" described as "Reports." with this body:
      """
      Output: !`printf '%030001d' 0`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/demo:report"
    Then the model receives these saved hook outputs:
      | label  | size   | path                                                                                              | preview characters | saved characters |
      | Output | 29.3KB | {project dir}/.pi/pi-claude-marketplace/data/_shared/hook-output/hook-shell-{uuid}-stdout.txt | 2000               | 30001            |

  Scenario Outline: Arguments fill a command's placeholders as Claude Code fills them
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "fill" with this command file:
      """
      ---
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
    When the user prompts "/demo:fill <arguments>"
    Then the model receives these calls:
      | call | role | text       |
      | 1    | user | <received> |

    Examples:
      | placeholder   | body                     | arguments      | received                          |
      | named         | Hello $name from $place. | Ada 'New York' | Hello Ada from New York.          |
      | positional    | $0 and $1                | Ada Grace      | Ada and Grace                     |
      | indexed       | Second: $ARGUMENTS[1]    | Ada Grace      | Second: Grace                     |
      | missing index | Third: $2                | Ada Grace      | Third: $2\n\nARGUMENTS: Ada Grace |
      | raw           | All: $ARGUMENTS          | Ada 'New York' | All: Ada 'New York'               |
      | no arguments  | Deploy $ARGUMENTS now    |                | Deploy  now                       |

  Scenario: A command's session id and effort are filled in when it runs
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "session" with this command file:
      """
      ---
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
    When the user prompts "/demo:session"
    Then the model receives these calls:
      | call | role | text                          |
      | 1    | user | Session {uuid} at effort low. |

  Scenario: A command's path variables keep the values install gave them
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "paths" with this command file:
      """
      ---
      description: Reports the paths.
      ---

      Root ${CLAUDE_PLUGIN_ROOT}, data ${CLAUDE_PLUGIN_DATA}, project ${CLAUDE_PROJECT_DIR}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:paths"
    Then the model receives these calls:
      | call | role | text                                                                                                                                    |
      | 1    | user | Root {home}/marketplaces/fixtures/plugins/demo, data {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo, project {project dir}. |

  Scenario: A user-scope command gets the project directory when the user types it (PG-CORE-05)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "where" with this command file:
      """
      ---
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
    When the user prompts "/demo:where"
    Then the model receives these calls:
      | call | role | text                  |
      | 1    | user | project {project dir} |

  Scenario: A slash command the user wrote keeps pi's own argument expansion
    Given pi runs with the scripted model
    Given the user's pi directory has the slash command "mine" with this command file:
      """
      First: $1. All: $ARGUMENTS.
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/mine Ada Grace"
    Then the model receives these calls:
      | call | role | text                        |
      | 1    | user | First: Ada. All: Ada Grace. |

  Scenario: A context command in a command runs before the model sees the command
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "status" described as "Reports the status." with this body:
      """
      Status: !`printf ok`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:status"
    Then the model receives these calls:
      | call | role | text       |
      | 1    | user | Status: ok |

  Scenario: A failing context command stops the command and reports Claude Code's message
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "check" described as "Checks the build." with this body:
      """
      Check: !`printf partial; exit 3`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/demo:check"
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
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "echo" described as "Echoes the arguments." with this body:
      """
      Echo: $ARGUMENTS
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts '/demo:echo !`printf pwned`'
    Then the model receives these calls:
      | call | role | text                     |
      | 1    | user | Echo: \\! `printf pwned` |

  Scenario: Invoking a command that an uninstall removed before a reload reports the missing file
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "greet" described as "Greets a person by name." with this body:
      """
      Greet the person named in the arguments.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project"
    When the user runs "/demo:greet Ada"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                                                                                             |
      | severity     | error                                                                                                                                                                                                                   |
      | needs reload | false                                                                                                                                                                                                                   |
      | message      | Cannot read the command /demo:greet: ENOENT: no such file or directory, open '{project dir}/.pi/pi-claude-marketplace/resources/prompts/demo:greet.md'. Run /claude:plugin reload to load the installed commands again. |
      | usage        |                                                                                                                                                                                                                         |

  Scenario: A command whose body starts with another command sends that line to the model as it is
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "release" described as "Releases the branch." with this body:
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
    When the user prompts "/demo:release"
    Then the model receives these calls:
      | call | role | text                                      |
      | 1    | user | {zero width space}/demo:deploy production |

  Scenario: A fenced block in a command runs as one script and its output replaces the block
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "fenced" described as "Reports." with this body:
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
    When the user prompts "/demo:fenced"
    Then the model receives these calls:
      | call | role | text                    |
      | 1    | user | Build:\none\nDone. |

  Scenario: A failing context command in a command reports what it wrote to stderr
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "oops" described as "Reports." with this body:
      """
      Check: !`printf partial; printf bad >&2; exit 3`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/demo:oops"
    Then the result has these fields:
      | kind         | usage-error                                                                                          |
      | severity     | error                                                                                                |
      | needs reload | false                                                                                                |
      | message      | Shell command failed for pattern "!`printf partial; printf bad >&2; exit 3`": partialbad |
      | usage        |                                                                                                      |

  Scenario: A command that declares shell powershell runs its context command through bash off Windows
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "pwsh" with this command file:
      """
      ---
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
    When the user prompts "/demo:pwsh"
    Then the model receives these calls:
      | call | role | text       |
      | 1    | user | Shell: ran |

  Scenario Outline: A command attaches the file that its body mentions <mention place> (PG-SKILL-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "review" with this command file:
      """
      ---
      description: Reviews against the template.
      ---

      <command body>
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
    When the user prompts "/demo:review"
    Then the model receives these calls:
      | call | role | text         |
      | 1    | user | <model text> |

    Examples:
      | mention place                             | command body                                                         | model text                                                                                                                                                                                       |
      | as plain text                             | Review @${CLAUDE_PLUGIN_ROOT}/templates/x.md                         | Review @{home}/marketplaces/fixtures/plugins/demo/templates/x.md\n\n<file name="{home}/marketplaces/fixtures/plugins/demo/templates/x.md">\nCheck the spelling.\n</file>                         |
      | in fenced code                            | Example:\n```text\nReview @${CLAUDE_PLUGIN_ROOT}/templates/x.md\n``` | Example:\n```text\nReview @{home}/marketplaces/fixtures/plugins/demo/templates/x.md\n```\n\n<file name="{home}/marketplaces/fixtures/plugins/demo/templates/x.md">\nCheck the spelling.\n</file> |
      | in a code span                            | Run `cat @${CLAUDE_PLUGIN_ROOT}/templates/x.md` to see it.           | Run `cat @{home}/marketplaces/fixtures/plugins/demo/templates/x.md` to see it.\n\n<file name="{home}/marketplaces/fixtures/plugins/demo/templates/x.md">\nCheck the spelling.\n</file>           |
      | in a fence on a list item in a blockquote | > - ```\n>   Review @${CLAUDE_PLUGIN_ROOT}/templates/x.md\n>   ```   | > - ```\n>   Review @{home}/marketplaces/fixtures/plugins/demo/templates/x.md\n>   ```\n\n<file name="{home}/marketplaces/fixtures/plugins/demo/templates/x.md">\nCheck the spelling.\n</file>   |

  Scenario: A file that a typed argument mentions is not attached (PG-SKILL-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "review" described as "Reviews the named file." with this body:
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
      | call | role | text                                                             |
      | 1    | user | Review @{home}/marketplaces/fixtures/plugins/demo/templates/x.md |

  Scenario: A mention in a context command and its output is not attached (PG-SKILL-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "review" with this command file:
      """
      ---
      description: Reviews against the template.
      ---

      Shown: !`echo @${CLAUDE_PLUGIN_ROOT}/templates/x.md`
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
    When the user prompts "/demo:review"
    Then the model receives these calls:
      | call | role | text                                                             |
      | 1    | user | Shown: @{home}/marketplaces/fixtures/plugins/demo/templates/x.md |

  Scenario: A command that declares shell powershell runs its context command through PowerShell when the user turns that tool on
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
      [[ "$3" == "[Console]::Out.Write('ran '); [Console]::Error.Write('with '); [Console]::Out.Write('diagnostics')" ]] || exit 1
      printf 'ran '
      printf 'with ' >&2
      printf 'diagnostics'
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "pwsh" with this command file:
      """
      ---
      description: Reports.
      shell: powershell
      ---

      Shell: !`[Console]::Out.Write('ran '); [Console]::Error.Write('with '); [Console]::Out.Write('diagnostics')`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:pwsh"
    Then the model receives these calls:
      | call | role | text                        |
      | 1    | user | Shell: ran with diagnostics |
  Scenario: A command reaches the model with the installed name of a skill that it mentions by the plugin.json name
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the skill "review" described as "Reviews the draft." with this body:
      """
      Review the draft.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" described as "Deploys the build." with this body:
      """
      Use the skill tools:review, then run /tools:deploy again.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       |
      | Hello, Ada. |
    When the user prompts "/tools:deploy"
    Then the model receives these calls:
      | call | role | text                                                            |
      | 1    | user | Use the skill /skill:tools-review, then run /tools:deploy again. |

  Scenario: A trusted project stops inline and fenced shell commands in an installed slash command
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" described as "Reports." with this body:
      """
      Literal!`touch inline-ran` Inline !`touch inline-ran`
      ```!
      touch block-ran
      ```
      Done.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer local, with this text:
      """
      {"disableSkillShellExecution":true}
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:report"
    Then the model receives these calls:
      | call | role | text                                                                                                     |
      | 1    | user | Literal!`touch inline-ran` Inline [shell command execution disabled by policy]\n[shell command execution disabled by policy]\nDone. |
    Then the project has no file "inline-ran"
    Then the project has no file "block-ran"

  Scenario: A command skips an unreadable PDF and keeps the next reference
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "review" described as "Reviews the brief." with this body:
      """
      Read @${CLAUDE_PLUGIN_ROOT}/bad.pdf @${CLAUDE_PLUGIN_ROOT}/big.pdf @${CLAUDE_PLUGIN_ROOT}/notes.md. Given $ARGUMENTS. Printed !`printf '%s' '@${CLAUDE_PLUGIN_ROOT}/printed.pdf'`
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "bad.pdf" with this text:
      """
      %PDF-1.7
      Private text.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the pdf "big.pdf" padded to 262145 bytes
    Given the published plugin "demo" of the marketplace "fixtures" has the file "notes.md" with this text:
      """
      Notes.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the pdf "argument.pdf" with one page per line:
      """
      From the argument.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the pdf "printed.pdf" with one page per line:
      """
      From the shell.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:review @{home}/marketplaces/fixtures/plugins/demo/argument.pdf"
    Then the model receives these calls:
      | call | role | text                                                                                                                                                                                                                                                                                                                                                                               |
      | 1    | user | Read @{home}/marketplaces/fixtures/plugins/demo/bad.pdf @{home}/marketplaces/fixtures/plugins/demo/big.pdf @{home}/marketplaces/fixtures/plugins/demo/notes.md. Given @{home}/marketplaces/fixtures/plugins/demo/argument.pdf. Printed @{home}/marketplaces/fixtures/plugins/demo/printed.pdf\n\n<file name="{home}/marketplaces/fixtures/plugins/demo/notes.md">\nNotes.\n</file> |
