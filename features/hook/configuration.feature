Feature: Hook configuration

  Each hook option a plugin sets either works as in Claude Code or is
  reported, and none is dropped silently. The scenarios use a local
  marketplace, a scripted model, and hooks that record each run.

  Scenario Outline: Info on a plugin whose manifest names a missing hooks file names it unavailable with unsupported hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": <hooks field> }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                |
      | marketplace details autoupdate | false                                      |
      | marketplace name               | fixtures                                   |
      | marketplace scope              | project                                    |
      | needs reload                   | false                                      |
      | plugin components resolved     | true                                       |
      | plugin components skills       | demo-skill                                 |
      | plugin id                      | demo@fixtures                              |
      | plugin name                    | demo                                       |
      | plugin notes                   | Path not found: ./extra/hooks.json (hooks) |
      | plugin reasons                 | unsupported hooks                          |
      | plugin status                  | unavailable                                |
      | plugin version                 | 1.0.0                                      |
      | severity                       | info                                       |

    Examples:
      | hooks field                                                                                                              |
      | "./extra/hooks.json"                                                                                                     |
      | ["./extra/hooks.json"]                                                                                                   |
      | ["./extra/hooks.json", "./more/hooks.json"]                                                                              |
      | ["./extra/hooks.json", { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "echo x" }] }] }] |

  Scenario: Info on a plugin whose marketplace entry declares hooks inline names it available with its hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [
          {
            "name": "demo",
            "source": "./plugins/demo",
            "version": "1.0.0",
            "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "echo x" }] }] }
          }
        ]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                               |
      | marketplace details autoupdate | false                                     |
      | marketplace name               | fixtures                                  |
      | marketplace scope              | project                                   |
      | needs reload                   | false                                     |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}] |
      | plugin components resolved     | true                                      |
      | plugin components skills       | demo-skill                                |
      | plugin id                      | demo@fixtures                             |
      | plugin name                    | demo                                      |
      | plugin reasons                 |                                           |
      | plugin status                  | available                                 |
      | plugin version                 | 1.0.0                                     |
      | severity                       | info                                      |

  Scenario: A manifest that names the convention hooks file keeps the plugin available
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./hooks/hooks.json" }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                               |
      | marketplace details autoupdate | false                                     |
      | marketplace name               | fixtures                                  |
      | marketplace scope              | project                                   |
      | needs reload                   | false                                     |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}] |
      | plugin components resolved     | true                                      |
      | plugin components skills       | demo-skill                                |
      | plugin id                      | demo@fixtures                             |
      | plugin name                    | demo                                      |
      | plugin reasons                 |                                           |
      | plugin status                  | available                                 |
      | plugin version                 | 1.0.0                                     |
      | severity                       | info                                      |

  Scenario: Installing a plugin whose manifest names a missing hooks file is refused
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons           | cause chain                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | unsupported hooks | Path not found: ./extra/hooks.json (hooks) | false           |       |                  |

  Scenario: A hook with an if condition on a session event does not run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher | if           |
      | gated | SessionStart | *       | Bash(echo *) |
      | open  | SessionStart | *       |              |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has started a new pi session
    When the user starts a new pi session with the hooks recording
    Then the hooks record these runs:
      | event        | session | source | model  | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_ENV_FILE                                                           | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionStart | first   | clear  | faux-1 | {project dir} |                 | open      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | {project dir}/.pi/pi-claude-marketplace/data/_shared/claude-env-first.env | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if condition selects the tool calls a hook runs on
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event      | matcher | if           |
      | echo-only | PreToolUse | Bash    | Bash(echo *) |
      | rm-only   | PreToolUse | Bash    | Bash(rm *)   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | echo-only | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if on a Bash input field skips a command that expands a variable
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event      | matcher | if                           |
      | any-bash | PreToolUse | Bash    | Bash                         |
      | field    | PreToolUse | Bash    | Bash(run_in_background:true) |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | bash | {"command": "echo $PWD"} |
      | Done. |      |                          |
    When the user prompts "show the working directory"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input              | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo $PWD"} | {project dir} |                 | any-bash  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if of spaces skips a hook on a prompt while a hook without an if runs
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "UserPromptSubmit": [{
            "hooks": [{ "type": "command", "command": "echo first" }, { "type": "command", "if": "   ", "command": "echo second" }]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                                    |
      | 1    | user | say done                                                |
      | 1    | user | UserPromptSubmit hook additional context: first         |

  Scenario: An if path condition selects a read in the spellings that pi's read tool opens
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | if              |
      | keys  | PreToolUse | Read    | Read(~/keys/**) |
      | local | PreToolUse | Read    | Read(./a b.txt)   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the project holds the file "a b.txt" with the text "first" for a tool hook
    Given the project holds the file "b.txt" with the text "second" for a tool hook
    Given the scripted model plays these steps:
      | reply | tool | arguments                |
      |       | read | {"path":"~/keys/id.txt"} |
      |       | read | {"path":"file://{project dir}/a%20b.txt"}        |
      |       | read | {"path":"b.txt"}         |
      | Done. |      |                          |
    When the user prompts "read the files"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                          | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Read      | {tool use 1} | {"file_path":"{home}/keys/id.txt"}  | {project dir} |                 | keys      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Read      | {tool use 2} | {"file_path":"{project dir}/a b.txt"} | {project dir} |                 | local     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A hook marked once runs on every matching tool call
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher | once |
      | every | PreToolUse | Bash    | true |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments               |
      |       | bash | {"command": "echo one"} |
      |       | bash | {"command": "echo two"} |
      | Done. |      |                         |
    When the user prompts "run two echoes"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input             | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo one"} | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 2} | {"command":"echo two"} | {project dir} |                 | every     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario Outline: Info on a plugin with a hook on an event pi does not support names the event unsupported
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event        | matcher |
      | guard  | PreToolUse   | Bash    |
      | notice | <hook event> |         |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                           |
      | marketplace details autoupdate | false                                                                                                 |
      | marketplace name               | fixtures                                                                                              |
      | marketplace scope              | project                                                                                               |
      | needs reload                   | false                                                                                                 |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"},{"kind":"lenient","event":"<hook event>","supported":false}] |
      | plugin components resolved     | true                                                                                                  |
      | plugin components skills       | demo-skill                                                                                            |
      | plugin id                      | demo@fixtures                                                                                         |
      | plugin name                    | demo                                                                                                  |
      | plugin reasons                 | unsupported hooks                                                                                     |
      | plugin status                  | partially-available                                                                                   |
      | plugin version                 | 1.0.0                                                                                                 |
      | severity                       | info                                                                                                  |

    Examples:
      | hook event        |
      | PermissionRequest |
      | DirectoryAdded    |
      | PreModelSwitch    |

  Scenario: Info on a plugin with a UserPromptExpansion hook names the plugin available
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event               | matcher     |
      | guard | UserPromptExpansion | demo:deploy |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                       |
      | marketplace details autoupdate | false                             |
      | marketplace name               | fixtures                          |
      | marketplace scope              | project                           |
      | needs reload                   | false                             |
      | plugin components hooks        | [{"event":"UserPromptExpansion"}] |
      | plugin components resolved     | true                              |
      | plugin components skills       | demo-skill                        |
      | plugin id                      | demo@fixtures                     |
      | plugin name                    | demo                              |
      | plugin reasons                 |                                   |
      | plugin status                  | available                         |
      | plugin version                 | 1.0.0                             |
      | severity                       | info                              |

  Scenario: A plugin whose only hook listens to UserPromptExpansion installs without --partial
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event               | matcher     |
      | guard | UserPromptExpansion | demo:deploy |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: A plugin whose only hook guards the Agent tool installs without --partial
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher     |
      | guard | PreToolUse | Agent\|Task |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Installing a plugin whose only hook guards the Agent tool without pi-subagents names the missing companion
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Agent   |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |

  Scenario: Info on a plugin with a PostModelSwitch hook names the plugin available
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher         |
      | guard | PostModelSwitch | claude-opus-4-6 |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                   |
      | marketplace details autoupdate | false                         |
      | marketplace name               | fixtures                      |
      | marketplace scope              | project                       |
      | needs reload                   | false                         |
      | plugin components hooks        | [{"event":"PostModelSwitch"}] |
      | plugin components resolved     | true                          |
      | plugin components skills       | demo-skill                    |
      | plugin id                      | demo@fixtures                 |
      | plugin name                    | demo                          |
      | plugin reasons                 |                               |
      | plugin status                  | available                     |
      | plugin version                 | 1.0.0                         |
      | severity                       | info                          |

  Scenario: A plugin whose only hook listens to PostModelSwitch installs without --partial
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event           | matcher         |
      | guard | PostModelSwitch | claude-opus-4-6 |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Info on a plugin with SubagentStart and SubagentStop hooks names the plugin available
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event         | matcher       |
      | start | SubagentStart | demo:reviewer |
      | stop  | SubagentStop  | demo:reviewer |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                          |
      | marketplace details autoupdate | false                                                |
      | marketplace name               | fixtures                                             |
      | marketplace scope              | project                                              |
      | needs reload                   | false                                                |
      | plugin components hooks        | [{"event":"SubagentStart"},{"event":"SubagentStop"}] |
      | plugin components resolved     | true                                                 |
      | plugin components skills       | demo-skill                                           |
      | plugin id                      | demo@fixtures                                        |
      | plugin name                    | demo                                                 |
      | plugin reasons                 |                                                      |
      | plugin requires                | [{"companion":"pi-subagents","missing":false}]       |
      | plugin status                  | available                                            |
      | plugin version                 | 1.0.0                                                |
      | severity                       | info                                                 |

  Scenario: Info on a plugin with SubagentStart and SubagentStop hooks names pi-subagents missing while pi does not load it
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event         | matcher       |
      | start | SubagentStart | demo:reviewer |
      | stop  | SubagentStop  | demo:reviewer |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                          |
      | marketplace details autoupdate | false                                                |
      | marketplace name               | fixtures                                             |
      | marketplace scope              | project                                              |
      | needs reload                   | false                                                |
      | plugin components hooks        | [{"event":"SubagentStart"},{"event":"SubagentStop"}] |
      | plugin components resolved     | true                                                 |
      | plugin components skills       | demo-skill                                           |
      | plugin id                      | demo@fixtures                                        |
      | plugin name                    | demo                                                 |
      | plugin reasons                 |                                                      |
      | plugin requires                | [{"companion":"pi-subagents","missing":true}]        |
      | plugin status                  | available                                            |
      | plugin version                 | 1.0.0                                                |
      | severity                       | info                                                 |

  Scenario: A plugin whose only hook listens to SubagentStop installs without --partial
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name | event        | matcher       |
      | stop | SubagentStop | demo:reviewer |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: The list row of a plugin whose only hook listens to SubagentStop names the missing companion
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event        | matcher |
      | guard | SubagentStop |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |

  Scenario: Info on a plugin with a PreModelSwitch hook and a PostModelSwitch hook names only PreModelSwitch unsupported
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event           | matcher |
      | before | PreModelSwitch  |         |
      | after  | PostModelSwitch |         |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                 |
      | marketplace details autoupdate | false                                                                                       |
      | marketplace name               | fixtures                                                                                    |
      | marketplace scope              | project                                                                                     |
      | needs reload                   | false                                                                                       |
      | plugin components hooks        | [{"event":"PostModelSwitch"},{"kind":"lenient","event":"PreModelSwitch","supported":false}] |
      | plugin components resolved     | true                                                                                        |
      | plugin components skills       | demo-skill                                                                                  |
      | plugin id                      | demo@fixtures                                                                               |
      | plugin name                    | demo                                                                                        |
      | plugin reasons                 | unsupported hooks                                                                           |
      | plugin status                  | partially-available                                                                         |
      | plugin version                 | 1.0.0                                                                                       |
      | severity                       | info                                                                                        |

  Scenario: A plugin with an unsupported hook event still runs its supported hooks after a partial install
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event             | matcher |
      | guard  | PreToolUse        | Bash    |
      | notice | PermissionRequest |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --partial"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Every hook in the hooks list of a matcher group runs
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "UserPromptSubmit": [{
            "hooks": [{ "type": "command", "command": "echo first" }, { "type": "command", "command": "echo second" }]
          }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the model receives these calls:
      | call | role | text                                                    |
      | 1    | user | say done                                                |
      | 1    | user | UserPromptSubmit hook additional context: first\nsecond |

  Scenario: An if path condition selects the writes and the edits in the folder that its pattern names
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event      | matcher | if                |
      | write-src      | PreToolUse | Write   | Write(src/**)     |
      | write-lib      | PreToolUse | Write   | Write(lib/**)     |
      | write-any-deep | PreToolUse | Write   | Write(**/deep/**) |
      | edit-src       | PreToolUse | Edit    | Edit(src/**)      |
      | edit-lib       | PreToolUse | Edit    | Edit(lib/**)      |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                                          |
      |       | write | {"path":"src/a.txt","content":"one"}                               |
      |       | write | {"path":"lib/deep/b.txt","content":"two"}                          |
      |       | edit  | {"path":"src/a.txt","edits":[{"oldText":"one","newText":"three"}]} |
      | Done. |       |                                                                    |
    When the user prompts "write the files and edit one"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                                                                      | cwd           | transcript path | arguments      | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Write     | {tool use 1} | {"file_path":"{project dir}/src/a.txt","content":"one"}                         | {project dir} |                 | write-src      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/lib/deep/b.txt","content":"two"}                    | {project dir} |                 | write-lib      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/lib/deep/b.txt","content":"two"}                    | {project dir} |                 | write-any-deep | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Edit      | {tool use 3} | {"file_path":"{project dir}/src/a.txt","old_string":"one","new_string":"three"} | {project dir} |                 | edit-src       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A bare if names one tool and a Grep or Glob rule selects its search pattern
    Given pi runs with the scripted model and search tools
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event      | matcher | if                        |
      | reads  | PreToolUse | *       | Read                      |
      | text   | PreToolUse | *       | Grep(three)               |
      | files  | PreToolUse | *       | Glob(*.ts)                |
      | field  | PreToolUse | *       | Grep(output_mode:content) |
      | broken | PreToolUse | *       | Bash(echo                 |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                         |
      |       | write | {"path":"a.ts","content":"three"} |
      |       | read  | {"path":"a.ts"}                   |
      |       | grep  | {"pattern":"three","path":"a.ts"} |
      |       | grep  | {"pattern":"other","path":"a.ts"} |
      |       | find  | {"pattern":"a.ts"}                |
      |       | find  | {"pattern":"*.md"}                |
      | Done. |       |                                   |
    When the user prompts "read and search the file"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                                                                           | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Read      | {tool use 1} | {"file_path":"{project dir}/a.ts"}                                                   | {project dir} |                 | reads     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Grep      | {tool use 2} | {"pattern":"three","path":"a.ts","output_mode":"content","-n":true,"head_limit":100} | {project dir} |                 | text      | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Glob      | {tool use 3} | {"pattern":"a.ts"}                                                                   | {project dir} |                 | files     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if path condition fires only on the tool that its rule names
    Given pi runs with the scripted model and search tools
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher     | if           |
      | edits | PreToolUse | Write\|Edit | Edit(src/**) |
      | reads | PreToolUse | Read\|Grep  | Read(src/**) |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                                          |
      |       | write | {"path":"src/a.txt","content":"one"}                               |
      |       | edit  | {"path":"src/a.txt","edits":[{"oldText":"one","newText":"three"}]} |
      |       | read  | {"path":"src/a.txt"}                                               |
      |       | grep  | {"pattern":"three","path":"src/a.txt"}                             |
      | Done. |       |                                                                    |
    When the user prompts "write, edit, read, and search the file"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                                                                      | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Edit      | {tool use 1} | {"file_path":"{project dir}/src/a.txt","old_string":"one","new_string":"three"} | {project dir} |                 | edits     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Read      | {tool use 2} | {"file_path":"{project dir}/src/a.txt"}                                         | {project dir} |                 | reads     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if path condition selects a file with no folder between, and every file below a folder that it names
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event      | matcher | if                  |
      | any-a     | PreToolUse | Write   | Write(**/a.txt)     |
      | src-any-b | PreToolUse | Write   | Write(src/**/b.txt) |
      | folder    | PreToolUse | Write   | Write(src)          |
      | children  | PreToolUse | Write   | Write(src/*)        |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                   |
      |       | write | {"path":"a.txt","content":"one"}            |
      |       | write | {"path":"src/b.txt","content":"two"}        |
      |       | write | {"path":"src/deep/c.txt","content":"three"} |
      | Done. |       |                                             |
    When the user prompts "write the files"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                                                     | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Write     | {tool use 1} | {"file_path":"{project dir}/a.txt","content":"one"}            | {project dir} |                 | any-a     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/src/b.txt","content":"two"}        | {project dir} |                 | src-any-b | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/src/b.txt","content":"two"}        | {project dir} |                 | folder    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/src/b.txt","content":"two"}        | {project dir} |                 | children  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 3} | {"file_path":"{project dir}/src/deep/c.txt","content":"three"} | {project dir} |                 | folder    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 3} | {"file_path":"{project dir}/src/deep/c.txt","content":"three"} | {project dir} |                 | children  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if path condition that ends in /** also selects a file that has the name of its folder
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event      | matcher | if             |
      | dir-tree | PreToolUse | Write   | Write(keys/**) |
      | children | PreToolUse | Write   | Write(keys/*)  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                           |
      |       | write | {"path":"keys","content":"one"}     |
      |       | write | {"path":"lib/keys","content":"two"} |
      | Done. |       |                                     |
    When the user prompts "write the files"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                                         | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Write     | {tool use 1} | {"file_path":"{project dir}/keys","content":"one"} | {project dir} |                 | dir-tree  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if path condition reads its signs and letter case as Claude Code does
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event      | matcher | if              |
      | any-letter | PreToolUse | Write   | Write(*.TX?)    |
      | one-of     | PreToolUse | Write   | Write([ab].txt) |
      | dot-slash  | PreToolUse | Write   | Write(./a.txt)  |
      | excluded   | PreToolUse | Write   | Write(!a.txt)   |
      | end-of-dir | PreToolUse | Write   | Write(**ib/**)  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool  | arguments                                 |
      |       | write | {"path":"a.txt","content":"one"}          |
      |       | write | {"path":"lib/a.txt","content":"two"}      |
      |       | write | {"path":"src/lib/b.md","content":"three"} |
      | Done. |       |                                           |
    When the user prompts "write the files"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                                                   | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Write     | {tool use 1} | {"file_path":"{project dir}/a.txt","content":"one"}          | {project dir} |                 | any-letter | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 1} | {"file_path":"{project dir}/a.txt","content":"one"}          | {project dir} |                 | one-of     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 1} | {"file_path":"{project dir}/a.txt","content":"one"}          | {project dir} |                 | dot-slash  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/lib/a.txt","content":"two"}      | {project dir} |                 | any-letter | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/lib/a.txt","content":"two"}      | {project dir} |                 | one-of     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/lib/a.txt","content":"two"}      | {project dir} |                 | dot-slash  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 2} | {"file_path":"{project dir}/lib/a.txt","content":"two"}      | {project dir} |                 | end-of-dir | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Write     | {tool use 3} | {"file_path":"{project dir}/src/lib/b.md","content":"three"} | {project dir} |                 | end-of-dir | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An if condition selects the runs of the hooks after a call, and one command of a compound call is enough
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event              | matcher | if           |
      | after-echo  | PostToolUse        | Bash    | Bash(echo *) |
      | after-rm    | PostToolUse        | Bash    | Bash(rm *)   |
      | failed-exit | PostToolUseFailure | Bash    | Bash(exit *) |
      | failed-echo | PostToolUseFailure | Bash    | Bash(echo *) |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                             |
      |       | bash | {"command":"cd . && echo from-model"} |
      |       | bash | {"command":"exit 3"}                  |
      | Done. |      |                                       |
    When the user prompts "run the two commands"
    Then the hooks record these runs:
      | event              | session | tool name | tool use id  | duration ms    | tool input                            | tool response                                                                      | error                                     | is interrupt | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PostToolUse        | first   | Bash      | {tool use 1} | {milliseconds} | {"command":"cd . && echo from-model"} | {"interrupted":false,"structuredContent":[{"type":"text","text":"from-model\\n"}],"stdout":"from-model\\n","stderr":""} |                                           |              | {project dir} |                 | after-echo  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PostToolUseFailure | first   | Bash      | {tool use 2} | {milliseconds} | {"command":"exit 3"}                  |                                                                                    | (no output)\n\nCommand exited with code 3 | false        | {project dir} |                 | failed-exit | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
