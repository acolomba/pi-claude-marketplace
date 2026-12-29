Feature: Slash command fork

  A command whose frontmatter says context fork runs its body in a pi-subagents child, when the user
  types it or the model runs it, and the child's result reaches the conversation. A scripted model
  stands in for a real one, and a local marketplace for a published one.

  Background:
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "review" with this command file:
      """
      ---
      description: Reviews the code.
      context: fork
      background: false
      ---

      Review $ARGUMENTS.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi

  Scenario: A typed command that forks with background false runs its body in a child and puts the result in the conversation
    Given the scripted model plays these steps:
      | reply               |
      | The parser is fine. |
      | Good.               |
    When the user prompts "/demo:review the parser"
    Then the model receives these calls:
      | call | role | text                    |
      | 1    | user | task Review the parser. |
    When the user prompts "And then?"
    Then the model receives these calls:
      | call | role | text                                |
      | 2    | user | /demo:review\n\nThe parser is fine. |
      | 2    | user | And then?                           |

  Scenario: The model's run_plugin_command call for a command that forks waits for the child and gets its result
    Given the scripted model plays these steps:
      | reply               | tool               | arguments                                     |
      |                     | run_plugin_command | {"command":"demo:review","args":"the parser"} |
      | The parser is fine. |                    |                                               |
      | Noted.              |                    |                                               |
    When the user prompts "Review the parser for me."
    Then the model receives these calls:
      | call | role        | text                                                                                                           |
      | 1    | user        | Review the parser for me.                                                                                      |
      | 2    | user        | task Review the parser.                                                                                        |
      | 3    | user        | Review the parser for me.                                                                                      |
      | 3    | assistant   | tool call run_plugin_command {"command":"demo:review","args":"the parser"}                                     |
      | 3    | tool result | run_plugin_command returned: Skill "demo:review" completed (forked execution).\n\nResult:\nThe parser is fine. |

  Scenario: A typed command that forks to the plugin agent of its own name runs its body in a child of that agent (D-RG6-03)
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description        | tools | body                     |
      | reviewer.md | reviewer | Reviews the notes. | Read  | Read first, then answer. |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "reviewer" with this command file:
      """
      ---
      description: Reviews the notes.
      context: fork
      agent: demo:reviewer
      background: false
      ---

      Check the notes.
      """
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               |
      | The notes are fine. |
    When the user prompts "/demo:reviewer"
    Then the model receives these calls:
      | call | role | text                  |
      | 1    | user | task Check the notes. |
    Then the agent's model call 1 runs on the body of the agent file "pi-claude-marketplace-demo-reviewer.md" of the project scope, which reads:
      """
      Read first, then answer.
      """
    Then the agent's model call 1 is offered these of the tools an agent can name:
      | tool |
      | read |

  Scenario: A typed command that forks gives its child a saved value letter for letter (D-PO2-02)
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
      context: fork
      background: false
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  |
      | Noted. |
    When the user prompts "/demo:options"
    Then the model receives these calls:
      | call | role | text                                                               |
      | 1    | user | task Note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran` |
    Then the project has no file "option-ran"

  Scenario: A fork that run_plugin_command starts gives its child a saved value letter for letter (D-PO2-02)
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
      context: fork
      background: false
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply             | tool               | arguments                  |
      |                   | run_plugin_command | {"command":"demo:options"} |
      | The note is long. |                    |                            |
      | Noted.            |                    |                            |
    When the user prompts "Report the option."
    Then the model receives these calls:
      | call | role        | text                                                                                                          |
      | 1    | user        | Report the option.                                                                                            |
      | 2    | user        | task Note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`                                            |
      | 3    | user        | Report the option.                                                                                            |
      | 3    | assistant   | tool call run_plugin_command {"command":"demo:options"}                                                       |
      | 3    | tool result | run_plugin_command returned: Skill "demo:options" completed (forked execution).\n\nResult:\nThe note is long. |
    Then the project has no file "option-ran"
