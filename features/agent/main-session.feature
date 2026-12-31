Feature: Agent main session

  A plugin can supply subagents. Its agent setting leaves the main session's
  model, instructions and tools alone.

  Scenario Outline: Pi ignores the agent setting in a plugin's <file>
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "<file>" with this text:
      """
      <settings>
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file        | name     | description | model | tools | body             |
      | reviewer.md | reviewer | Reviews.    | haiku | Read  | Review the code. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "Review."
    Then the model calls run on these models:
      | call | model       |
      | 1    | faux/faux-1 |
    Then the system prompt of model call 1 has these counts of the given texts:
      | text                       | count |
      | Review the code.           | 0     |
      | You are a coding assistant | 1     |
    Then the model call 1 is offered the tool "write"
    Then the model call 1 is offered the tool "subagent"
    Then the model receives these calls:
      | call | role | text    |
      | 1    | user | Review. |

    Examples:
      | file                       | settings                                             |
      | settings.json              | {"agent":"reviewer"}                                 |
      | .claude-plugin/plugin.json | {"name":"demo","settings":{"agent":"demo:reviewer"}} |
