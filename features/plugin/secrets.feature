Feature: Plugin secrets

  The user's secrets stand in claude-plugins.secrets.json, which only the user can read. A save of a
  sensitive option puts the value there, and every command that saves no option leaves the file as
  it is. A local marketplace stands in for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } }, "other@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-8" } } } }
      """

  Scenario Outline: A plugin keeps its saved options and its secrets after the user has run <command> twice (D-PO4-07)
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
    Given the user has run "/claude:plugin <command> --scope user", which did not fail
    Given the user has run "/claude:plugin <command> --scope user", which did not fail
    When the user reloads pi
    Then the installation record of the user scope holds these plugins:
      | id            | version   | enabled   |
      | demo@fixtures | <version> | <enabled> |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } }, "other@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-8" } } } }
      """

    Examples:
      | command                 | version | enabled |
      | update demo@fixtures    | 1.1.0   | true    |
      | reinstall demo@fixtures | 1.1.0   | true    |
      | disable demo@fixtures   | 1.0.0   | false   |
      | apply                   | 1.1.0   | true    |
      | reset                   | 1.1.0   | true    |

  Scenario: Enabling a disabled plugin keeps its saved options and its secrets (D-PO4-07)
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which did not fail
    When the user runs "/claude:plugin enable demo@fixtures --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } }, "other@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-8" } } } }
      """

  Scenario: Importing Claude Code settings that name an installed plugin keeps its saved options and its secrets (D-PO4-07)
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true, "alpha@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id             | name  | version | status    | reasons           | scope |
      | fixtures         | user              | skipped            | already added       | alpha@fixtures | alpha | 1.0.0   | installed |                   | user  |
      | fixtures         | user              | skipped            | already added       | demo@fixtures  | demo  |         | skipped   | already installed | user  |
    Then the installation record of the user scope holds these plugins:
      | id             | version | enabled |
      | alpha@fixtures | 1.0.0   | true    |
      | demo@fixtures  | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } }, "other@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-8" } } } }
      """

  Scenario: Apply keeps the saved options and the secrets of a plugin that it uninstalls (D-PO4-07)
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "plugins" member:
      """
      {}
      """
    When the user runs "/claude:plugin apply --scope user"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled |         | user  | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } }, "other@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-8" } } } }
      """

  Scenario: A load with autoapply on keeps the saved options and the secrets of a plugin that it uninstalls (D-PO4-07)
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "autoapply" member:
      """
      true
      """
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "plugins" member:
      """
      {}
      """
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled |         | user  | 1.0.0   |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } }, "other@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-8" } } } }
      """

  Scenario: An uninstall that another plugin stops keeps the saved options and the secrets (D-PO4-07)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "lib@{home}/marketplaces/tools": { "options": { "mode": "slow" } } }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "lib@{home}/marketplaces/tools": { "options": { "token": "dummy-value-7" } } } }
      """
    When the user runs "/claude:plugin uninstall lib@tools --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons           | scope | version | cause chain                                | cause truncated | leaks | rollback partial |
      | tools            | user              | lib@tools | lib  | failed | dependents remain | user  | 1.0.0   | Uninstall app@tools first, then lib@tools. | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "lib@{home}/marketplaces/tools": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "lib@{home}/marketplaces/tools": { "options": { "token": "dummy-value-7" } } } }
      """

  Scenario: Saving an option takes its old value out of the secrets file, and hooks get the new one (D-PO4-02)
    Given pi runs with the scripted model and saves its session
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {
        "note": "kept",
        "pluginSecrets": {
          "other@{home}/marketplaces/fixtures": { "options": { "mode": "dummy-value-8" } },
          "demo@{home}/marketplaces/fixtures": { "options": { "mode": "dummy-value-6", "token": "dummy-value-7" } }
        }
      }
      """
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin configure demo@fixtures mode=quick"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "quick" }, "marketplace": "fixtures" } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "note": "kept",
        "pluginSecrets": {
          "other@{home}/marketplaces/fixtures": {
            "options": {
              "mode": "dummy-value-8"
            }
          },
          "demo@{home}/marketplaces/fixtures": {
            "options": {
              "token": "dummy-value-7"
            },
            "marketplace": "fixtures"
          }
        }
      }

      """
    When the user reloads pi
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} | {session file}  | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | quick                     | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario Outline: A save changes no file while the secrets cannot be read: <fault> (D-PO4-01)
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      <text>
      """
    When the user runs "/claude:plugin configure demo@fixtures mode=quick"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | <fault>     | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      <text>
      """

    Examples:
      | text                                                                                         | fault                                                                                         |
      | { "pluginSecrets": dummy-value-7 }                                                           | claude-plugins.secrets.json cannot be read                                                    |
      | { "pluginSecrets": "dummy-value-7" }                                                         | "pluginSecrets" in claude-plugins.secrets.json is not an object                               |
      | { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": "dummy-value-7" } }                | the entry of demo@fixtures in "pluginSecrets" in claude-plugins.secrets.json is not an object |
      | { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": "dummy-value-7" } } } | "options" of demo@fixtures in claude-plugins.secrets.json is not an object                    |

  Scenario: A save that took an old value out of the secrets file and then failed says that it is gone (D-PO4-03)
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "dummy-value-6", "token": "dummy-value-7" } } } }
      """
    Given the user has moved the claude-plugins.json of the user scope to "synced.json" beside it and left a symbolic link in its place
    When the user runs "/claude:plugin configure demo@fixtures mode=quick"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                                                                                                  | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | The value of mode is not saved, and the old value of mode is gone from claude-plugins.secrets.json. Make sure that the user's claude-plugins.json is writable, and then run the command again., saveConfig contains symlink claude-plugins.json -> synced.json (parent: agent, target: claude-plugins.json). | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "options": {
              "token": "dummy-value-7"
            },
            "marketplace": "fixtures"
          }
        }
      }

      """

  Scenario: Configure saves a secret that only the user can read, and a hook gets it after a reload (D-PO4-03, D-PO4-01)
    Given pi runs with the scripted model and saves its session
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 644 and this text:
      """
      { "pluginSecrets": { "other@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-8" } } } }
      """
    Given the config bytes of the user scope are remembered
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "other@{home}/marketplaces/fixtures": {
            "options": {
              "token": "dummy-value-8"
            }
          },
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-7"
            }
          }
        }
      }

      """
    Then the config bytes of the user scope are unchanged
    When the user reloads pi
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} | {session file}  | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | slow                      | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: Configure saves each kind of secret as a text (D-PO4-01)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "pin": { "type": "number", "title": "Pin", "description": "The pin.", "min": 1, "max": 9, "sensitive": true },
          "strict": { "type": "boolean", "title": "Strict", "description": "A switch.", "sensitive": true },
          "keys": { "type": "string", "title": "Keys", "description": "The keys.", "multiple": true, "sensitive": true }
        }
      }
      """
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope user"
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures pin=7.0 strict=yes keys=dummy-value-7,dummy-value-6"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "options": {
              "token": "dummy-value-7",
              "pin": "7",
              "strict": "true",
              "keys": "dummy-value-7,dummy-value-6"
            },
            "marketplace": "fixtures"
          },
          "other@{home}/marketplaces/fixtures": {
            "options": {
              "token": "dummy-value-8"
            }
          }
        }
      }

      """
    Then the config bytes of the user scope are unchanged

  Scenario: Saving a sensitive option takes its old value out of the user's config (D-PO4-02)
    Given pi runs with the scripted model and saves its session
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope user"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      {
        "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-6" } },
        "other@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } }
      }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {}
      """
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "other@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-7"
            }
          }
        }
      }

      """
    When the user reloads pi
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} | {session file}  | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | fast                      | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |

  Scenario: In a project that Pi does not trust, configure saves an option that the plugin does not mark as sensitive in claude-plugins.json (D-PO-07)
    Given the project holds a pi settings file
    Given pi runs with the scripted model in an untrusted project
    Given the marketplace "shadow" is published as a dir source
    Given the marketplace "shadow" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "shadow" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token." }
        }
      }
      """
    Given the marketplace "shadow" is added to the project scope
    Given the user has run "/claude:plugin install demo@shadow --scope project"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/shadow": { "options": { "token": "dummy-value-6" } } } }
      """
    When the user runs "/claude:plugin configure demo@shadow token=dummy-value-7=="
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id          | name | status     | reasons | version | scope   |
      | shadow           | project           | demo@shadow | demo | configured |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      {
        "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } },
        "demo@{home}/marketplaces/shadow": { "marketplace": "shadow", "options": { "token": "dummy-value-7==" } }
      }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {}

      """

  Scenario: In a project that Pi does not trust, install saves an option that the plugin does not mark as sensitive in claude-plugins.json (D-PO-07)
    Given the project holds a pi settings file
    Given pi runs with the scripted model in an untrusted project
    Given the marketplace "shadow" is published as a dir source
    Given the marketplace "shadow" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "shadow" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token." }
        }
      }
      """
    Given the marketplace "shadow" is added to the project scope
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/shadow": { "options": { "token": "dummy-value-6" } } } }
      """
    When the user runs "/claude:plugin install demo@shadow --scope project --config token=dummy-value-7=="
    Then the command reports these results:
      | kind    | severity | needs reload | advisories           |
      | cascade | info     | true         | Configuration saved. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id          | name | status    | reasons | version | scope   |
      | shadow           | project           | demo@shadow | demo | installed |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      {
        "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } },
        "demo@{home}/marketplaces/shadow": { "marketplace": "shadow", "options": { "token": "dummy-value-7==" } }
      }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {}

      """

  Scenario Outline: The refusal of an empty value names the file that holds the saved value: <case> (D-PO4-02)
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": <options> } }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": <secrets> } } }
      """
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures <key>="
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                               | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | <key> must not be empty. To remove a saved value, delete its key from the entry of the plugin in <place>. | false           |       |                  |
    Then the config bytes of the user scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": <secrets> } } }
      """

    Examples:
      | case                                              | key   | options                   | secrets                   | place                                                                                        |
      | a secret of an option that is not sensitive now   | mode  | {}                        | {"mode":"dummy-value-7"}  | "pluginSecrets" in claude-plugins.secrets.json                                               |
      | a value of an option that is sensitive now        | token | {"token":"dummy-value-7"} | {}                        | "pluginConfigs" in claude-plugins.json                                                       |
      | a value in each file                              | mode  | {"mode":"slow"}           | {"mode":"dummy-value-7"}  | "pluginConfigs" in claude-plugins.json and in "pluginSecrets" in claude-plugins.secrets.json |
      | no saved value of an option that is not sensitive | mode  | {}                        | {"token":"dummy-value-7"} | "pluginConfigs" in claude-plugins.json                                                       |
      | no saved value of a sensitive option              | token | {"mode":"slow"}           | {}                        | "pluginSecrets" in claude-plugins.secrets.json                                               |

  Scenario: A save that stops halfway says which values are saved, and the same command completes it (D-PO4-03)
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-6" } } }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {}
      """
    Given the user has moved the claude-plugins.json of the user scope to "synced.json" beside it and left a symbolic link in its place
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7 mode=quick"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                                                                                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | The value of token is saved in claude-plugins.secrets.json, but claude-plugins.json could not be written. The value of mode is not saved. The old value of token is still in claude-plugins.json. Make sure that the user's claude-plugins.json is writable, and then run the command again., saveConfig contains symlink claude-plugins.json -> synced.json (parent: agent, target: claude-plugins.json). | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-6" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-7"
            }
          }
        }
      }

      """
    When the user puts the file "synced.json" back in the place of the link at the claude-plugins.json of the user scope
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7 mode=quick"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "quick" }, "marketplace": "fixtures" } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-7"
            }
          }
        }
      }

      """

  @mcp
  Scenario: A secret stands in the secrets file and nowhere else after every command that names the plugin (D-PO4-05)
    Given pi runs with the scripted model, the mcp implementation, and its debug log on, and saves its session
    Given the published plugin "alpha" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "alpha",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "count": { "type": "number", "title": "Count", "description": "The count.", "default": 2 }
        }
      }
      """
    Given the published plugin "alpha" of the marketplace "fixtures" has the file "skills/keyed/SKILL.md" with this text:
      """
      ---
      name: keyed
      description: Uses the token.
      ---

      Use ${user_config.token}.
      """
    Given the published plugin "alpha" of the marketplace "fixtures" has the file "agents/keyed.md" with this text:
      """
      ---
      name: keyed
      description: Uses the token.
      ---

      Use ${user_config.token}.
      """
    Given the published plugin "alpha" of the marketplace "fixtures" has the file ".mcp.json" with this text:
      """
      {
        "mcpServers": {
          "keyed": { "command": "pi-features-absent-mcp-server", "args": ["${user_config.token}"] },
          "tagged": { "command": "pi-features-absent-mcp-server", "args": ["${user_config.mode}"] }
        }
      }
      """
    Given the published plugin "alpha" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form   | stderr |
      | option-hook | UserPromptSubmit |         | script | noted  |
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {}
      """
    # Reset empties the extension's folder, so it runs before the commands
    # whose files the search below reads.
    Given the user has run "/claude:plugin install alpha@fixtures --scope user --config token=dummy-value-7 --config mode=dummy-value-3", which did not fail
    Given the user has run "/claude:plugin reset", which did not fail
    Given the user has run "/claude:plugin uninstall alpha@fixtures"
    Given the user has run "/claude:plugin install alpha@fixtures --scope user --config token=dummy-value-7 --config mode=dummy-value-3", which did not fail
    Given the user has run "/claude:plugin configure alpha@fixtures token=dummy-value-7 mode=dummy-value-3", which did not fail
    Given the user has run "/claude:plugin configure alpha@fixtures"
    Given the user has run "/claude:plugin configure alpha@fixtures token=dummy-value-7 count=many", which failed
    Given the user has run "/claude:plugin configure alpha@fixtures dummy-value-7==", which failed
    Given the user has run "/claude:plugin install alpha@fixtures --scope user --config dummy-value-7==", which failed
    Given the user has run "/claude:plugin info alpha@fixtures"
    Given the user has run "/claude:plugin list"
    Given the user has run "/claude:plugin search alpha"
    Given the user has run "/claude:plugin pending"
    Given the user has run "/claude:plugin update alpha@fixtures"
    Given the user has run "/claude:plugin fetch alpha@fixtures"
    Given the user has run "/claude:plugin reinstall alpha@fixtures", which did not fail
    Given the user has run "/claude:plugin disable alpha@fixtures"
    Given the user has run "/claude:plugin enable alpha@fixtures", which did not fail
    Given the user has run "/claude:plugin apply"
    Given the user has run "/claude:plugin marketplace info fixtures"
    Given the user has run "/claude:plugin marketplace update fixtures"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool | arguments                                                 |
      |       | bash | {"command": "env \| grep -c 'dummy-[v]alue-7' \|\| true"} |
      |       | bash | {"command": "env \| grep -c 'dummy-[v]alue-3' \|\| true"} |
      | Done. |      |                                                           |
    When the user prompts "count the values"
    Then the model receives these calls:
      | call | role        | text                                                                    |
      | 1    | user        | count the values                                                        |
      | 2    | user        | count the values                                                        |
      | 2    | assistant   | tool call bash {"command":"env \| grep -c 'dummy-[v]alue-7' \|\| true"} |
      | 2    | tool result | bash returned: 0\n                                                      |
      | 3    | user        | count the values                                                        |
      | 3    | assistant   | tool call bash {"command":"env \| grep -c 'dummy-[v]alue-7' \|\| true"} |
      | 3    | tool result | bash returned: 0\n                                                      |
      | 3    | assistant   | tool call bash {"command":"env \| grep -c 'dummy-[v]alue-3' \|\| true"} |
      | 3    | tool result | bash returned: 1\n                                                      |
    Then the hooks record these runs:
      | event            | session | prompt           | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                         | CLAUDE_PLUGIN_DATA                                    | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_COUNT | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | count the values | {project dir} | {session file}  | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/alpha | {agent dir}/pi-claude-marketplace/data/fixtures/alpha | dummy-value-3             | 2                          | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
    Then everything pi wrote to its debug log since it started holds the line "[hooks] exec: stderr (alpha/UserPromptSubmit): noted" and not "dummy-value-7"
    Then the saved session holds these results:
      | command            | kind                      | severity |
      | plugin install     | cascade                   | warning  |
      | plugin reset       | reconcile-applied-cascade | info     |
      | plugin reset       | diagnostic                | warning  |
      | plugin uninstall   | cascade                   | info     |
      | plugin install     | cascade                   | warning  |
      | plugin configure   | cascade                   | info     |
      | plugin configure   | plugin-options            | info     |
      | plugin configure   | cascade                   | error    |
      | plugin configure   | cascade                   | error    |
      | plugin install     | cascade                   | error    |
      | plugin info        | plugin-info               | info     |
      | plugin list        | cascade                   | info     |
      | plugin search      | plugin-search             | info     |
      | plugin pending     | reconcile-pending-empty   | info     |
      | plugin update      | cascade                   | info     |
      | plugin fetch       | cascade                   | info     |
      | plugin reinstall   | cascade                   | warning  |
      | plugin disable     | cascade                   | info     |
      | plugin enable      | cascade                   | warning  |
      | plugin apply       | reconcile-pending-empty   | info     |
      | marketplace info   | marketplace-info          | info     |
      | marketplace update | cascade                   | info     |
      | plugin reload      | reload-started            | info     |
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |
      | {home}/harness/hook-runs.jsonl          |
    When the user runs "/claude:plugin uninstall alpha@fixtures"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id             | name  | status      | reasons | scope | version |
      | fixtures         | user              | alpha@fixtures | alpha | uninstalled |         | user  | 1.0.0   |
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value-7":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |
      | {home}/harness/hook-runs.jsonl          |

  Scenario: A plugin from another source with the same names gets no saved secret (OPTST-06, D-PO-06)
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name      | event            | matcher | form | arguments |
      | user-hook | UserPromptSubmit |         | exec | []        |
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "token": "dummy-value-7" } }
        }
      }
      """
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
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "other" has these hooks, each recording its runs:
      | name         | event            | matcher | form | arguments |
      | project-hook | UserPromptSubmit |         | exec | []        |
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments    | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_TOKEN | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | user-hook    | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo       | slow                      | dummy-value-7              | first                  | first             | 1          | 1                         | {pi pid}   |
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

  Scenario: Two sources with one marketplace name keep their secrets in two entries (D-PO-06)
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
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {}
      """
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-value-6", which did not fail
    When the user runs "/claude:plugin install demo@fixtures --scope project --config token=dummy-value-8"
    Then the result has these fields:
      | kind                   | cascade                                                                                                        |
      | severity               | info                                                                                                           |
      | needs reload           | true                                                                                                           |
      | unset options count    | 1                                                                                                              |
      | unset options required | 0                                                                                                              |
      | advisories             | Configuration saved., 1 userConfig option not yet set -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-6"
            }
          },
          "demo@{home}/marketplaces/other": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-8"
            }
          }
        }
      }

      """

  Scenario: An entry under the marketplace name gives no secret (D-PO-06)
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@fixtures": { "token": "dummy-value-7", "options": { "token": "dummy-value-7" } }
        }
      }
      """
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-options                                                                                                                                                                                       |
      | severity     | info                                                                                                                                                                                                 |
      | needs reload | false                                                                                                                                                                                                |
      | plugin       | demo@fixtures                                                                                                                                                                                        |
      | lists        | [{"scopes":["user"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"set"},{"key":"token","title":"Token","required":false,"sensitive":true,"state":"not-set"}]}] |
