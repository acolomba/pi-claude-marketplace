Feature: Slash command options

  A command's content shows a plugin option with the value that the user saved,
  or else as the plugin's manifest declares it. A scripted model stands in for
  a real one, and a local marketplace for a published one.

  Scenario: A typed command shows a plugin option's default and hides a sensitive one (PG-CORE-03, D-PG10-09)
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
          "token": { "type": "string", "title": "Token", "description": "The token.", "default": "abc123", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "options" with this command file:
      """
      ---
      description: Reports the options.
      ---

      Mode ${user_config.mode}, token ${user_config.token}.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:options"
    Then the model receives these calls:
      | call | role | text                                                                         |
      | 1    | user | Mode fast, token [sensitive option 'token' not available in skill content]. |

  Scenario: A typed command gets a saved value letter for letter, and no command in it runs (D-PO2-02)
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
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "options" with this command file:
      """
      ---
      description: Reports an option.
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:options now"
    Then the model receives these calls:
      | call | role | text                                                                            |
      | 1    | user | Note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`\n\nARGUMENTS: now |
    Then the project has no file "option-ran"

  Scenario: An option reference that the user types is filled (D-PO2-02)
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
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "echo" with this command file:
      """
      ---
      description: Reports an option.
      ---

      Echo: $ARGUMENTS
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "blue sky" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts this text:
      """
      /demo:echo ${user_config.note}
      """
    Then the model receives these calls:
      | call | role | text           |
      | 1    | user | Echo: blue sky |

  Scenario: A command that names an option does not start while the saved options cannot be read (D-PO2-07)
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
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "options" with this command file:
      """
      ---
      description: Reports an option.
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": ["demo@fixtures"]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons | scope   | cause chain | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The saved values of note cannot be read, because "pluginConfigs" in claude-plugins.json is not an object., Correct the user's claude-plugins.json, and then run /reload. | false           |       |                  |
    When the user runs "/demo:options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                                      |
      | severity     | error                                                                                                                                                            |
      | needs reload | false                                                                                                                                                            |
      | message      | Plugin option "note" has no usable value. "pluginConfigs" in claude-plugins.json is not an object. Correct the user's claude-plugins.json, and then run /reload. |
      | usage        |                                                                                                                                                                  |

  Scenario: A command that names an option does not start when the options in its install record do not parse (D-PO2-07)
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
          "note": { "type": "string", "title": "Note", "description": "A note.", "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "options" with this command file:
      """
      ---
      description: Reports an option.
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "blue sky" } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the installation record of the plugin "demo@fixtures" in the project scope holds plugin options that do not parse
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons | scope   | cause chain | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | unreadable | project | The plugin options in the install record of demo@fixtures do not parse (userConfig is not an object). Run /claude:plugin disable demo@fixtures --scope project and then /claude:plugin enable demo@fixtures --scope project to restore them. | false           |       |                  |
    When the user runs "/demo:options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                         |
      | severity     | error                                                                                                                                               |
      | needs reload | false                                                                                                                                               |
      | message      | Plugin option "note" can't be read: the options in the install record of demo@fixtures do not parse. Disable and enable the plugin to restore them. |
      | usage        |                                                                                                                                                     |

  Scenario: A typed command that needs an unset required option does not start (D-PO3-04)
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
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "options" with this command file:
      """
      ---
      description: Reports the token.
      ---

      Token: ${user_config.token}
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs "/demo:options"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                      |
      | severity     | error                                                                                                                            |
      | needs reload | false                                                                                                                            |
      | message      | Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | usage        |                                                                                                                                  |
