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
