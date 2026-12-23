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

  Scenario: A project update at home is refused while the workflow folders are one
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    Given the files of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count | relation | plugins       |
      | workflow-folder-shared | warning  | false        |             |                   |                |                |                     | shared   | demo@fixtures |
      | cascade                | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |          |               |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                | scope   | from  | version | cause chain                                                                                                                                                                                           | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | workflow folder shared | project | 1.0.0 | 1.1.0   | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Uninstall it at project scope, then install it at user scope. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the files of the project scope are unchanged
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |

  Scenario: A project update at home of a plugin without workflows still updates
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 1.1.0 |

  Scenario: A project reinstall at home is refused, and its advice moves the plugin to the user scope
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the published plugin "demo" of the marketplace "fixtures" has the file "workflows/hello.js" with this text:
      """
      export const meta = {name:"hello",description:"Says hello again."};

      return "Hello 2.";
      """
    Given the files of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin reinstall demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                | scope   | version | cause chain                                                                                                                                                                                           | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | workflow folder shared | project | 1.0.0   | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Uninstall it at project scope, then install it at user scope. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the files of the project scope are unchanged
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons                | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled | stale workflow command | project | 1.0.0   |
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | user  | 1.0.0   |

  Scenario: Resetting an earlier release's project at home drops the plugin with a workflow, and a user install brings it back
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the installation record of the project scope is rewritten as release "0.23.0" wrote it
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                     | severity | needs reload | scope   | found |
      | state-generation-skipped | warning  | false        | project | 3     |
    When the user runs "/claude:plugin reset"
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | error    | false        | A plugin operation has failed. | Reset       | 1              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id            | name | status | reasons                | scope   | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | added              | demo@fixtures | demo | failed | workflow folder shared | project | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the installation record of the project scope holds no plugins
    Then the reset has left these entries in the extension folder of the project scope:
      | entry      |
      | data/      |
      | state.json |
    Then the saved workflows directory of the project holds no files
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id            |
      | demo@fixtures |
    When the user runs "/claude:plugin install demo@fixtures --scope user"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons                       | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed | requires pi-dynamic-workflows | user  | 1.0.0   |
    When the user runs "/claude:plugin pending"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status       | reasons | scope   |
      | fixtures         | project           | demo@fixtures | demo | will install |         | project |

  Scenario: Re-enabling a project plugin at home is refused
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope project", which warned
    Given the files of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports no results
    When the user runs "/claude:plugin enable demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                | scope   | version | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | workflow folder shared | project | 1.0.0   | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the files of the project scope are unchanged
    Then the saved workflows directory of the project holds no files
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |

  Scenario: Applying a project config at home refuses the workflow plugin and installs the others
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | other | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
      | fixtures    | other  |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | error    | true         | A plugin operation has failed. | Reconcile   | 1              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons                | scope   | version | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures  | demo  | failed    | workflow folder shared | project |         | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
      | fixtures         | project           | other@fixtures | other | installed |                        | project | 1.0.0   |                                                                                                                                                                                                                  |                 |       |                  |
    Then the saved workflows directory of the project holds no files
    Then the installation record of the project scope holds these plugins:
      | id             | version | enabled |
      | other@fixtures | 1.0.0   | true    |

  Scenario: A load with autoapply on refuses the workflow plugin at home
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | other | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given a config in scope project and layer base, with this text:
      """
      { "autoapply": true }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   |         |
      | fixtures    | other  |         |
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | error    | true         | A plugin operation has failed. | Reconcile   | 1              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id             | name  | status    | reasons                | scope   | version | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures  | demo  | failed    | workflow folder shared | project |         | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
      | fixtures         | project           | other@fixtures | other | installed |                        | project | 1.0.0   |                                                                                                                                                                                                                  |                 |       |                  |
    Then the saved workflows directory of the project holds no files
    Then the installation record of the project scope holds these plugins:
      | id             | version | enabled |
      | other@fixtures | 1.0.0   | true    |

  Scenario: Re-enabling a plugin with a project config at home is refused when the config is applied
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the user has run "/claude:plugin disable demo@fixtures --scope project", which warned
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | fixtures    | demo   | true    |
    Given the files of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   |
      | fixtures         | project           | demo@fixtures | demo | will enable |         | project |
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                        | tally label | tally failures | tally warnings |
      | reconcile-applied-cascade | error    | false        | A plugin operation has failed. | Reconcile   | 1              | 0              |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                | scope   | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | workflow folder shared | project | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | false   |

  Scenario: A project install at home whose dependency has a workflow is refused before another dependency moves
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.0.0   |              |
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install lib@fixtures --scope project"
    Given the marketplace "fixtures" offers these plugins with dependencies:
      | name | version | dependencies    |
      | app  | 1.0.0   | lib@^2.0.0,demo |
      | lib  | 2.0.0   |                 |
      | demo | 1.0.0   |                 |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin install app@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                             |
      | cascade | error    | false        | Some plugin operations have failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name          | status | reasons                | scope   | cause chain                                                                                                                                                                                                      | cause truncated | leaks | rollback partial |
      | fixtures         | project           | app@fixtures  | app           | failed | dependency failed      | project |                                                                                                                                                                                                                  |                 |       |                  |
      | fixtures         | project           | demo@fixtures | demo@fixtures | failed | workflow folder shared | project | demo@fixtures has workflows, and this project's .pi/workflows folder is your user workflow folder, so they would show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the files of the project scope are unchanged
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | lib@fixtures | 1.0.0   | true    |

  Scenario: A project install of a plugin without workflows still installs at home
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |

  Scenario: A project install is refused when the project's workflow folder links to the user workflow folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in this project with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the project scope
    Given this project's .pi/workflows folder is a symbolic link to the user's workflow folder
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
    Then the saved workflows directory of the project holds no files
    Then the project scope has no installed plugins

  Scenario: A dangling workflow folder link refuses the install
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in this project with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the project scope
    Given this project's .pi/workflows folder is a symbolic link to a folder that does not exist
    Given the files of the project scope are remembered
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload | summary                        |
      | cascade | error    | false        | A plugin operation has failed. |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons                | scope   | cause chain                                                                                                                                                                                                                              | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | workflow folder shared | project | demo@fixtures has workflows, and it is not clear whether this project's .pi/workflows folder is your user workflow folder, so they could show in every project. Install it with --scope user, or start Pi from the project's own folder. | false           |       |                  |
    Then the command result contains no absolute sandbox path
    Then the files of the project scope are unchanged
    Then the folder that this project's .pi/workflows link names still does not exist
    Then the project scope has no installed plugins

  Scenario: A load at home warns about project workflows in the user folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the files of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    Then the session offers these skills:
      | command           | description            |
      | /skill:demo-skill | A skill of demo 1.0.0. |
    Then the files of the project scope are unchanged
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |

  Scenario: No warning when pi does not trust the project
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    When the user restarts pi in the home folder, which the user marked "do not trust", with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind    | severity | needs reload | needs apply | tally label       | tally failures | tally warnings | tally success count |
      | cascade | info     | false        | true        | Reconcile pending | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | will update |         | project | 1.0.0 | 1.1.0 |
    Then the session offers no skills
    Then the saved workflows directory of the project holds these files:
      | file            |
      | demo:hello.json |

  Scenario: Info of a project plugin at home names the shared workflow folder
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    Given the files of the project scope are remembered
    When the user restarts pi in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Then the session reports these results:
      | kind                   | severity | needs reload | relation | plugins       |
      | workflow-folder-shared | warning  | false        | shared   | demo@fixtures |
    When the user runs "/claude:plugin info demo@fixtures --scope project"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                                       |
      | marketplace details autoupdate | false                                                                                                                                                                             |
      | marketplace name               | fixtures                                                                                                                                                                          |
      | marketplace scope              | project                                                                                                                                                                           |
      | needs reload                   | false                                                                                                                                                                             |
      | plugin components resolved     | true                                                                                                                                                                              |
      | plugin components skills       | demo-skill                                                                                                                                                                        |
      | plugin components workflows    | demo:hello                                                                                                                                                                        |
      | plugin id                      | demo@fixtures                                                                                                                                                                     |
      | plugin name                    | demo                                                                                                                                                                              |
      | plugin notes                   | workflows show in every project: this project's .pi/workflows folder is your user workflow folder. To fix it, uninstall the plugin at project scope and install it at user scope. |
      | plugin reasons                 |                                                                                                                                                                                   |
      | plugin requires                | [{"companion":"pi-dynamic-workflows","missing":true}]                                                                                                                             |
      | plugin scope                   | project                                                                                                                                                                           |
      | plugin status                  | installed                                                                                                                                                                         |
      | plugin version                 | 1.0.0                                                                                                                                                                             |
      | severity                       | info                                                                                                                                                                              |
    Then the files of the project scope are unchanged

  Scenario: A project workflow placed from home shows in another project
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given pi runs in the home folder with the default agent folder
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which warned
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset and the companion "pi-dynamic-workflows"
    Then the session reports no results
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command     | description |
      | /demo:hello | Says hello. |

  Scenario: A refused project install at home shows nothing in another project
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | greet | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the workflow "hello" described as "Says hello." that returns "Hello from demo."
    Given the published plugin "greet" of the marketplace "fixtures" has the workflow "hi" described as "Says hi." that returns "Hi from greet."
    Given pi runs in the home folder with the environment variable "PI_CODING_AGENT_DIR" unset
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install greet@fixtures --scope user", which warned
    Given the user has run "/claude:plugin install demo@fixtures --scope project", which failed
    When the user restarts pi in a second project folder with the environment variable "PI_CODING_AGENT_DIR" unset and the companion "pi-dynamic-workflows"
    Then the session reports no results
    When the user lists the slash commands pi offers
    Then pi offers these workflow commands:
      | command   | description |
      | /greet:hi | Says hi.    |
