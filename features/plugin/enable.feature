Feature: Plugin enable

  Enabling a plugin acts on the layer the command names and materializes the plugin again.
  The scenarios run the extension in Pi's terminal and in headless modes,
  and use a local marketplace in place of a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the project scope

  Scenario: A local enable refuses to leave a user plugin hidden by the project base config
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   | false   |
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin enable demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                                                   | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | requires config | project | Both project layers disable demo@fixtures. Remove the override from one file before enabling it in the other. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    When the user reloads pi
    Then the session offers no skills

  Scenario: A project must restore a user plugin's dependency before restoring the plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons                | scope   | cause chain                             | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | failed | dependency unsatisfied | project | Enable lib@tools first, then app@tools. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    When the user reloads pi
    Then the session offers no skills

  Scenario: A project restores a user plugin without adding its marketplace
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace remove fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the config and installation record bytes of the user scope are unchanged
    Then the "claude-plugins.json" file of the project scope declares no plugins
    Then the "claude-plugins.json" file of the project scope declares no marketplaces
    Then the project scope holds no marketplace record
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Enable restores the model mapping from the last update
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the published plugin "app" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | model  | body             |
      | helper.md | helper | Helps with the task. | opus   | Answer the task. |
    Given the published plugin "lib" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | model  | body             |
      | helper.md | helper | Helps with the task. | sonnet | Answer the task. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install app@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install app@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 2.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the published plugin "app" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | model  | body             |
      | helper.md | helper | Helps with the task. | sonnet | Answer the task. |
    Given the published plugin "lib" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | model  | body             |
      | helper.md | helper | Helps with the task. | sonnet | Answer the task. |
    Given the user has run "/claude:plugin update app@fixtures --scope project --map-model", which warned
    Given the user has run "/claude:plugin disable app@fixtures --scope project"
    Given the user has run "/claude:plugin disable lib@fixtures --scope project"
    When the user runs "/claude:plugin enable app@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons                                  | scope   | version |
      | fixtures         | project           | app@fixtures | app          | installed | requires pi-subagents                    | project | 2.0.0   |
      | fixtures         | project           | lib@fixtures | lib@fixtures | installed | dependency enabled, requires pi-subagents | project | 1.2.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@fixtures | 2.0.0   | true    |
      | lib@fixtures | 1.2.0   | true    |
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-app-helper.md" with this text:
      """
      ---
      name: app:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-app-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: app
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/app/agents/helper.md
        originalModel: sonnet
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-lib-helper.md" with this text:
      """
      ---
      name: lib:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-lib-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: lib
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/lib/agents/helper.md
        originalModel: sonnet
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """
    Then the agents folder of the user scope holds the file "pi-claude-marketplace-app-helper.md" with this text:
      """
      ---
      name: app:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-app-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: app
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/app/agents/helper.md
        originalModel: opus
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  Scenario: An agent keeps its model after reinstall, disable and enable
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description          | model  | body             |
      | helper.md | helper | Helps with the task. | sonnet | Answer the task. |
    Given the user has run "/claude:plugin install demo@fixtures --scope project --map-model", which warned
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the user has run "/claude:plugin enable demo@fixtures --scope project", which warned
    When the user reloads pi
    Then the agents folder of the project scope holds the file "pi-claude-marketplace-demo-helper.md" with this text:
      """
      ---
      name: demo:helper
      description: Helps with the task.
      aliases: pi-claude-marketplace-demo-helper
      allowNestedSubagents: true
      systemPromptMode: replace
      inheritProjectContext: true
      inheritGlobalContext: true
      inheritSkills: true
      provenance:
        generatedBy: pi-claude-marketplace
        sourcePlugin: demo
        sourceAgent: helper
        sourcePath: {home}/marketplaces/fixtures/plugins/demo/agents/helper.md
        originalModel: sonnet
        droppedFields: []
        droppedTools: []
        warnings: []
      ---

      Answer the task.
      """

  Scenario: Enabling a plugin moves its components to a new plugin.json name
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version | component names from | component names to |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   | demo                 | tools              |
    When the user reloads pi
    Then the session offers these skills:
      | command                 | description            |
      | /skill:tools-demo-skill | A skill of demo 1.0.0. |

  Scenario: Enabling without --local a plugin disabled with --local fails as plugin in local layer only
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project --local"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                    | scope   | cause chain                                                                                                                    | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | plugin in local layer only | project | The plugin demo@fixtures is declared only in the local config (claude-plugins.local.json). Run the command again with --local. | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | false   |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    When the user reloads pi
    Then the session offers no skills

  Scenario: Enabling without --local a plugin the local layer disables fails as disabled in local layer
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project --local"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                 | scope   | cause chain                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | disabled in local layer | project | Run the command again with --local to enable it. | false           |       |                  |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | false   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user reloads pi
    Then the session offers no skills

  Scenario: Enabling a plugin fails as an invalid manifest and changes nothing while the local config cannot be read (LAYER-04, CFG-03)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install pp@fixtures --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given a config in scope project and layer local, with this text:
      """
      { not json
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid manifest | project | Config file "claude-plugins.local.json" failed schema validation. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope holds this text:
      """
      { not json
      """
    Then the project scope stages these skills and prompts:
      | kind  | name     |
      | skill | pp-skill |

  Scenario: Enabling a plugin with --local fails as an invalid manifest and changes nothing while the base config cannot be read (LAYER-04, CFG-03)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
      | pp   | 1.0.0   |
    Given the user has run "/claude:plugin install pp@fixtures --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project --local"
    Given a config in scope project and layer base, with this text:
      """
      { not json
      """
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin enable demo@fixtures --scope project --local"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons          | scope   | cause chain                                                 | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid manifest | project | Config file "claude-plugins.json" failed schema validation. | false           |       |                  |
    Then the config and installation record bytes of the project scope are unchanged
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | false   |
    Then the "claude-plugins.local.json" file of the project scope declares these marketplaces:
      | name     | source                       |
      | fixtures | {home}/marketplaces/fixtures |
    Then the project scope stages these skills and prompts:
      | kind  | name     |
      | skill | pp-skill |

  Scenario: Enabling a disabled plugin offers its skills again and keeps one installation record
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Enabling a disabled plugin with a prompt hook on SessionStart names the hook type mismatch
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [
            { "hooks": [{ "type": "command", "command": "true" }, { "type": "prompt", "prompt": "Check the session." }] }
          ]
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons            | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook type mismatch | project | 1.0.0   |

  Scenario: Enabling a disabled plugin with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [{ "hooks": [{ "type": "command", "command": "true" }] }],
          "PostModelSwitch": [{ "matcher": "opus", "hooks": [{ "type": "command", "command": "true" }] }]
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook matcher mismatch | project | 1.0.0   |

  Scenario: Enabling a disabled plugin whose only hook guards the Agent tool without pi-subagents names the missing companion
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Agent   |
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons               | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-subagents | project | 1.0.0   |

  Scenario: Enabling a disabled plugin whose plugin.json now names an absolute hooks path names the field and not the path
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "hooks": "/opt/author/x.json" }
      """
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons | scope   | version | cause chain                                                                          | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed |         | project | 1.0.0   | Plugin "demo" is not installable: malformed plugin.json: hooks: must start with "./" | false           |       |                  |

  Scenario: Enabling an enabled plugin is skipped as already enabled
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons         | scope   |
      | fixtures         | project           | demo@fixtures | demo | skipped | already enabled | project |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |

  Scenario: Enabling a plugin that is not installed fails as not installed
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons       | scope   |
      | fixtures         | project           | demo@fixtures | demo | skipped | not installed | project |
    Then the "claude-plugins.json" file of the project scope declares no plugins
    When the user reloads pi
    Then the session offers no skills

  Scenario: Enabling in the user scope leaves the project scope unchanged
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | false   |
    When the user starts a new pi session in another project
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |

  Scenario: Enabling in the project scope leaves the user scope unchanged
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | false   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            | enabled |
      | demo@fixtures | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
    When the user starts a new pi session in another project
    Then the session offers no skills

  Scenario: Enabling a plugin enables its disabled dependency too
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons            | scope   | version |
      | tools            | project           | app@tools | app       | installed |                    | project | 1.0.0   |
      | tools            | project           | lib@tools | lib@tools | installed | dependency enabled | project | 1.2.0   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.2.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | true    |
      | lib@tools | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |
      | /skill:lib-skill | A skill of lib 1.2.0. |

  Scenario: Enabling a git-source plugin enables the dependency its installed copy declares, not the one its marketplace now lists
    Given the git repository "app" holds these plugins:
      | name | version | path | dependencies |
      | app  | 1.0.0   |      | lib          |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.2.0   |              |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | url         | app        | true   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | url         | app        | true   |
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons            | scope   | version |
      | tools            | project           | app@tools | app       | installed |                    | project | 1.0.0   |
      | tools            | project           | lib@tools | lib@tools | installed | dependency enabled | project | 1.2.0   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.2.0   | true    |

  Scenario: Enabling a git-source plugin whose installed copy has no manifest enables the dependency its marketplace entry declares
    Given the git repository "app" holds these plugins with no manifest:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.2.0   |              |
      | kit  | 1.0.0   |              |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned | dependencies |
      | app  | url         | app        | false  | lib          |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install kit@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path | dependencies |
      | app  | 2.0.0   |      | kit          |
    Given the user has run "/claude:plugin fetch app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    Given the user has run "/claude:plugin disable kit@tools --scope project"
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons            | scope   | version          |
      | tools            | project           | app@tools | app       | installed |                    | project | {app revision 1} |
      | tools            | project           | lib@tools | lib@tools | installed | dependency enabled | project | 1.2.0            |
    Then the installation record of the project scope holds these plugins:
      | id        | version          | enabled |
      | app@tools | {app revision 1} | true    |
      | kit@tools | 1.0.0            | false   |
      | lib@tools | 1.2.0            | true    |

  Scenario: Enabling a git-source plugin follows a manifest that its installed copy links inside the copy
    Given the git repository "app" holds these plugins:
      | name | version | path | dependencies |
      | app  | 1.0.0   |      | lib          |
    Given the git repository "app" links the manifest of the plugin "app" to a file inside the plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.2.0   |              |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | url         | app        | true   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the git repository "app" holds these plugins:
      | name | version | path |
      | app  | 1.0.0   |      |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | app  | url         | app        | true   |
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons            | scope   | version |
      | tools            | project           | app@tools | app       | installed |                    | project | 1.0.0   |
      | tools            | project           | lib@tools | lib@tools | installed | dependency enabled | project | 1.2.0   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.2.0   | true    |

  Scenario: Enabling a plugin whose dependency is not installed fails as dependency unsatisfied
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin uninstall lib@tools --scope project"
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons                | scope   | cause chain                                     | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | failed | dependency unsatisfied | project | Install lib@tools first, then enable app@tools. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | false   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | false   |
    When the user reloads pi
    Then the session offers no skills

  Scenario: Enabling a plugin whose dependency its marketplace no longer lists reads that dependency's own dependencies and enables it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   | base         |
      | base | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | base | 1.0.0   |              |
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name       | status    | reasons         | scope   | version |
      | tools            | project           | app@tools  | app        | installed |                 | project | 1.0.0   |
      | tools            | project           | base@tools | base@tools | skipped   | already enabled | project | 1.0.0   |
      | tools            | project           | lib@tools  | lib@tools  | skipped   | already enabled | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | app@tools  | 1.0.0   | true    |
      | base@tools | 1.0.0   | true    |
      | lib@tools  | 1.0.0   | true    |

  Scenario: Enabling an enabled plugin whose new declaration has a missing dependency is skipped
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   |              |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons         | scope   |
      | tools            | project           | app@tools | app  | skipped | already enabled | project |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |

  Scenario: Typed Enable leaves a dependency's options for Configure
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the published plugin "lib" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "1.2.0", "userConfig": {
        "mode": { "type": "string", "title": "Mode", "description": "The mode." }
      } }
      """
    Given the user has run "/claude:plugin install app@fixtures --scope project"
    Given the user has run "/claude:plugin disable app@fixtures --scope project"
    Given the user has run "/claude:plugin disable lib@fixtures --scope project"
    When the user runs "/claude:plugin enable app@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● app v1.0.0 (installed)
        ● lib@fixtures v1.2.0 (installed) {dependency enabled}

      /reload to pick up changes
      """
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@fixtures | 1.0.0   | true    |
      | lib@fixtures | 1.2.0   | true    |

  Rule: An explicit Enable asks for missing options only in the terminal

    Background:
      Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
        """
        { "name": "demo", "version": "1.0.0", "userConfig": {
          "name": { "type": "string", "title": "Name", "description": "Your name.", "required": true },
          "key": { "type": "string", "title": "Key", "description": "Private key.", "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        } }
        """

    Scenario: Typed Enable asks for every unset option
      Given the user has run "/claude:plugin install demo@fixtures --scope project --config name=Robin"
      Given the user has run "/claude:plugin disable demo@fixtures --scope project"
      When the user runs "/claude:plugin enable demo@fixtures" in pi's terminal
      Then the plugin options show these rows:
        """
        Configure demo@fixtures [project]
        ❯ Key (key) · optional, sensitive, unset
        Mode (mode) · optional, unset
        Save
        Private key.
        ↑↓ Move · Enter Next · Esc Cancel
        """
      When the user presses "Enter" in the plugin options
      When the user types "slow" in the plugin options
      When the user presses "Enter" in the plugin options
      Then the plugin options close
      Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
        """
        { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "name": "Robin", "mode": "slow" } } }
        """

    Scenario: Cancel leaves the plugin enabled
      Given the user has run "/claude:plugin install demo@fixtures --scope project --config name=Robin"
      Given the user has run "/claude:plugin disable demo@fixtures --scope project"
      Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
        """
        { "pluginSecrets": {} }
        """
      Given the config bytes of the user scope are remembered
      When the user starts recording the plugin options
      When the user types "/claude:plugin enable demo@fixtures --scope project" in pi's terminal and presses "Enter"
      Then the plugin options show these rows:
        """
        Configure demo@fixtures [project]
        ❯ Key (key) · optional, sensitive, unset
        Mode (mode) · optional, unset
        Save
        Private key.
        ↑↓ Move · Enter Next · Esc Cancel
        """
      When the user types "J7qx96" in the plugin options
      When the user presses "Enter" in the plugin options
      When the user types "discard" in the plugin options
      When the user presses "Escape" in the plugin options
      Then the plugin options close
      Then no terminal frame or output contains "J7qx96 J7q x96"
      Then pi's terminal shows this result of the command:
        """
        ● fixtures [project]
          ● demo v1.0.0 (installed)

        /reload to pick up changes
        """
      Then the installation record of the project scope holds these plugins:
        | id            | version | enabled |
        | demo@fixtures | 1.0.0   | true    |
      Then the config bytes of the user scope are unchanged
      Then the secrets file of the user scope has the mode 600 and this text:
        """
        { "pluginSecrets": {} }
        """

    Scenario: Typed Enable skips Configure if every field has a value
      Given the user has run "/claude:plugin install demo@fixtures --scope project --config name=Robin --config mode=fast --config key=dummy-key"
      Given the user has run "/claude:plugin disable demo@fixtures --scope project"
      When the user runs "/claude:plugin enable demo@fixtures" in pi's terminal
      Then pi's terminal shows this result of the command:
        """
        ● fixtures [project]
          ● demo v1.0.0 (installed)

        /reload to pick up changes
        """
      Then the installation record of the project scope holds these plugins:
        | id            | version | enabled |
        | demo@fixtures | 1.0.0   | true    |

    Scenario: Typed Enable leaves a refused plugin disabled
      Given the user has run "/claude:plugin install demo@fixtures --scope project --local"
      Given the user has run "/claude:plugin disable demo@fixtures --scope project --local"
      When the user runs "/claude:plugin enable demo@fixtures --scope project" in pi's terminal
      Then pi's terminal shows this result of the command:
        """
        Error: A plugin operation has failed.

        ● fixtures [project]
          ⊘ demo (failed) {plugin in local layer only}
            cause: The plugin demo@fixtures is declared only in the local config (claude-plugins.local.json). Run the command
        again with --local.
        """
      Then the installation record of the project scope holds these plugins:
        | id            | version | enabled |
        | demo@fixtures | 1.0.0   | false   |

    Scenario: Noninteractive install and Enable keep their results in print mode
      Given pi runs with the scripted model and saves its session
      When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=slow" in pi's print mode
      Then pi's print mode exits with code 0 and prints nothing
      When the user runs "/claude:plugin disable demo@fixtures --scope project" in pi's print mode
      Then pi's print mode exits with code 0 and prints nothing
      Then the installation record of the project scope holds these plugins:
        | id            | version | enabled |
        | demo@fixtures | 1.0.0   | false   |
      When the user runs "/claude:plugin enable demo@fixtures --scope project" in pi's print mode
      Then pi's print mode exits with code 0 and prints nothing
      Then the installation record of the project scope holds these plugins:
        | id            | version | enabled |
        | demo@fixtures | 1.0.0   | true    |

    Scenario: Noninteractive install and Enable keep their results in rpc mode
      Given pi runs with the scripted model and saves its session
      When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=slow"
      Then the result has these fields:
        | kind                   | cascade                                                                                                                     |
        | severity               | info                                                                                                                        |
        | needs reload           | true                                                                                                                        |
        | unset options count    | 2                                                                                                                           |
        | unset options required | 1                                                                                                                           |
        | advisories             | Configuration saved., 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
      When the user runs "/claude:plugin disable demo@fixtures --scope project"
      Then the result has these fields:
        | kind         | cascade |
        | severity     | info    |
        | needs reload | true    |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status   | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | disabled |         | project | 1.0.0   |
      When the user runs "/claude:plugin enable demo@fixtures --scope project"
      Then the result has these fields:
        | kind         | cascade |
        | severity     | info    |
        | needs reload | true    |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

    Scenario: Noninteractive install and Enable keep their results in json mode
      Given pi runs with the scripted model and saves its session
      When the user runs "/claude:plugin install demo@fixtures --scope project --config mode=slow" in pi's json mode
      Then the result has these fields:
        | kind                   | cascade                                                                                                                     |
        | severity               | info                                                                                                                        |
        | needs reload           | true                                                                                                                        |
        | unset options count    | 2                                                                                                                           |
        | unset options required | 1                                                                                                                           |
        | advisories             | Configuration saved., 2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE. |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
      When the user runs "/claude:plugin disable demo@fixtures --scope project"
      Then the result has these fields:
        | kind         | cascade |
        | severity     | info    |
        | needs reload | true    |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status   | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | disabled |         | project | 1.0.0   |
      When the user runs "/claude:plugin enable demo@fixtures --scope project" in pi's json mode
      Then the result has these fields:
        | kind         | cascade |
        | severity     | info    |
        | needs reload | true    |
      Then the result lists these plugins:
        | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
        | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |

  Scenario: Enabling a disabled plugin whose plugin.json names a path with a line break shows the cause on one line
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0", "skills": "./../x\n● fake" }
      """
    When the user runs "/claude:plugin enable demo@fixtures --scope project" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Error: A plugin operation has failed.

      ● fixtures [project]
        ⊘ demo v1.0.0 (failed)
          cause: Plugin "demo" is not installable: component path for "skills" escapes plugin root: "./../x\u{A}● fake"
      """

  Scenario: Enabling the plugin that was installed first names the plugin whose hooks stop
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event      | matcher |
      | guard | PreToolUse | Bash    |
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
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
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version | cause chain                                                                                                                       | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   | the hooks of audit@shared [project] no longer run: "demo" is also the name of this plugin, and one plugin per name runs its hooks | false           |       |                  |
