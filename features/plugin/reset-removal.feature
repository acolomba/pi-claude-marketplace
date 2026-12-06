Feature: Plugin reset removal

  A reset deletes what the extension created in a scope and keeps every file
  and entry the user wrote there, and the shared data (RST-02, RST-04,
  D-08-02). A local marketplace stands in for a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |

  Scenario: Reset removes the agent files it generated and keeps the user's own agent files
    Given the published plugin "demo" of the marketplace "fixtures" has the agent "helper"
    Given the marketplace "fixtures" is added to the project scope
    Given the agents directory of the project scope holds the file "mine.md" with the text "My own agent."
    Given the agents directory of the project scope holds the file "pi-claude-marketplace-other-notes.md" with the text "My own notes agent."
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given a config in scope project and layer base, with this text:
      """
      {}
      """
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the agents directory of the project scope holds these files:
      | file                                 | text                |
      | mine.md                              | My own agent.       |
      | pi-claude-marketplace-other-notes.md | My own notes agent. |
