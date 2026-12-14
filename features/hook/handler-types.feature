Feature: Hook handler types

  A plugin's hooks name a handler type for each event. A hook whose type
  Claude Code does not run on its event never runs in Claude Code either, so
  it does not make the plugin partially available. The scenarios use a local
  marketplace.

  Scenario: Info on a plugin whose only hook is a prompt hook on SessionStart names it available
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "SessionStart": [{ "hooks": [{ "type": "prompt", "prompt": "Check the session." }] }] } }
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

  Scenario: Info on a plugin whose prompt hook has no prompt names it unavailable
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "UserPromptSubmit": [{ "hooks": [{ "type": "prompt" }] }] } }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                      |
      | marketplace details autoupdate | false                                                            |
      | marketplace name               | fixtures                                                         |
      | marketplace scope              | project                                                          |
      | needs reload                   | false                                                            |
      | plugin components hooks        | [{"kind":"lenient","event":"UserPromptSubmit","supported":true}] |
      | plugin components resolved     | true                                                             |
      | plugin components skills       | demo-skill                                                       |
      | plugin id                      | demo@fixtures                                                    |
      | plugin name                    | demo                                                             |
      | plugin reasons                 | unsupported hooks                                                |
      | plugin status                  | unavailable                                                      |
      | plugin version                 | 1.0.0                                                            |
      | severity                       | info                                                             |

  Scenario: Installing a plugin with a prompt hook on SessionStart names the hook type mismatch without --partial
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [{ "hooks": [{ "type": "prompt", "prompt": "Check the session." }] }],
          "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "true" }] }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons            | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | hook type mismatch | project | 1.0.0   |

  Scenario: A plugin's command hook runs while its prompt hook on SessionStart is left out
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name  | event            | matcher | type    |
      | guard | UserPromptSubmit |         | command |
      | check | SessionStart     |         | prompt  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                         | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} |                 | guard     | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {project dir}/.pi/pi-claude-marketplace/data/fixtures/demo | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Info on an installed plugin with a prompt hook on SessionStart notes the hook and its matcher
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      {
        "hooks": {
          "SessionStart": [{ "matcher": "startup", "hooks": [{ "type": "prompt", "prompt": "Check the session." }] }],
          "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "true" }] }]
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                   |
      | marketplace details autoupdate | false                                                                                                                         |
      | marketplace name               | fixtures                                                                                                                      |
      | marketplace scope              | project                                                                                                                       |
      | needs reload                   | false                                                                                                                         |
      | plugin components hooks        | [{"event":"UserPromptSubmit"}]                                                                                                |
      | plugin components resolved     | true                                                                                                                          |
      | plugin components skills       | demo-skill                                                                                                                    |
      | plugin id                      | demo@fixtures                                                                                                                 |
      | plugin name                    | demo                                                                                                                          |
      | plugin notes                   | hook on SessionStart (matcher "startup") of type "prompt" will not run: Claude Code does not run prompt hooks on SessionStart |
      | plugin reasons                 |                                                                                                                               |
      | plugin scope                   | project                                                                                                                       |
      | plugin status                  | installed                                                                                                                     |
      | plugin version                 | 1.0.0                                                                                                                         |
      | severity                       | info                                                                                                                          |
