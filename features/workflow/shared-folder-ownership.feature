Feature: Workflow shared folder ownership

  While PI_CODING_AGENT_DIR is unset, the user scope and the project of the home folder save their
  workflows in one folder, also when pi runs in another project. These scenarios protect a workflow
  that another scope or the user's own hand put there (D-SI-02). A temporary sandbox stands in for
  the home folder, and a local marketplace for a real one.

  Scenario: A user install cannot take a workflow name the project placed
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | cause chain                                                     | cause truncated | leaks | rollback partial | version |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" is already installed by the project scope | false           |       |                  | 1.0.0   |
    Then the command result contains no absolute sandbox path
    Then the saved workflow files of the project are unchanged
    Then the installation record bytes of the project scope are unchanged
    Then the user scope has no installed plugins

  Scenario: The same refusal holds with --partial
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin install demo@fixtures --scope user --partial"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | cause chain                                                     | cause truncated | leaks | rollback partial | version |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" is already installed by the project scope | false           |       |                  | 1.0.0   |
    Then the command result contains no absolute sandbox path
    Then the saved workflow files of the project are unchanged
    Then the installation record bytes of the project scope are unchanged
    Then the user scope has no installed plugins

  Scenario: A file that no installation record claims keeps its name
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has saved the workflow file "demo:hello.json" in the project by hand, with this text:
      """
      {"name":"demo:hello","description":"Mine.","script":"return 1;"}
      """
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | cause chain                                                                                        | cause truncated | leaks | rollback partial | version |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" already exists, and no installation record this command could read claims it | false           |       |                  | 1.0.0   |
    Then the command result contains no absolute sandbox path
    Then the saved workflow files of the project are unchanged
    Then the user scope has no installed plugins

  Scenario: A project install cannot take a workflow name the user placed
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                | scope   | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | workflow folder shared | project | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the saved workflow files of the project are unchanged
    Then the installation record bytes of the user scope are unchanged
    Then the project scope has no installed plugins

  Scenario: A user install is refused while the project scope's records cannot be read
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the installation record of the project scope is not valid json
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the saved workflows directory of the project holds no files
    Then the user scope has no installed plugins

  Scenario: A user update is refused while the project scope's records cannot be read
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    Given the installation record of the project scope is not valid json
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | from  | version | cause chain                                                                                                                                                                                                                         | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | 1.0.0 | 1.1.0   | the state.json of the project scope cannot be read, so it is not clear which workflows it installed, and this plugin was not changed. Run /claude:plugin reset --scope project --keep-data, which repairs it or says what stops it. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the saved workflow files of the project are unchanged
    Then the installation record bytes of the user scope are unchanged

  Scenario: A re-enable cannot take a workflow the project placed meanwhile
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which warned
    Given the config and installation record bytes of the user scope are remembered
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    When the user restarts pi in the home folder with the default agent folder
    Then the session reports no results
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-dynamic-workflows | project | 1.1.0   |
    Then the saved workflow file "demo:hello.json" of the project holds this text:
      """
      {
        "name": "demo:hello",
        "description": "Says hello again.",
        "script": "export const meta = {name:\"hello\",description:\"Says hello again.\"};\n\nreturn \"Hello 2.\";"
      }
      """
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin enable demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | cause chain                                                     | cause truncated | leaks | rollback partial | version |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" is already installed by the project scope | false           |       |                  | 1.0.0   |
    Then the command result contains no absolute sandbox path
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |
    Then the saved workflow file "demo:hello.json" of the project holds this text:
      """
      {
        "name": "demo:hello",
        "description": "Says hello again.",
        "script": "export const meta = {name:\"hello\",description:\"Says hello again.\"};\n\nreturn \"Hello 2.\";"
      }
      """
    Then the config and installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.1.0   | true    |

  Scenario: A re-enable of a workflow no other scope claims still succeeds
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the saved workflow files of the project are remembered
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which warned
    When the user runs "/claude:plugin enable demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | user  | 1.0.0   |
    Then the saved workflow files of the project are unchanged
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: An update of a workflow both scopes claim is refused
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count | relation | plugins       |
      | workflow-folder-shared | warning  | false        |             |                   |                |                |                     | shared   | demo@fixtures |
      | cascade                | info     | false        | true        | Reconcile pending | 0              | 0              | 2                   |          |               |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
      | fixtures         | user              | demo@fixtures | demo | will update |         | user    | 1.0.0 | 1.1.0 |
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | from  | version | cause chain                                                     | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | 1.0.0 | 1.1.0   | workflow "demo:hello" is already installed by the project scope | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the saved workflow files of the project are unchanged
    Then the installation record bytes of the user scope are unchanged
    Then the installation record bytes of the project scope are unchanged

  Scenario: A reinstall of a workflow both scopes claim is refused
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin reinstall demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | cause chain                                                     | cause truncated | leaks | rollback partial | version |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" is already installed by the project scope | false           |       |                  | 1.0.0   |
    Then the command result contains no absolute sandbox path
    Then the saved workflow files of the project are unchanged
    Then the installation record bytes of the user scope are unchanged
    Then the installation record bytes of the project scope are unchanged

  Scenario: An update of a workflow only this scope claims still updates in the shared folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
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
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons                       | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | updated | requires pi-dynamic-workflows | user  | 1.0.0 | 1.1.0 |
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |
    Then the saved workflow file "demo:hello.json" of the project holds this text:
      """
      {
        "name": "demo:hello",
        "description": "Says hello again.",
        "script": "export const meta = {name:\"hello\",description:\"Says hello again.\"};\n\nreturn \"Hello 2.\";"
      }
      """

  Scenario: A user update cannot take a new workflow name the project placed
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello."};

      return "Hello 1.";
      """
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 2.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"bye",description:"Says goodbye."};

      return "Goodbye 2.";
      """
    When the user restarts pi in the home folder with the default agent folder
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | will update |         | user  | 1.0.0 | 2.0.0 |
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed | requires pi-dynamic-workflows | project | 2.0.0   |
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count | relation | plugins       |
      | workflow-folder-shared | warning  | false        |             |                   |                |                |                     | shared   | demo@fixtures |
      | cascade                | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |          |               |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | will update |         | user  | 1.0.0 | 2.0.0 |
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | from  | version | cause chain                                                   | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | 1.0.0 | 2.0.0   | workflow "demo:bye" is already installed by the project scope | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:bye.json   |
      | demo:hello.json |
    Then the saved workflow file "demo:hello.json" of the project holds this text:
      """
      {
        "name": "demo:hello",
        "description": "Says hello.",
        "script": "export const meta = {name:\"hello\",description:\"Says hello.\"};\n\nreturn \"Hello 1.\";"
      }
      """
    Then the saved workflow file "demo:bye.json" of the project holds this text:
      """
      {
        "name": "demo:bye",
        "description": "Says goodbye.",
        "script": "export const meta = {name:\"bye\",description:\"Says goodbye.\"};\n\nreturn \"Goodbye 2.\";"
      }
      """
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 2.0.0   | true    |

  Scenario: An update whose new workflow name a file of the user holds changes nothing of the plugin
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 2.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "bye" described as "Says goodbye." that returns "Goodbye from demo."
    Given the user has saved the workflow file "demo:bye.json" in the project by hand, with this text:
      """
      {"name":"demo:bye","description":"Mine.","script":"return 1;"}
      """
    Given the files of the user scope are remembered
    Given the saved workflow files of the project are remembered
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | from  | version | cause chain                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | 1.0.0 | 2.0.0   | workflow "demo:bye" already exists, and no installation record this command could read claims it | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the files of the user scope are unchanged
    Then the saved workflow files of the project are unchanged
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: A project uninstall keeps a workflow the user also claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons       | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | workflow kept | project | 1.0.0   |
    Then the installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds no plugins

  Scenario: A user uninstall keeps a workflow the project also claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled | workflow kept | user  | 1.0.0   |
    Then the installation record bytes of the project scope are unchanged
    Then the installation record of the user scope holds no plugins

  Scenario: A project uninstall at home removes a workflow only the project claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the saved workflows directory of the project holds no files
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons                | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | stale workflow command | project | 1.0.0   |
    Then the installation record of the project scope holds no plugins

  Scenario: Uninstalling a disabled project plugin leaves the user's workflow alone
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello."};

      return "Hello 1.";
      """
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope project", which warned
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports no results
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | warning  | true         | A plugin operation needs attention. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | user  | 1.0.0   |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |
    Then the saved workflow file "demo:hello.json" of the project holds this text:
      """
      {
        "name": "demo:hello",
        "description": "Says hello.",
        "script": "export const meta = {name:\"hello\",description:\"Says hello.\"};\n\nreturn \"Hello 1.\";"
      }
      """
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the installation record of the project scope holds no plugins

  Scenario: Disabling a user plugin keeps a workflow the project also claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin disable demo@fixtures --scope user"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status   | reasons       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | disabled | workflow kept | user  | 1.0.0   |
    Then the installation record bytes of the project scope are unchanged
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |

  Scenario: Removing a marketplace keeps a workflow the other scope also claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin marketplace remove fixtures --scope project"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status      | reasons       | scope   |
      | fixtures         | project           | removed            | demo@fixtures | demo | uninstalled | workflow kept | project |
    Then the installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds no plugins

  Scenario: Applying a project config that drops a plugin keeps a workflow the user also claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count | relation | plugins       |
      | workflow-folder-shared | warning  | false        |             |                   |                |                |                     | shared   | demo@fixtures |
      | cascade                | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |          |               |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status         | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | will uninstall |         | project | 1.0.0   |
    When the user runs "/claude:plugin apply --scope project"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons       | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | workflow kept | project | 1.0.0   |
    Then the installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds no plugins

  Scenario: Resetting the project scope keeps a workflow the user also claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the user scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin reset --scope project"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | error    | false        | A plugin operation has failed. | Reset       | 1              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status | reasons                | scope   | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              | demo@fixtures | demo | failed | workflow folder shared | project | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the installation record bytes of the user scope are unchanged
    Then the installation record of the project scope holds no plugins

  Scenario: Resetting the user scope keeps a workflow the project also claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin reset --scope user"
    Then the saved workflow files of the project are unchanged
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | error    | false        | A plugin operation has failed. | Reset       | 1              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status | reasons             | scope | cause chain                                                     | cause truncated | leaks | rollback partial |
      | fixtures         | user              | added              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" is already installed by the project scope | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the installation record bytes of the project scope are unchanged
    Then the installation record of the user scope holds no plugins

  Scenario: A user uninstall in another project keeps a workflow the home project claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports no results
    When the user runs "/claude:plugin uninstall demo@fixtures --scope user"
    Then the saved workflow files of the project in the home folder are unchanged
    Then the installation record bytes of the project in the home folder are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled | workflow kept | user  | 1.0.0   |
    Then the installation record of the user scope holds no plugins

  Scenario: A user enable in another project cannot take a workflow the home project claims
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    Given the installation record bytes of the user scope are remembered
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports no results
    When the user runs "/claude:plugin enable demo@fixtures --scope user"
    Then the saved workflow files of the project in the home folder are unchanged
    Then the installation record bytes of the project in the home folder are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | cause chain                                                                   | cause truncated | leaks | rollback partial | version |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" is already installed by the project in your home folder | false           |       |                  | 1.0.0   |
    Then the command result contains no absolute sandbox path
    Then the installation record bytes of the user scope are unchanged

  Scenario: A user update in another project of a workflow the home project claims is refused
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    Given the saved workflow files of the project are remembered
    Given the installation record bytes of the project scope are remembered
    Given the installation record bytes of the user scope are remembered
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | from  | to    |
      | fixtures         | user              | demo@fixtures | demo | will update |         | user  | 1.0.0 | 1.1.0 |
    When the user runs "/claude:plugin update demo@fixtures --scope user"
    Then the saved workflow files of the project in the home folder are unchanged
    Then the installation record bytes of the project in the home folder are unchanged
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons             | scope | cause chain                                                                   | cause truncated | leaks | rollback partial | from  | version |
      | fixtures         | user              | demo@fixtures | demo | failed | workflow name taken | user  | workflow "demo:hello" is already installed by the project in your home folder | false           |       |                  | 1.0.0 | 1.1.0   |
    Then the command result contains no absolute sandbox path
    Then the installation record bytes of the user scope are unchanged
