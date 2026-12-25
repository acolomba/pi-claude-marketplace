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
