Feature: Agent main session

  A plugin can choose the agent that runs the session. The user's start option
  takes priority. A scripted model shows which tools and instructions reach it.

  Scenario: Plugin settings select the main agent's instructions, tools and model
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion    |
      | pi-subagents |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "settings.json" with this text:
      """
      {"agent":"reviewer"}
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
      | call | model                 |
      | 1    | faux/claude-haiku-5-5 |
    Then the system prompt of model call 1 has these counts of the given texts:
      | text                       | count |
      | Review the code.           | 1     |
      | You are a coding assistant | 0     |
      | demo-skill                 | 0     |
    Then the main agent's model call 1 receives exactly these tools:
      | tool |
      | read |

  Scenario: A manifest default lets the main agent start only the listed agent types
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"demo","settings":{"agent":"demo:lead"}}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description | tools                           | body           |
      | lead.md   | lead   | Delegates.  | Agent(demo:helper, demo:reader) | Delegate work. |
      | helper.md | helper | Helps.      | Read                            | Help the lead. |
      | writer.md | writer | Writes.     | Write                           | Write a file.  |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given pi runs with the scripted model and these companions:
      | companion    |
      | pi-subagents |
    Given the scripted model plays these steps:
      | reply   | tool     | arguments                                             |
      |         | subagent | {"agent":"demo:writer","task":"Write.","async":false} |
      |         | subagent | {"agent":"demo:helper","task":"Help.","async":false}  |
      | Helped. |          |                                                       |
      | Done.   |          |                                                       |
    When the user prompts "Delegate."
    Then the model receives these calls:
      | call | role        | text                                                                     |
      | 1    | user        | Delegate.                                                                |
      | 2    | user        | Delegate.                                                                |
      | 2    | assistant   | tool call subagent {"agent":"demo:writer","task":"Write.","async":false} |
      | 2    | tool result | subagent failed: The main agent cannot start this type of agent.         |
      | 3    | user        | task Help.                                                               |
      | 4    | user        | Delegate.                                                                |
      | 4    | assistant   | tool call subagent {"agent":"demo:writer","task":"Write.","async":false} |
      | 4    | tool result | subagent failed: The main agent cannot start this type of agent.         |
      | 4    | assistant   | tool call subagent {"agent":"demo:helper","task":"Help.","async":false}  |
      | 4    | tool result | subagent returned: Helped.                                               |

  Scenario: The --agent option overrides the plugin default for the main session
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "settings.json" with this text:
      """
      {"agent":"demo:lead"}
      """
    Given the published plugin "demo" of the marketplace "fixtures" has these agents:
      | file      | name   | description | tools | body           |
      | lead.md   | lead   | Delegates.  | Agent | Delegate work. |
      | helper.md | helper | Helps.      | Read  | Help the lead. |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given pi runs with the scripted model and main agent "demo:helper"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "Help."
    Then the system prompt of model call 1 has these counts of the given texts:
      | text           | count |
      | Help the lead. | 1     |
      | Delegate work. | 0     |
    Then the main agent's model call 1 receives exactly these tools:
      | tool |
      | read |
