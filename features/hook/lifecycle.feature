Feature: Hook lifecycle

  Of the plugins with one name, one runs its hooks.
  Each plugin verb changes which hooks of a bridged plugin run after a reload, and a marketplace
  remove stops its plugins' hooks at once. A hook that records each run stands in for a plugin's
  hook, a scripted model for a real one, and a local marketplace for a published one.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"

  Scenario: Disabling a plugin stops its hooks
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record no runs

  Scenario: Enabling a disabled plugin runs its hooks again
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has run "/claude:plugin enable demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Uninstalling a plugin stops its hooks
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record no runs

  Scenario: Updating a plugin replaces its hooks
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event      | matcher |
      | fresh-guard | PreToolUse | Bash    |
    Given the user has run "/claude:plugin update demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | fresh-guard | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A load keeps the hooks of the plugins in both scopes running (DISP-02)
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | watch | PreToolUse | Bash    |
    Given the marketplace "shared" is added to the user scope
    Given the user has run "/claude:plugin install audit@shared --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/shared/plugins/audit  | {agent dir}/pi-claude-marketplace/data/shared/audit        | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: An apply keeps the hooks of the plugins in both scopes running (DISP-02)
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | watch | PreToolUse | Bash    |
    Given the marketplace "shared" is added to the user scope
    Given the user has run "/claude:plugin install audit@shared --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    Given the user has run "/claude:plugin apply"
    When the user prompts "run the echo"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/shared/plugins/audit  | {agent dir}/pi-claude-marketplace/data/shared/audit        | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Removing a marketplace stops the hooks of its plugins at once
    Given the scripted model plays these steps:
      | reply | tool | arguments                        |
      |       | bash | {"command": "echo from-model"}   |
      | Done. |      |                                  |
      |       | bash | {"command": "echo after-remove"} |
      | Done. |      |                                  |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    When the user runs "/claude:plugin marketplace remove fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons | scope   |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled |         | project |
    When the user prompts "run the echo again"
    Then the model receives these calls:
      | call | role        | text                                           |
      | 3    | user        | run the echo                                   |
      | 3    | assistant   | tool call bash {"command":"echo from-model"}   |
      | 3    | tool result | bash returned: from-model\n                    |
      | 3    | assistant   | Done.                                          |
      | 3    | user        | run the echo again                             |
      | 4    | user        | run the echo                                   |
      | 4    | assistant   | tool call bash {"command":"echo from-model"}   |
      | 4    | tool result | bash returned: from-model\n                    |
      | 4    | assistant   | Done.                                          |
      | 4    | user        | run the echo again                             |
      | 4    | assistant   | tool call bash {"command":"echo after-remove"} |
      | 4    | tool result | bash returned: after-remove\n                  |
    Then the hooks record no runs

  Scenario: Of two plugins with one plugin.json name, the hooks of the one installed first run
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","version":"1.0.0"}
      """
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | watch | PreToolUse | Bash    |
    Given the marketplace "shared" is added to the project scope
    Given the user has run "/claude:plugin install audit@shared --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user reloads pi
    Then the session reports these results:
      | kind       | severity | needs reload | header                                  | lines                                                                                             |
      | diagnostic | warning  | false        | Plugin hooks blocked by a name conflict | audit@shared [project] does not run its hooks. demo@fixtures [project] runs the hooks for "demo". |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Disabling that plugin starts the hooks of the other at once
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","version":"1.0.0"}
      """
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | watch | PreToolUse | Bash    |
    Given the marketplace "shared" is added to the project scope
    Given the user has run "/claude:plugin install audit@shared --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                         |
      |       | bash | {"command": "echo from-model"}    |
      | Done. |      |                                   |
      |       | bash | {"command": "echo after-disable"} |
      | Done. |      |                                   |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    When the user runs "/claude:plugin disable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | disabled |         | project | 1.0.0   |
    When the user prompts "run the echo again"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                       | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                       | CLAUDE_PLUGIN_DATA                                        | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo after-disable"} | {project dir} |                 | watch     | {project dir}      | {home}/marketplaces/shared/plugins/audit | {project dir}/.pi/pi-claude-marketplace/data/shared/audit | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: The user scope's copy wins over an earlier project copy
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user reloads pi
    Then the session reports these results:
      | kind       | severity | needs reload | header                                  | lines                                                                                           |
      | diagnostic | warning  | false        | Plugin hooks blocked by a name conflict | demo@fixtures [project] does not run its hooks. demo@fixtures [user] runs the hooks for "demo". |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A copy with no hooks holds no name
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","version":"1.0.0"}
      """
    Given the marketplace "shared" is added to the user scope
    Given the user has run "/claude:plugin install audit@shared --scope user", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user prompts "run the echo"
    Then the hooks record these runs:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: The skill hooks of both run
    Given the marketplace "shared" is published as a dir source
    Given the marketplace "shared" offers these plugins:
      | name  | version |
      | audit | 1.0.0   |
      | probe | 1.0.0   |
    Given the published plugin "audit" of the marketplace "shared" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"tools","version":"1.0.0"}
      """
    Given the published plugin "audit" of the marketplace "shared" has these hooks, each recording its runs:
      | name        | event      | matcher |
      | audit-guard | PreToolUse | Bash    |
    Given the published plugin "audit" of the marketplace "shared" has the skill "lint" with these hooks, each recording its runs:
      | name     | event      | matcher |
      | lint-log | PreToolUse | Bash    |
    Given the published plugin "probe" of the marketplace "shared" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"tools","version":"1.0.0"}
      """
    Given the published plugin "probe" of the marketplace "shared" has these hooks, each recording its runs:
      | name        | event      | matcher |
      | probe-guard | PreToolUse | Bash    |
    Given the published plugin "probe" of the marketplace "shared" has the skill "scan" with these hooks, each recording its runs:
      | name     | event      | matcher |
      | scan-log | PreToolUse | Bash    |
    Given the marketplace "shared" is added to the project scope
    Given the user has run "/claude:plugin install audit@shared --scope project", which did not fail
    Given the user has run "/claude:plugin install probe@shared --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply | tool | arguments                      |
      | Done. |      |                                |
      |       | bash | {"command": "echo from-model"} |
      | Done. |      |                                |
    When the user reloads pi
    Then the session reports these results:
      | kind       | severity | needs reload | header                                  | lines                                                                                             |
      | diagnostic | warning  | false        | Plugin hooks blocked by a name conflict | probe@shared [project] does not run its hooks. audit@shared [project] runs the hooks for "tools". |
    When the user prompts "/skill:tools-lint"
    Then the hooks record no runs
    When the user prompts "/skill:tools-scan"
    Then the hooks record these runs in any order:
      | event      | session | tool name | tool use id  | tool input                    | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | guard       | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | audit-guard | {project dir}      | {home}/marketplaces/shared/plugins/audit  | {project dir}/.pi/pi-claude-marketplace/data/shared/audit  | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | lint-log    | {project dir}      | {home}/marketplaces/shared/plugins/audit  |                                                            | first                  | first             | 1          | 1                         | {pi pid}   |
      | PreToolUse | first   | Bash      | {tool use 1} | {"command":"echo from-model"} | {project dir} |                 | scan-log    | {project dir}      | {home}/marketplaces/shared/plugins/probe  |                                                            | first                  | first             | 1          | 1                         | {pi pid}   |
