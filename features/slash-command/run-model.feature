Feature: Slash command run model

  Protects the model of a command's frontmatter: a typed command runs on it, or its forked child
  does, and a command that the model runs inline keeps the session's model. A local marketplace
  and a scripted model stand in for published and real ones.

  Scenario: A command that the model runs with run_plugin_command runs on the session's model whatever model its frontmatter names
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      model: haiku
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool               | arguments                 |
      |           | run_plugin_command | {"command":"demo:deploy"} |
      | Deployed. |                    |                           |
    When the user prompts "Deploy the branch."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |

  Scenario: A typed command with a model runs each model call of its run on that model
    Given pi runs with the scripted model and the extra model "claude-haiku-5-5"
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      model: haiku
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     | tool | arguments               |
      |           | bash | {"command":"printf ok"} |
      | Deployed. |      |                         |
    When the user prompts "/demo:deploy"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
      | 2    | faux/claude-haiku-5-5 |

  Scenario: A typed command with a model pi does not have runs on the session's model and warns once
    Given pi runs with the scripted model
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the slash command "deploy" with this command file:
      """
      ---
      description: Deploys the branch.
      model: banana
      ---

      Deploy the branch.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply     |
      | Deployed. |
    When the user prompts "/demo:deploy"
    Then the turn reports this warning diagnostic:
      | header | The command /demo:deploy runs on this session's model. |
      | line   | pi has no model named "banana".                        |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |

  Scenario: A typed command that forks with a model runs its child on that model and keeps the session's model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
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
      model: haiku
      background: false
      ---

      Review $ARGUMENTS.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               |
      | The parser is fine. |
    When the user prompts "/demo:review the parser"
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    Then pi's model is "faux/faux-1"
    Then the session holds no entry of the type "claude-run-settings"

  Scenario: The model's run_plugin_command call for a command that forks with a model pi does not have runs its child on the session's model and warns once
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
      model: banana
      background: false
      ---

      Review $ARGUMENTS.
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which did not fail
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply               | tool               | arguments                                     |
      |                     | run_plugin_command | {"command":"demo:review","args":"the parser"} |
      | The parser is fine. |                    |                                               |
      | Noted.              |                    |                                               |
    When the user prompts "Review the parser for me."
    Then the turn reports this warning diagnostic:
      | header | The command /demo:review runs on this session's model. |
      | line   | pi has no model named "banana".                        |
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
      | 2    | faux/faux-1 |
      | 3    | faux/faux-1 |
