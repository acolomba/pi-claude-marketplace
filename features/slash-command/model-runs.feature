Feature: Slash command model runs

  The model can run an installed command, receive its current shell output and avoid
  duplicate instructions. A local marketplace and a scripted model stand in for published
  plugins and a live model.

  Background:
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      ---

      Deploy $ARGUMENTS now. Status: !`printf ran`
      """

  Scenario: The model is offered a tool that lists the described commands
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "advise" with this command file:
      """
      ---
      when_to_use: Use when the user asks for advice.
      ---

      Give advice.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "plain" with this command file:
      """
      Plain body.
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "manual" with this command file:
      """
      ---
      description: Runs by hand only.
      disable-model-invocation: true
      ---

      Manual body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
    When the user prompts "hello"
    Then the model receives these calls:
      | call | role | text  |
      | 1    | user | hello |
    Then the model call 1 is offered the tool "run_plugin_command" with this description:
      """
      Run a slash command of an installed Claude Code plugin when the user's request matches it. The result is the command's instructions with the arguments filled in. Follow them as if the user had typed the command. Its !`command` lines run unless disabled.

      The following commands are available:
      - demo:advise: Give advice. - Use when the user asks for advice.
      - demo:deploy: Deploys the branch.
      """

  Scenario: The model gets the command arguments and the current shell output through the tool
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool               | arguments                                     |
      |           | run_plugin_command | {"command":"demo:deploy","args":"production"} |
      | Deployed. |                    |                                               |
    When the user prompts "Deploy to production."
    Then the model receives these calls:
      | call | role        | text                                                                       |
      | 1    | user        | Deploy to production.                                                      |
      | 2    | user        | Deploy to production.                                                      |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:deploy","args":"production"} |
      | 2    | tool result | run_plugin_command returned: Deploy production now. Status: ran            |

  Scenario: The model gets a reminder until the command produces different output
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "status" described as "Checks progress." with this body:
      """
      Status: !`printf x >> progress; if [ "$(wc -c < progress)" -lt 3 ]; then printf waiting; else printf complete; fi`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool               | arguments                 |
      |       | run_plugin_command | {"command":"demo:status"} |
      |       | run_plugin_command | {"command":"demo:status"} |
      |       | run_plugin_command | {"command":"demo:status"} |
      | Done. |                    |                           |
    When the user prompts "Check progress three times."
    Then the model receives these calls:
      | call | role        | text                                                                  |
      | 1    | user        | Check progress three times.                                           |
      | 2    | user        | Check progress three times.                                           |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:status"}                |
      | 2    | tool result | run_plugin_command returned: Status: waiting                          |
      | 3    | user        | Check progress three times.                                           |
      | 3    | assistant   | tool call run_plugin_command {"command":"demo:status"}                |
      | 3    | tool result | run_plugin_command returned: Status: waiting                          |
      | 3    | assistant   | tool call run_plugin_command {"command":"demo:status"}                |
      | 3    | tool result | run_plugin_command returned: Command "demo:status" is already loaded. |
      | 4    | user        | Check progress three times.                                           |
      | 4    | assistant   | tool call run_plugin_command {"command":"demo:status"}                |
      | 4    | tool result | run_plugin_command returned: Status: waiting                          |
      | 4    | assistant   | tool call run_plugin_command {"command":"demo:status"}                |
      | 4    | tool result | run_plugin_command returned: Command "demo:status" is already loaded. |
      | 4    | assistant   | tool call run_plugin_command {"command":"demo:status"}                |
      | 4    | tool result | run_plugin_command returned: Status: complete                         |

  Scenario: The model cannot run a shell command that the project disabled
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "report" described as "Reports progress." with this body:
      """
      Status: !`touch report-ran`
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given a config in scope project and layer local, with this text:
      """
      {"disableSkillShellExecution":true}
      """
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool               | arguments                 |
      |        | run_plugin_command | {"command":"demo:report"} |
      | Noted. |                    |                           |
    When the user prompts "Report progress."
    Then the model receives these calls:
      | call | role        | text                                                                              |
      | 1    | user        | Report progress.                                                                  |
      | 2    | user        | Report progress.                                                                  |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:report"}                            |
      | 2    | tool result | run_plugin_command returned: Status: [shell command execution disabled by policy] |
    Then the project has no file "report-ran"

  Scenario: The model gets the project directory of a user-scope command through the tool (PG-CORE-05)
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
      | reply  | tool               | arguments                |
      |        | run_plugin_command | {"command":"demo:where"} |
      | Noted. |                    |                          |
    When the user prompts "Where is the project?"
    Then the model receives these calls:
      | call | role        | text                                                  |
      | 1    | user        | Where is the project?                                 |
      | 2    | user        | Where is the project?                                 |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:where"} |
      | 2    | tool result | run_plugin_command returned: project {project dir}    |

  Scenario Outline: The tool refuses a command that only the user may run
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "manual" with this command file:
      """
      ---
      description: Runs by hand only.
      disable-model-invocation: <setting>
      ---

      Manual body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                 |
      |          | run_plugin_command | {"command":"demo:manual"} |
      | Refused. |                    |                           |
    When the user prompts "Run the manual command."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                   |
      | 1    | user        | Run the manual command.                                                                                                                                                                                                                                                                                                |
      | 2    | user        | Run the manual command.                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:manual"}                                                                                                                                                                                                                                                                 |
      | 2    | tool result | run_plugin_command failed: Command demo:manual cannot be used with run_plugin_command due to disable-model-invocation. Ask the user to run /demo:manual themselves; it cannot be invoked via run_plugin_command. Do not replicate this command's workflow by other means; it is reserved for explicit user invocation. |

    Examples:
      | setting |
      | true    |
      | YES     |
      | on      |
      | 1       |

  Scenario: A new session after the plugin's commands are gone no longer offers the tool
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Hello. |
      | Again. |
    Given the user has prompted "hello"
    Given the user has run "/claude:plugin uninstall demo@fixtures --scope project"
    Given the user has started a new pi session
    When the user prompts "hello again"
    Then the model receives these calls:
      | call | role | text        |
      | 2    | user | hello again |
    Then the model call 2 is not offered the tool "run_plugin_command"

  Scenario: A command that the user may not type is refused when typed and runs through run_plugin_command
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "hidden" with this command file:
      """
      ---
      description: Runs the hidden check.
      user-invocable: false
      ---

      Run the hidden check.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply | tool               | arguments                 |
      |       | run_plugin_command | {"command":"demo:hidden"} |
      | Done. |                    |                           |
    When the user prompts "/demo:hidden"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /demo:hidden

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:hidden" skill for you.
      """
    When the user prompts "Run the hidden check for me."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                |
      | 1    | user        | /demo:hidden\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:hidden" skill for you. |
      | 1    | user        | Run the hidden check for me.                                                                                                        |
      | 2    | user        | /demo:hidden\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:hidden" skill for you. |
      | 2    | user        | Run the hidden check for me.                                                                                                        |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:hidden"}                                                                              |
      | 2    | tool result | run_plugin_command returned: Run the hidden check.                                                                                  |

  Scenario: A command that neither the user nor the model may start is refused when typed and refused by run_plugin_command
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "locked" with this command file:
      """
      ---
      description: Runs for nobody.
      user-invocable: false
      disable-model-invocation: true
      ---

      Locked body.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                 |
      |          | run_plugin_command | {"command":"demo:locked"} |
      | Refused. |                    |                           |
    When the user prompts "/demo:locked"
    Then the turn calls no model and posts one refusal message with this content:
      """
      /demo:locked

      This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:locked" skill for you.
      """
    When the user prompts "Run the locked command."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                                                                                                                                   |
      | 1    | user        | /demo:locked\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:locked" skill for you.                                                                                                                                                                                    |
      | 1    | user        | Run the locked command.                                                                                                                                                                                                                                                                                                |
      | 2    | user        | /demo:locked\n\nThis skill can only be invoked by Claude, not directly by users. Ask Claude to use the "demo:locked" skill for you.                                                                                                                                                                                    |
      | 2    | user        | Run the locked command.                                                                                                                                                                                                                                                                                                |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:locked"}                                                                                                                                                                                                                                                                 |
      | 2    | tool result | run_plugin_command failed: Command demo:locked cannot be used with run_plugin_command due to disable-model-invocation. Ask the user to run /demo:locked themselves; it cannot be invoked via run_plugin_command. Do not replicate this command's workflow by other means; it is reserved for explicit user invocation. |

  Scenario: The model gets a saved value letter for letter from a command that it runs (D-PO2-02)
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
      | reply  | tool               | arguments                  |
      |        | run_plugin_command | {"command":"demo:options"} |
      | Noted. |                    |                            |
    When the user prompts "Report the option."
    Then the model receives these calls:
      | call | role        | text                                                                                       |
      | 1    | user        | Report the option.                                                                         |
      | 2    | user        | Report the option.                                                                         |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:options"}                                    |
      | 2    | tool result | run_plugin_command returned: Note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran` |
    Then the project has no file "option-ran"

  Scenario: The model reads the reason why a command does not start (D-PO2-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "required": false }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "options" with this command file:
      """
      ---
      description: Reports the count.
      disallowed-tools: Write
      ---

      Count: ${user_config.count}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 9 } } }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the scripted model plays these steps:
      | reply  | tool               | arguments                                |
      |        | run_plugin_command | {"command":"demo:options"}               |
      |        | write              | {"path":"notes.txt","content":"changed"} |
      | Noted. |                    |                                          |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                             | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | warning  | false        | A plugin operation needs attention. | Reconcile   | 0              | 1              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                                                                                                                                | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid options | project | count: It takes a number between 1 and 5., Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. | false           |       |                  |
    When the user prompts "Report the count."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                                                                            |
      | 1    | user        | Report the count.                                                                                                                                                                                               |
      | 2    | user        | Report the count.                                                                                                                                                                                               |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:options"}                                                                                                                                                         |
      | 2    | tool result | run_plugin_command failed: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | 3    | user        | Report the count.                                                                                                                                                                                               |
      | 3    | assistant   | tool call run_plugin_command {"command":"demo:options"}                                                                                                                                                         |
      | 3    | tool result | run_plugin_command failed: Plugin option "count" has no usable value. count: It takes a number between 1 and 5. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
      | 3    | assistant   | tool call write {"path":"notes.txt","content":"changed"}                                                                                                                                                        |
      | 3    | tool result | write returned: Successfully wrote to notes.txt                                                                                                                                                                 |

  Scenario: The model gets the refusal of a command that needs an unset required option (D-PO3-04)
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
    Given the scripted model plays these steps:
      | reply  | tool               | arguments                  |
      |        | run_plugin_command | {"command":"demo:options"} |
      | Noted. |                    |                            |
    When the user prompts "Report the token."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                        |
      | 1    | user        | Report the token.                                                                                                                                           |
      | 2    | user        | Report the token.                                                                                                                                           |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:options"}                                                                                                     |
      | 2    | tool result | run_plugin_command failed: Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload. |
