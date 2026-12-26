Feature: Workflow listing

  A plugin's workflows become commands that a reload offers when the
  workflow engine is loaded. A registry probe in Pi stands in for the user's
  view of the command list, and a local marketplace for a published one.

  Scenario: A reload offers a bridged workflow as a command named for its plugin and its meta name
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command     | description |
      | /demo:hello | Says hello. |

  Scenario: A workflow is named by its meta name, not by its file name
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/zzz.workflow.js" with this text:
      """
      export const meta = {name:"greet",description:"Greets."};

      return "Hi.";
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command     | description |
      | /demo:greet | Greets.     |

  Scenario: A workflow name that starts with its plugin name loses that prefix, by this extension's naming rule
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/audit.js" with this text:
      """
      export const meta = {name:"demo-audit",description:"Audits the code."};

      return "Audited.";
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command     | description      |
      | /demo:audit | Audits the code. |

  Scenario: A plugin with no workflow script adds no workflow command
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user lists the slash commands pi offers
    Then pi offers no workflow commands

  Scenario: A workflow's agent runs on the model of its phase, or on the model that its own call names
    Given pi runs with the scripted model, the extra model "claude-haiku-5-5", and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/route.js" with this text:
      """
      export const meta = {name:"route",description:"Runs on two models.",phases:[{title:"Read"},{title:"Judge",model:"haiku"}]};

      await agent("Read the files.");
      await agent("Read them again.", {model:"haiku"});
      phase("Judge");
      return await agent("Judge the change.");
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply       | tool | arguments |
      | Read.       |      |           |
      | Read again. |      |           |
      | Judged.     |      |           |
    When the user runs the workflow command "/demo:route", whose agent steps the model answers
    Then the workflow run ends with the status "completed" and the result "Judged."
    Then the model calls run on these models:
      | call | model                 |
      | 1    | faux/faux-1           |
      | 2    | faux/claude-haiku-5-5 |
      | 3    | faux/claude-haiku-5-5 |
