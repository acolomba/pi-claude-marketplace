Feature: Hook options

  A plugin's command hook gets the value that the user saved for each option
  of the plugin. The values stand in the user's claude-plugins.json. A hook
  that records each run stands in for a plugin's hook.

  Scenario: A command hook reads the saved value of a plugin option over its default (D-PO1-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: An exec-form hook gets the saved value in its command line (D-PO1-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "level": { "type": "number", "title": "Level", "description": "The level.", "default": 1 },
          "flag": { "type": "boolean", "title": "Flag", "description": "The flag.", "default": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments                                                                             |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.mode}", "--level=${user_config.level}", "--flag=${user_config.flag}"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow", "level": 3.5, "flag": true } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments                                | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_LEVEL | CLAUDE_PLUGIN_OPTION_FLAG | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook slow --level=3.5 --flag=true | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | slow                      | 3.5                        | true                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A plugin of the project reads the value that the user saved (D-PO1-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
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
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: The local file of the user and the files of a project set no option (D-PO1-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given a config in scope user and layer local, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "user-local" } } }
      }
      """
    Given a config in scope project and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "project-base" } } }
      }
      """
    Given a config in scope project and layer local, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "project-local" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A saved key that the plugin does not declare reaches its hooks (D-PO1-02)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "extra": "more" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_EXTRA | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | more                       | fast                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: Two option keys with one variable name give a hook the value of the later saved key (D-PO1-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "ab": { "type": "string", "title": "Lower", "description": "The Lower.", "default": "lower" },
          "AB": { "type": "string", "title": "Upper", "description": "The Upper.", "default": "upper" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "AB": "first", "ab": "last" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_AB | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | last                    | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A hook that names an option whose saved value does not fit does not start, and the other hooks run (D-PO1-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event            | matcher | form | arguments                        |
      | observer   | UserPromptSubmit |         |      |                                  |
      | count-hook | UserPromptSubmit |         | exec | ["--count=${user_config.count}"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 9 } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                             |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. |

  Scenario: A hook that names an option whose saved value is too long for a variable does not start, and the other hooks run (D-PO1-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "note": { "type": "string", "title": "Note", "description": "The note.", "default": "short" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event            | matcher | form | arguments                      |
      | observer  | UserPromptSubmit |         |      |                                |
      | note-hook | UserPromptSubmit |         | exec | ["--note=${user_config.note}"] |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to save "漢", 50000 times in a row, as the option "note" of the plugin "demo@fixtures"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                                  | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | note is too long for an environment variable (over 128 KB)., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                              |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "note" has no usable value. note is too long for an environment variable (over 128 KB). |

  Scenario: A saved key that is too long and not declared leaves the option that shares its variable alone (D-PO1-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "MODE": { "type": "string", "title": "Mode", "description": "The mode.", "default": "good" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event            | matcher | form | arguments                                                    |
      | mode-hook | UserPromptSubmit |         | exec | ["--mode=${user_config.MODE}", "$CLAUDE_PLUGIN_OPTION_MODE"] |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to save "漢", 50000 times in a row, as the option "mode" of the plugin "demo@fixtures"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                                                                                                                                                                  | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | mode is too long for an environment variable (over 128 KB)., /claude:plugin configure cannot save mode, because the plugin does not declare it. Change or remove the value by hand in the entry of demo@fixtures in "pluginConfigs" in the user's claude-plugins.json, and then run /reload. | false           |       |                  |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments                                        | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | mode-hook --mode=good $CLAUDE_PLUGIN_OPTION_MODE | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | good                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A shell-form hook that reads the variable of a refused option does not start (D-PO1-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event            | matcher | form   | arguments                       |
      | observer   | UserPromptSubmit |         |        |                                 |
      | count-hook | UserPromptSubmit |         | script | ["$CLAUDE_PLUGIN_OPTION_COUNT"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 9 } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                             |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. |

  Scenario: A refused option gives a hook no variable, also when the user's shell exports one (D-PO1-04)
    Given pi runs with the scripted model and the environment variable "CLAUDE_PLUGIN_OPTION_MODE" set to "from-shell"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "options": ["fast", "slow"], "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name     | event            | matcher | form | arguments |
      | observer | UserPromptSubmit |         |      |           |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "loud" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | mode must be one of: fast, slow, Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A hook that names an option does not start while pluginConfigs cannot be read, and the file keeps its bytes (D-PO1-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event            | matcher | form | arguments               |
      | observer  | UserPromptSubmit |         |      |                         |
      | mode-hook | UserPromptSubmit |         | exec | ["${user_config.mode}"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": []
      }
      """
    Given the config bytes of the user scope are remembered
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope   | cause chain                                                                                                                                                              | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The saved values of mode cannot be read, because "pluginConfigs" in claude-plugins.json is not an object., Correct the user's claude-plugins.json, and then run /reload. | false           |       |                  |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                          |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "mode" has no usable value. "pluginConfigs" in claude-plugins.json is not an object |
    Then the config bytes of the user scope are unchanged

  Scenario: A hook of a plugin installed in this session gets the value that the user saved before (D-PO1-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments               |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.mode}"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments        | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook slow | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A hook of a plugin enabled in this session gets the value that the user saved before (D-PO1-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments               |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.mode}"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the user has run "/claude:plugin enable demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments        | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook slow | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A hook of a plugin updated in this session gets the value that the user saved before (D-PO1-03)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments               |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.mode}"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments               |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.mode}"] |
    Given the user has run "/claude:plugin update demo@fixtures --scope project"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments        | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook slow | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: A hook that needs an unset required option starts only after the user set it (D-PO3-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event            | matcher | form   | arguments                       |
      | observer       | UserPromptSubmit |         |        |                                 |
      | reference-hook | UserPromptSubmit |         | exec   | ["${user_config.token}"]        |
      | variable-hook  | UserPromptSubmit |         | script | ["$CLAUDE_PLUGIN_OPTION_TOKEN"] |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                         |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    When the user reloads pi
    When the user prompts "say it again"
    Then the hooks record these runs in any order:
      | event            | session | prompt       | cwd           | transcript path | arguments                    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say it again | {project dir} |                 | observer                     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say it again | {project dir} |                 | reference-hook dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say it again | {project dir} |                 | variable-hook dummy-value-7  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the hooks show the user no messages

  Scenario: A hook that needs a sensitive option that is not set names the command that saves it (D-PO4-03, D-PO3-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true, "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event            | matcher | form   | arguments                       |
      | observer       | UserPromptSubmit |         |        |                                 |
      | reference-hook | UserPromptSubmit |         | exec   | ["${user_config.token}"]        |
      | variable-hook  | UserPromptSubmit |         | script | ["$CLAUDE_PLUGIN_OPTION_TOKEN"] |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | observer  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                                                                         |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |

  Scenario: A hook gets a saved empty text (D-PO3-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event            | matcher | form   | arguments                         |
      | reference-hook | UserPromptSubmit |         | exec   | ["[${user_config.token}]"]        |
      | variable-hook  | UserPromptSubmit |         | script | ["[$CLAUDE_PLUGIN_OPTION_TOKEN]"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs in any order:
      | event            | session | prompt   | cwd           | transcript path | arguments         | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | reference-hook [] | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                            | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say done | {project dir} |                 | variable-hook []  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo |                            | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user no messages

  Scenario: A hook gets a secret from the user's secrets file after a reload (D-PO4-01, D-PO4-02)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event            | matcher | form   | arguments                       |
      | reference-hook | UserPromptSubmit |         | exec   | ["${user_config.token}"]        |
      | variable-hook  | UserPromptSubmit |         | script | ["$CLAUDE_PLUGIN_OPTION_TOKEN"] |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 644 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } } }

      """
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say done"
    Then the hooks record these runs in any order:
      | event            | session | prompt   | cwd           | transcript path | arguments                    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | reference-hook dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say done | {project dir} |                 | variable-hook dummy-value-7  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user no messages
    Then the secrets file of the user scope has the mode 644 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } } }

      """

  Scenario: A hook gets the value of a sensitive option that stands in claude-plugins.json (D-PO4-02)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event            | matcher | form   | arguments                       |
      | reference-hook | UserPromptSubmit |         | exec   | ["${user_config.token}"]        |
      | variable-hook  | UserPromptSubmit |         | script | ["$CLAUDE_PLUGIN_OPTION_TOKEN"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say done"
    Then the hooks record these runs in any order:
      | event            | session | prompt   | cwd           | transcript path | arguments                    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | reference-hook dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say done | {project dir} |                 | variable-hook dummy-value-7  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user no messages

  Scenario: A secrets file in a project sets no option (D-PO4-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has written the secrets file of the project scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } } }

      """
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user no messages
    Then the secrets file of the project scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } } }

      """

  Scenario: A value in the secrets file wins over the one in claude-plugins.json (D-PO4-02)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name           | event            | matcher | form   | arguments                      |
      | reference-hook | UserPromptSubmit |         | exec   | ["${user_config.mode}"]        |
      | variable-hook  | UserPromptSubmit |         | script | ["$CLAUDE_PLUGIN_OPTION_MODE"] |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "plain-value-3" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "dummy-value-7" } } } }

      """
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say done"
    Then the hooks record these runs in any order:
      | event            | session | prompt   | cwd           | transcript path | arguments                    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | reference-hook dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7             | first                  | first             | 1          | 1                         | {pi pid}   |
      | UserPromptSubmit | first   | say done | {project dir} |                 | variable-hook dummy-value-7  | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7             | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: The secret wins when two option keys give a hook one variable (D-PO4-04)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "ab": { "type": "string", "title": "Lower", "description": "The Lower.", "default": "lower" },
          "AB": { "type": "string", "title": "Upper", "description": "The Upper.", "default": "upper" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "ab": "plain-value-3" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "AB": "dummy-value-7" } } } }

      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_AB | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7           | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: Only the hooks that need a sensitive option wait while the secrets file cannot be read (D-PO4-02)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name       | event            | matcher | form | arguments                |
      | token-hook | UserPromptSubmit |         | exec | ["${user_config.token}"] |
      | mode-hook  | UserPromptSubmit |         | exec | ["${user_config.mode}"]  |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": dummy-value-7 } } } }
      """
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                          | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | The saved values of token cannot be read, because claude-plugins.secrets.json cannot be read., Correct the user's claude-plugins.secrets.json, and then run /reload. | false           |       |                  |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments      | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | mode-hook slow | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    Then the hooks show the user these messages:
      | severity | text                                                                                                                              |
      | info     | UserPromptSubmit hook error: Failed to run: Plugin option "token" has no usable value. claude-plugins.secrets.json cannot be read |

  Scenario: A plugin from another source with the same names gets no saved value (OPTST-06, D-PO-06)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event            | matcher | form | arguments |
      | user-hook | UserPromptSubmit |         | exec | []        |
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "other" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "Someone else" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "other" has these hooks, each recording its runs:
      | name         | event            | matcher | form | arguments |
      | project-hook | UserPromptSubmit |         | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | user-hook    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo       | slow                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    When the user runs "/claude:plugin disable demo@fixtures --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | disabled |         | user  | 1.0.0   |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session reports no results
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                     | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | project-hook | {project dir}      | {home}/marketplaces/other/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | fast                      | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role      | text     |
      | 2    | user      | say done |
      | 2    | assistant | Done.    |
      | 2    | user      | say done |

  Scenario: A hook of a plugin that import installs gets the secret that the user saved before (D-PO1-03, D-PO4-01)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments                |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.token}"] |
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true },
        "extraKnownMarketplaces": { "fixtures": { "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" } } }
      }
      """
    Given the user has run "/claude:plugin import --scope user", which did not fail
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments                 | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: A hook gets the saved secret after a project install from a marketplace that only the user scope has (D-PO-06)
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments                |
      | option-hook | UserPromptSubmit |         | exec | ["${user_config.token}"] |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } } } }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments                 | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | option-hook dummy-value-7 | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
