Feature: Slash command run effort

  Protects the thinking level of a command's frontmatter effort: the model calls of a run use it
  once a typed command or the model's run_plugin_command call starts the command. A local
  marketplace and a scripted model that reasons stand in for published and real ones.

  Scenario: A typed command with an effort runs each model call of its run at that thinking level
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      effort: high
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Deployed. |      |                         |
    When the user prompts "/demo:deploy"
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | high           |
      | 2    | high           |

  Scenario: A command the model runs with run_plugin_command sets its effort from the next model call
    Given pi runs with a scripted model that reasons
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      effort: high
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the user has set the thinking level "medium"
    Given the scripted model plays these steps:
      | reply     | tool               | arguments                 |
      |           | run_plugin_command | {"command":"demo:deploy"} |
      | Deployed. |                    |                           |
    When the user prompts "Deploy the branch."
    Then the model calls run at these thinking levels:
      | call | thinking level |
      | 1    | medium         |
      | 2    | high           |
    Then pi's thinking level is "medium"
