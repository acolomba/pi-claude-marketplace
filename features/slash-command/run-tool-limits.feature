Feature: Slash command run tool limits

  Protects the tools that a plugin command's disallowed-tools frontmatter limits during the run it
  starts, whether the user types the command or the model runs it with run_plugin_command: a call
  of a limited tool is refused, and the limit ends with the run. A local marketplace and a scripted
  model stand in for published and real ones.

  Scenario: A command typed or run with run_plugin_command refuses the tool it limits until its run ends
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      disallowed-tools: Write
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply    | tool               | arguments                              |
      |          | write              | {"path":"notes.txt","content":"typed"} |
      | Stopped. |                    |                                        |
      |          | run_plugin_command | {"command":"demo:deploy"}              |
      |          | write              | {"path":"notes.txt","content":"run"}   |
      | Stopped. |                    |                                        |
      |          | write              | {"path":"notes.txt","content":"later"} |
      | Written. |                    |                                        |
    Given the user has prompted "/demo:deploy"
    Given the user has prompted "Deploy it."
    When the user prompts "Write the notes."
    Then the model call 7 receives these messages:
      | role        | text                                                   |
      | user        | Deploy the branch.                                     |
      | assistant   | tool call write {"path":"notes.txt","content":"typed"} |
      | tool result | write failed: Permission to use Write has been denied. |
      | assistant   | Stopped.                                               |
      | user        | Deploy it.                                             |
      | assistant   | tool call run_plugin_command {"command":"demo:deploy"} |
      | tool result | run_plugin_command returned: Deploy the branch.        |
      | assistant   | tool call write {"path":"notes.txt","content":"run"}   |
      | tool result | write failed: Permission to use Write has been denied. |
      | assistant   | Stopped.                                               |
      | user        | Write the notes.                                       |
      | assistant   | tool call write {"path":"notes.txt","content":"later"} |
      | tool result | write returned: Successfully wrote to notes.txt        |
