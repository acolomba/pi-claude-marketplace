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

  Scenario: A workflow command carries the name of the plugin.json
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has reloaded pi
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command      | description |
      | /tools:hello | Says hello. |

  Scenario: Info on a plugin that is not installed names its workflow after the plugin.json
    Given pi runs with the scripted model and these companions:
      | companion            |
      | pi-dynamic-workflows |
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tools", "version": "1.0.0" }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info                                            |
      | marketplace details autoupdate | false                                                  |
      | marketplace name               | fixtures                                               |
      | marketplace scope              | user                                                   |
      | needs reload                   | false                                                  |
      | plugin component prefix        | tools                                                  |
      | plugin components resolved     | true                                                   |
      | plugin components skills       | demo-skill                                             |
      | plugin components workflows    | tools:hello                                            |
      | plugin id                      | demo@fixtures                                          |
      | plugin name                    | demo                                                   |
      | plugin reasons                 |                                                        |
      | plugin requires                | [{"companion":"pi-dynamic-workflows","missing":false}] |
      | plugin status                  | available                                              |
      | plugin version                 | 1.0.0                                                  |
      | severity                       | info                                                   |
