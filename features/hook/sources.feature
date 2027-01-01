Feature: Hook sources

  A plugin's hooks come from every source Claude Code reads, and they run
  as Claude Code runs them. The scenarios use a local marketplace, a scripted
  model, and hooks that record each run.

  Scenario: A plugin whose plugin.json declares hooks inline installs without --partial and its hooks run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name         | event            | matcher |
      | inline-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | inline-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A plugin installed in this session runs the hooks its plugin.json declares inline
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name         | event            | matcher |
      | inline-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | inline-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Enabling a disabled plugin in this session runs the hooks its plugin.json declares inline
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name         | event            | matcher |
      | inline-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has run "/claude:plugin enable demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | inline-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Updating a plugin in this session runs the hooks its new plugin.json declares inline
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.1.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name        | event            | matcher |
      | fresh-guard | UserPromptSubmit |         |
    Given the user has run "/claude:plugin update demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | fresh-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Updating a plugin stages the hooks its new plugin.json declares inline
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.1.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name        | event            | matcher |
      | fresh-guard | UserPromptSubmit |         |
    Given the user has run "/claude:plugin update demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | fresh-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Reinstalling a plugin keeps the hooks its plugin.json declares inline
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name         | event            | matcher |
      | inline-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | inline-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on a plugin whose plugin.json declares hooks inline names it available with its hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "echo x" }] }] } }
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

  Scenario: Info on a plugin with hooks in hooks/hooks.json and in plugin.json lists the groups of hooks/hooks.json first
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": { "PreToolUse": [{ "matcher": "Edit", "hooks": [{ "type": "command", "command": "echo x" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                       |
      | marketplace details autoupdate | false                                                                             |
      | marketplace name               | fixtures                                                                          |
      | marketplace scope              | project                                                                           |
      | needs reload                   | false                                                                             |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"},{"event":"PreToolUse","matcher":"Edit"}] |
      | plugin components resolved     | true                                                                              |
      | plugin components skills       | demo-skill                                                                        |
      | plugin id                      | demo@fixtures                                                                     |
      | plugin name                    | demo                                                                              |
      | plugin reasons                 |                                                                                   |
      | plugin status                  | available                                                                         |
      | plugin version                 | 1.0.0                                                                             |
      | severity                       | info                                                                              |

  Scenario: Info on a plugin whose plugin.json declares only a prompt hook on SessionStart shows the event
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": { "SessionStart": [{ "hooks": [{ "type": "prompt", "prompt": "Check the session." }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                               |
      | marketplace details autoupdate | false                                                                                                     |
      | marketplace name               | fixtures                                                                                                  |
      | marketplace scope              | project                                                                                                   |
      | needs reload                   | false                                                                                                     |
      | plugin components hooks        | [{"kind":"lenient","event":"SessionStart","supported":true}]                                              |
      | plugin components resolved     | true                                                                                                      |
      | plugin components skills       | demo-skill                                                                                                |
      | plugin id                      | demo@fixtures                                                                                             |
      | plugin name                    | demo                                                                                                      |
      | plugin notes                   | hook on SessionStart of type "prompt" will not run: Claude Code does not run prompt hooks on SessionStart |
      | plugin reasons                 |                                                                                                           |
      | plugin status                  | available                                                                                                 |
      | plugin version                 | 1.0.0                                                                                                     |
      | severity                       | info                                                                                                      |

  Scenario: A plugin whose plugin.json names a hooks file installs without --partial and its hooks run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name       | event            | matcher |
      | file-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | file-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A plugin whose plugin.json lists a hooks file and an inline object runs the hooks of both
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name       | event            | matcher |
      | file-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name         | event            | matcher |
      | inline-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs in any order:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | file-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say done | {project dir} |                 | inline-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on a plugin lists the hooks of hooks/hooks.json, then those of a named file, then the inline ones
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name       | event      | matcher |
      | file-guard | PreToolUse | Read    |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name         | event      | matcher |
      | inline-guard | PreToolUse | Edit    |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                               |
      | marketplace details autoupdate | false                                                                                                                     |
      | marketplace name               | fixtures                                                                                                                  |
      | marketplace scope              | project                                                                                                                   |
      | needs reload                   | false                                                                                                                     |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"},{"event":"PreToolUse","matcher":"Read"},{"event":"PreToolUse","matcher":"Edit"}] |
      | plugin components resolved     | true                                                                                                                      |
      | plugin components skills       | demo-skill                                                                                                                |
      | plugin id                      | demo@fixtures                                                                                                             |
      | plugin name                    | demo                                                                                                                      |
      | plugin reasons                 |                                                                                                                           |
      | plugin status                  | available                                                                                                                 |
      | plugin version                 | 1.0.0                                                                                                                     |
      | severity                       | info                                                                                                                      |

  Scenario: Info on a plugin whose named hooks file has no hooks wrapper shows Claude Code's reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "extra/hooks.json" with this text:
      """
      { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "echo x" }] }] }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                |
      | marketplace details autoupdate | false                                                                                                      |
      | marketplace name               | fixtures                                                                                                   |
      | marketplace scope              | project                                                                                                    |
      | needs reload                   | false                                                                                                      |
      | plugin components resolved     | true                                                                                                       |
      | plugin components skills       | demo-skill                                                                                                 |
      | plugin id                      | demo@fixtures                                                                                              |
      | plugin name                    | demo                                                                                                       |
      | plugin notes                   | ./extra/hooks.json: hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both |
      | plugin reasons                 | unsupported hooks                                                                                          |
      | plugin status                  | unavailable                                                                                                |
      | plugin version                 | 1.0.0                                                                                                      |
      | severity                       | info                                                                                                       |

  Scenario: Info on a plugin whose named hooks file fails the hook schema names the file
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/lib.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "extra/lib.json" with this text:
      """
      { "hooks": { "Stop": "not-an-array" } }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher |
      | valid | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                           |
      | marketplace details autoupdate | false                                 |
      | marketplace name               | fixtures                              |
      | marketplace scope              | project                               |
      | needs reload                   | false                                 |
      | plugin components hooks        | [{"kind":"lenient","event":"UserPromptSubmit","supported":true}] |
      | plugin components resolved     | true                                  |
      | plugin components skills       | demo-skill                            |
      | plugin id                      | demo@fixtures                         |
      | plugin name                    | demo                                  |
      | plugin notes                   | ./extra/lib.json: Stop: must be array |
      | plugin reasons                 | unsupported hooks                     |
      | plugin status                  | unavailable                           |
      | plugin version                 | 1.0.0                                 |
      | severity                       | info                                  |

  Scenario: Info on a plugin whose manifest hooks path leaves the plugin shows Claude Code's reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./../x.json" }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                        |
      | marketplace details autoupdate | false                                              |
      | marketplace name               | fixtures                                           |
      | marketplace scope              | project                                            |
      | needs reload                   | false                                              |
      | plugin components resolved     | true                                               |
      | plugin components skills       | demo-skill                                         |
      | plugin id                      | demo@fixtures                                      |
      | plugin name                    | demo                                               |
      | plugin notes                   | Path escapes plugin directory: ./../x.json (hooks) |
      | plugin reasons                 | unsupported hooks                                  |
      | plugin status                  | unavailable                                        |
      | plugin version                 | 1.0.0                                              |
      | severity                       | info                                               |

  Scenario: Info on a plugin whose manifest hooks path holds a line break shows the line break escaped in one note
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./a\n    note: fake.json" }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                          |
      | marketplace details autoupdate | false                                                |
      | marketplace name               | fixtures                                             |
      | marketplace scope              | project                                              |
      | needs reload                   | false                                                |
      | plugin components resolved     | true                                                 |
      | plugin components skills       | demo-skill                                           |
      | plugin id                      | demo@fixtures                                        |
      | plugin name                    | demo                                                 |
      | plugin notes                   | Path not found: ./a\\u{a} note: fake.json (hooks) |
      | plugin reasons                 | unsupported hooks                                    |
      | plugin status                  | unavailable                                          |
      | plugin version                 | 1.0.0                                                |
      | severity                       | info                                                 |

  Scenario: Info on a plugin whose hook event names and matchers hold line breaks lists each on one line
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": { "Foo\nBar": [{ "hooks": [{ "type": "command", "command": "echo x" }] }], "PreToolUse": [{ "matcher": "Bash\nEdit", "hooks": [{ "type": "command", "command": "echo y" }] }], "SessionStart": [{ "matcher": "start\nup", "hooks": [{ "type": "prompt", "prompt": "Check." }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                         |
      | marketplace details autoupdate | false                                                                                                                               |
      | marketplace name               | fixtures                                                                                                                            |
      | marketplace scope              | project                                                                                                                             |
      | needs reload                   | false                                                                                                                               |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash\\\\u{a}Edit"},{"kind":"lenient","event":"Foo\\\\u{a}Bar","supported":false}]                 |
      | plugin components resolved     | true                                                                                                                                |
      | plugin components skills       | demo-skill                                                                                                                          |
      | plugin id                      | demo@fixtures                                                                                                                       |
      | plugin name                    | demo                                                                                                                                |
      | plugin notes                   | hook on SessionStart (matcher "start\\u{a}up") of type "prompt" will not run: Claude Code does not run prompt hooks on SessionStart |
      | plugin reasons                 | unsupported hooks                                                                                                                   |
      | plugin status                  | partially-available                                                                                                                 |
      | plugin version                 | 1.0.0                                                                                                                               |
      | severity                       | info                                                                                                                                |

  Scenario: Info on a plugin whose hook event name holds a line break and whose groups are not a list shows the schema reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": { "Foo\nBar": 5 } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                       |
      | marketplace details autoupdate | false                             |
      | marketplace name               | fixtures                          |
      | marketplace scope              | project                           |
      | needs reload                   | false                             |
      | plugin components resolved     | true                              |
      | plugin components skills       | demo-skill                        |
      | plugin id                      | demo@fixtures                     |
      | plugin name                    | demo                              |
      | plugin notes                   | hooks.Foo\\u{a}Bar: must be array |
      | plugin reasons                 | unsupported hooks                 |
      | plugin status                  | unavailable                       |
      | plugin version                 | 1.0.0                             |
      | severity                       | info                              |

  Scenario: Info on a plugin whose manifest hooks path links outside the marketplace shows the escape reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./link.json" }
      """
    Given the hooks file "link.json" of the published plugin "demo" of the marketplace "fixtures" is a symbolic link to "../../../"
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                        |
      | marketplace details autoupdate | false                                              |
      | marketplace name               | fixtures                                           |
      | marketplace scope              | project                                            |
      | needs reload                   | false                                              |
      | plugin components resolved     | true                                               |
      | plugin components skills       | demo-skill                                         |
      | plugin id                      | demo@fixtures                                      |
      | plugin name                    | demo                                               |
      | plugin notes                   | Path escapes plugin directory: ./link.json (hooks) |
      | plugin reasons                 | unsupported hooks                                  |
      | plugin status                  | unavailable                                        |
      | plugin version                 | 1.0.0                                              |
      | severity                       | info                                               |

  Scenario: A named hooks file linked to another plugin in the marketplace runs once
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name   | version |
      | demo   | 1.0.0   |
      | shared | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./link.json" }
      """
    Given the published plugin "shared" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name       | event            | matcher |
      | file-guard | UserPromptSubmit |         |
    Given the hooks file "link.json" of the published plugin "demo" of the marketplace "fixtures" is a symbolic link to "../shared/extra/hooks.json"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | file-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A plugin whose plugin.json names its hooks/hooks.json, a symbolic link inside the plugin, installs and runs its hooks once
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./hooks/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name       | event            | matcher |
      | file-guard | UserPromptSubmit |         |
    Given the hooks file "hooks/hooks.json" of the published plugin "demo" of the marketplace "fixtures" is a symbolic link to "../extra/hooks.json"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | file-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on a plugin whose plugin.json lists an inline hooks object that fails the hook schema names the element
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": [{ "Stop": [{ "hooks": [{ "type": "command", "command": "echo x" }] }] }, { "SessionStart": "not-an-array" }] }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                         |
      | marketplace details autoupdate | false                               |
      | marketplace name               | fixtures                            |
      | marketplace scope              | project                             |
      | needs reload                   | false                               |
      | plugin components resolved     | true                                |
      | plugin components skills       | demo-skill                          |
      | plugin id                      | demo@fixtures                       |
      | plugin name                    | demo                                |
      | plugin notes                   | hooks.1.SessionStart: must be array |
      | plugin reasons                 | unsupported hooks                   |
      | plugin status                  | unavailable                         |
      | plugin version                 | 1.0.0                               |
      | severity                       | info                                |

  Scenario: Info on a plugin whose hooks/hooks.json fails the hook schema shows the reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "Stop": "not-an-array" } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                              |
      | marketplace details autoupdate | false                                                    |
      | marketplace name               | fixtures                                                 |
      | marketplace scope              | project                                                  |
      | needs reload                   | false                                                    |
      | plugin components resolved     | true                                                     |
      | plugin components skills       | demo-skill                                               |
      | plugin id                      | demo@fixtures                                            |
      | plugin name                    | demo                                                     |
      | plugin notes                   | hooks.json failed schema validation: Stop: must be array |
      | plugin reasons                 | unsupported hooks                                        |
      | plugin status                  | unavailable                                              |
      | plugin version                 | 1.0.0                                                    |
      | severity                       | info                                                     |

  Scenario: Info on an installed plugin whose plugin.json now names a missing hooks file shows Claude Code's reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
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
      | plugin reasons                 |                                            |
      | plugin scope                   | project                                    |
      | plugin status                  | installed                                  |
      | plugin version                 | 1.0.0                                      |
      | severity                       | info                                       |

  Scenario: The marketplace entry's hooks replace the hooks of an event that hooks/hooks.json and plugin.json declare
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event            | matcher |
      | e-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | e-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A plugin with no plugin.json runs the hooks its marketplace entry declares
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has no plugin.json
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
      | f-pre   | PreToolUse       | Bash    |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event            | matcher |
      | e-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event            | session | prompt       | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | run the echo | {project dir} |                 | e-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on a plugin whose marketplace entry replaces one event keeps its other events
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name   | event       | matcher |
      | f-pre  | PreToolUse  | Bash    |
      | f-post | PostToolUse | Bash    |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name  | event      | matcher |
      | e-pre | PreToolUse | Edit    |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                        |
      | marketplace details autoupdate | false                                                                              |
      | marketplace name               | fixtures                                                                           |
      | marketplace scope              | project                                                                            |
      | needs reload                   | false                                                                              |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Edit"},{"event":"PostToolUse","matcher":"Bash"}] |
      | plugin components resolved     | true                                                                               |
      | plugin components skills       | demo-skill                                                                         |
      | plugin id                      | demo@fixtures                                                                      |
      | plugin name                    | demo                                                                               |
      | plugin reasons                 |                                                                                    |
      | plugin status                  | available                                                                          |
      | plugin version                 | 1.0.0                                                                              |
      | severity                       | info                                                                               |

  Scenario: Info on a plugin whose marketplace entry names a hooks file shows the forms an entry accepts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }]
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | f-pre | PreToolUse | Bash    |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name   | event       | matcher |
      | e-file | PostToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                                                             |
      | marketplace details autoupdate | false                                                                                                                                                                                                                                   |
      | marketplace name               | fixtures                                                                                                                                                                                                                                |
      | marketplace scope              | project                                                                                                                                                                                                                                 |
      | needs reload                   | false                                                                                                                                                                                                                                   |
      | plugin components hooks        | [{"event":"PreToolUse","matcher":"Bash"}]                                                                                                                                                                                               |
      | plugin components resolved     | true                                                                                                                                                                                                                                    |
      | plugin components skills       | demo-skill                                                                                                                                                                                                                              |
      | plugin id                      | demo@fixtures                                                                                                                                                                                                                           |
      | plugin name                    | demo                                                                                                                                                                                                                                    |
      | plugin notes                   | hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays. |
      | plugin reasons                 | unsupported hooks                                                                                                                                                                                                                       |
      | plugin status                  | partially-available                                                                                                                                                                                                                     |
      | plugin version                 | 1.0.0                                                                                                                                                                                                                                   |
      | severity                       | info                                                                                                                                                                                                                                    |

  Scenario: Info on a plugin whose only hooks are a file its marketplace entry names shows the forms an entry accepts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }]
      }
      """
    Given the marketplace "fixtures" has the file "plugins/demo/extra/hooks.json" at its root with this text:
      """
      { "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "echo x" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                                                                             |
      | marketplace details autoupdate | false                                                                                                                                                                                                                                   |
      | marketplace name               | fixtures                                                                                                                                                                                                                                |
      | marketplace scope              | project                                                                                                                                                                                                                                 |
      | needs reload                   | false                                                                                                                                                                                                                                   |
      | plugin components resolved     | true                                                                                                                                                                                                                                    |
      | plugin id                      | demo@fixtures                                                                                                                                                                                                                           |
      | plugin name                    | demo                                                                                                                                                                                                                                    |
      | plugin notes                   | hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays. |
      | plugin reasons                 | unsupported hooks                                                                                                                                                                                                                       |
      | plugin status                  | unavailable                                                                                                                                                                                                                             |
      | plugin version                 | 1.0.0                                                                                                                                                                                                                                   |
      | severity                       | info                                                                                                                                                                                                                                    |

  Scenario: Installing a plugin whose marketplace entry names a hooks file without --partial fails as partially available
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }]
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | hint            |
      | fixtures         | project           | demo@fixtures | demo | partially-available | unsupported hooks | partial-install |
    Then the project scope has no installed plugins

  Scenario: Installing with --partial a plugin whose marketplace entry names a hooks file runs the hooks of hooks/hooks.json
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }]
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name   | event            | matcher |
      | e-file | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --partial"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | f-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on a plugin whose marketplace entry sets strict false and declares hooks beside a plugin.json names it unavailable
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "strict": false, "hooks": { "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "echo x" }] }] } }]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                          |
      | marketplace details autoupdate | false                                                                                                                                                                                |
      | marketplace name               | fixtures                                                                                                                                                                             |
      | marketplace scope              | project                                                                                                                                                                              |
      | needs reload                   | false                                                                                                                                                                                |
      | plugin components resolved     | true                                                                                                                                                                                 |
      | plugin components skills       | demo-skill                                                                                                                                                                           |
      | plugin id                      | demo@fixtures                                                                                                                                                                        |
      | plugin name                    | demo                                                                                                                                                                                 |
      | plugin notes                   | Plugin demo has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location. |
      | plugin reasons                 | invalid manifest                                                                                                                                                                     |
      | plugin status                  | unavailable                                                                                                                                                                          |
      | plugin version                 | 1.0.0                                                                                                                                                                                |
      | severity                       | info                                                                                                                                                                                 |

  Scenario: Installing a plugin whose marketplace entry sets strict false and declares skills beside a plugin.json is refused
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "strict": false, "skills": ["./skills/demo-skill"] }]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons          | cause chain                                                                                                                                                                          | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | invalid manifest | Plugin demo has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location. | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: Installing a plugin runs the hooks of every source in the same session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name    | event            | matcher |
      | x-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event      | matcher |
      | e-guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs in any order:
      | event            | session | prompt       | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | f-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | x-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | m-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse       | first   |              | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | e-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Reinstalling a plugin runs the hooks of every source in the same session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name    | event            | matcher |
      | x-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event      | matcher |
      | e-guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs in any order:
      | event            | session | prompt       | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | f-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | x-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | m-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse       | first   |              | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | e-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Enabling a disabled plugin runs the hooks of every source in the same session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name    | event            | matcher |
      | x-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event      | matcher |
      | e-guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has run "/claude:plugin enable demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs in any order:
      | event            | session | prompt       | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | f-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | x-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | m-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse       | first   |              | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | e-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Updating a plugin runs the hooks of every source its new version declares in the same session
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name    | event            | matcher |
      | x-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event      | matcher |
      | e-guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.1.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name    | event            | matcher |
      | x-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event      | matcher |
      | e-guard | PreToolUse | Bash    |
    Given the user has run "/claude:plugin update demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs in any order:
      | event            | session | prompt       | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | f-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | x-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | run the echo |           |              |                               | {project dir} |                 | m-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse       | first   |              | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | e-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on a plugin with every hook source lists the composed hooks
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/hooks.json", each recording its runs:
      | name    | event            | matcher |
      | x-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event      | matcher |
      | e-guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                      |
      | marketplace details autoupdate | false                                                                                                                            |
      | marketplace name               | fixtures                                                                                                                         |
      | marketplace scope              | project                                                                                                                          |
      | needs reload                   | false                                                                                                                            |
      | plugin components hooks        | [{"event":"UserPromptSubmit"},{"event":"UserPromptSubmit"},{"event":"UserPromptSubmit"},{"event":"PreToolUse","matcher":"Bash"}] |
      | plugin components resolved     | true                                                                                                                             |
      | plugin components skills       | demo-skill                                                                                                                       |
      | plugin id                      | demo@fixtures                                                                                                                    |
      | plugin name                    | demo                                                                                                                             |
      | plugin reasons                 |                                                                                                                                  |
      | plugin status                  | available                                                                                                                        |
      | plugin version                 | 1.0.0                                                                                                                            |
      | severity                       | info                                                                                                                             |

  Scenario: Installing a plugin whose manifest hooks path leaves the plugin is refused
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./../x.json" }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons           | cause chain                                        | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | unavailable | unsupported hooks | Path escapes plugin directory: ./../x.json (hooks) | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: Info on a plugin whose named hooks file is not a JSON object shows Claude Code's reason
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "./extra/hooks.json" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file "extra/hooks.json" with this text:
      """
      []
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                        |
      | marketplace details autoupdate | false                                                              |
      | marketplace name               | fixtures                                                           |
      | marketplace scope              | project                                                            |
      | needs reload                   | false                                                              |
      | plugin components resolved     | true                                                               |
      | plugin components skills       | demo-skill                                                         |
      | plugin id                      | demo@fixtures                                                      |
      | plugin name                    | demo                                                               |
      | plugin notes                   | ./extra/hooks.json: Invalid input: expected object, received array |
      | plugin reasons                 | unsupported hooks                                                  |
      | plugin status                  | unavailable                                                        |
      | plugin version                 | 1.0.0                                                              |
      | severity                       | info                                                               |

  Scenario: A marketplace entry event of an empty list clears that event and keeps the other events
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name    | event            | matcher |
      | f-guard | UserPromptSubmit |         |
      | f-pre   | PreToolUse       | Bash    |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "hooks": { "UserPromptSubmit": [] } }]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID | tool input                    | tool name | tool use id  |
      | PreToolUse | first   | {project dir} |                 | f-pre     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   | {"command":"echo from-model"} | Bash      | {tool use 1} |

  Scenario: A marketplace entry with empty hooks beside a plugin.json leaves the hooks of the plugin running
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name    | event            | matcher |
      | m-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0", "hooks": {} }]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | m-guard   | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on a plugin with no plugin.json whose hooks/hooks.json fails the hook schema names it unavailable
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has no plugin.json
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "Stop": "not-an-array" } }
      """
    Given the marketplace entry of the plugin "demo" of the marketplace "fixtures" declares these hooks inline, each recording its runs:
      | name    | event            | matcher |
      | e-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                              |
      | marketplace details autoupdate | false                                                    |
      | marketplace name               | fixtures                                                 |
      | marketplace scope              | project                                                  |
      | needs reload                   | false                                                    |
      | plugin components resolved     | true                                                     |
      | plugin components skills       | demo-skill                                               |
      | plugin id                      | demo@fixtures                                            |
      | plugin name                    | demo                                                     |
      | plugin notes                   | hooks.json failed schema validation: Stop: must be array |
      | plugin reasons                 | unsupported hooks                                        |
      | plugin status                  | unavailable                                              |
      | plugin version                 | 1.0.0                                                    |
      | severity                       | info                                                     |

  Scenario: A plugin whose plugin.json hooks field is a list of two files and an inline object runs the hooks of each element
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": ["./extra/first.json", "./extra/second.json"] }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/first.json", each recording its runs:
      | name        | event            | matcher |
      | first-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks in the file "extra/second.json", each recording its runs:
      | name         | event            | matcher |
      | second-guard | UserPromptSubmit |         |
    Given the published plugin "demo" of the marketplace "fixtures" declares these hooks inline in its plugin.json, each recording its runs:
      | name         | event            | matcher |
      | inline-guard | UserPromptSubmit |         |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs in any order:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | first-guard  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say done | {project dir} |                 | second-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say done | {project dir} |                 | inline-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A hooks/hooks.json with a description beside its hooks installs without --partial and its hooks run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "description": "Notes each prompt.",
        "hooks": {
          "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "printf ran >> prompts.txt" }] }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    When the user prompts "say done"
    Then the project directory holds the file "prompts.txt" with the text "ran"
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A hooks/hooks.json with an event that Claude Code does not know installs with --partial and its other hooks run
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "NotAnEvent": [{ "hooks": [{ "type": "command", "command": "printf unknown >> prompts.txt" }] }],
          "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "printf ran >> prompts.txt" }] }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | hint            |
      | fixtures         | project           | demo@fixtures | demo | partially-available | unsupported hooks | partial-install |
    When the user runs "/claude:plugin install demo@fixtures --scope project --partial"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status              | reasons           | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | partially-installed | unsupported hooks | project | 1.0.0   |
    When the user reloads pi
    When the user prompts "say done"
    Then the project directory holds the file "prompts.txt" with the text "ran"
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A bare event map in hooks/hooks.json installs and its hook runs
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "printf ran >> prompts.txt" }] }]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    When the user prompts "say done"
    Then the project directory holds the file "prompts.txt" with the text "ran"
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
