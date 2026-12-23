Feature: Workflow storage

  A plugin installed into a project saves its workflows inside the project, where the workflow engine
  reads them, and saves nothing under the user's workflow directory. Two scopes with their own
  folders each keep a copy, and a removal there also takes a file that a stopped enable left (D-SI-02).
  A scripted model and a local marketplace stand in for real ones, and a step writes that file.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."

  Scenario: Installing a plugin into the project saves its workflow in the project and nothing in the user's workflow directory
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |
    Then the user's workflow directory holds no saved or staged workflows

  Scenario: A reload offers the workflow of a project install and runs it
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    When the user runs the workflow command "/demo:hello"
    Then the workflow run ends with the status "completed" and the result "Hello from demo."
    Then the workflow engine shows these notices:
      | notice              |
      | started /demo:hello |

  Scenario: Each scope keeps its own copy when the workflow folders are distinct
    Given pi runs in the home folder with the default agent folder and the companion "pi-dynamic-workflows"
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the saved workflow files of the project are remembered
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | updated |         | user  | 1.0.0 | 1.1.0 |
    Then the saved workflow file "demo:hello.json" of the user holds this text:
      """
      {
        "name": "demo:hello",
        "description": "Says hello again.",
        "script": "export const meta = {name:\"hello\",description:\"Says hello again.\"};\n\nreturn \"Hello 2.\";"
      }
      """
    Then the saved workflow files of the project are unchanged
    When the user reloads pi
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command     | description |
      | /demo:hello | Says hello. |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons                | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | stale workflow command | project | 1.0.0   |
    Then the saved workflows directory of the project holds no files
    Then the saved workflow file "demo:hello.json" of the user holds this text:
      """
      {
        "name": "demo:hello",
        "description": "Says hello again.",
        "script": "export const meta = {name:\"hello\",description:\"Says hello again.\"};\n\nreturn \"Hello 2.\";"
      }
      """
    When the user reloads pi
    Then the session reports no results
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command     | description       |
      | /demo:hello | Says hello again. |

  Scenario: Uninstalling a disabled project plugin removes the workflow file a stopped enable left
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope project", which warned
    Given an enable that stopped early has left the workflow file "demo:hello.json" in the project
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons                | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | stale workflow command | project | 1.0.0   |
    Then the saved workflows directory of the project holds no files
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-dynamic-workflows | project | 1.0.0   |

  Scenario: Resetting a project removes the workflow file a stopped enable left
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope project", which warned
    Given an enable that stopped early has left the workflow file "demo:hello.json" in the project
    When the user runs "/claude:plugin reset --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reset       | 0              | 0              | 2                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status   | reasons | scope   | version |
      | fixtures         | project           | added              | demo@fixtures | demo | disabled |         | project | 1.0.0   |
    Then the saved workflows directory of the project holds no files
