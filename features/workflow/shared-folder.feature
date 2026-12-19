Feature: Workflow shared folder

  When pi runs in the home folder with PI_CODING_AGENT_DIR unset, the user's saved workflow folder
  and the home project's saved workflow folder are one folder, and these scenarios protect the workflows
  there (D-SI-02). A temporary sandbox stands in for the home folder, and a local marketplace for a real one.

  Scenario: A user install at home saves its workflow in the saved workflows directory of the home project
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | user  | 1.0.0   |
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |

  Scenario: A project install of a plugin with a workflow is refused at home
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the project scope
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                | scope   | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | workflow folder shared | project | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the files of the project scope are unchanged
    Then the project scope has no installed plugins
