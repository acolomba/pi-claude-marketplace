Feature: Slash command fork background

  A command whose frontmatter says context fork, with no background value, launches its child in
  the background, whether the user types the command or the model runs it. A stand-in for
  pi-subagents' launches answers each launch, and a local marketplace stands in for a published one.

  Background:
    Given pi runs with the scripted model and a stand-in for pi-subagents' launches
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "review" with this command file:
      """
      ---
      description: Reviews the code.
      context: fork
      ---

      Review $ARGUMENTS.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi

  Scenario: A typed command that forks with no background value launches a child and names its run
    When the user prompts "/demo:review the parser"
    Then the turn calls no model and posts one fork result message with this content:
      """
      /demo:review

      Running in the background as stand-in-run-1
      """

  Scenario: The model's run_plugin_command call for a command that forks in the background gets Claude Code's launch text
    Given the scripted model plays these steps:
      | reply  | tool               | arguments                                     |
      |        | run_plugin_command | {"command":"demo:review","args":"the parser"} |
      | Noted. |                    |                                               |
    When the user prompts "Review the parser for me."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                       |
      | 1    | user        | Review the parser for me.                                                                                                                                  |
      | 2    | user        | Review the parser for me.                                                                                                                                  |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:review","args":"the parser"}                                                                                 |
      | 2    | tool result | run_plugin_command returned: Skill "demo:review" launched (forked execution, running in the background).\n\nRunning in the background as stand-in-run-1 |

  Scenario: A background fork that run_plugin_command starts gives its child a saved value letter for letter (D-PO2-02)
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
      ---

      Note: ${user_config.note}
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "note": "$ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`" } } }
      }
      """
    Given the user has run "/claude:plugin reinstall demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply  | tool               | arguments                  |
      |        | run_plugin_command | {"command":"demo:options"} |
      | Noted. |                    |                            |
    When the user prompts "Report the option."
    Then the model receives these calls:
      | call | role        | text                                                                                                                                                     |
      | 1    | user        | Report the option.                                                                                                                                       |
      | 2    | user        | Report the option.                                                                                                                                       |
      | 2    | assistant   | tool call run_plugin_command {"command":"demo:options"}                                                                                                  |
      | 2    | tool result | run_plugin_command returned: Skill "demo:options" launched (forked execution, running in the background).\n\nRunning in the background as stand-in-run-1 |
    Then the stand-in received one background launch with this task:
      """
      Note: $ARGUMENTS $1 ${CLAUDE_PLUGIN_ROOT} !`touch option-ran`
      """
    Then the project has no file "option-ran"
