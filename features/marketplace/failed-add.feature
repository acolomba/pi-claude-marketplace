Feature: Marketplace failed add

  A marketplace add that fails leaves nothing behind, so the same add succeeds
  once its cause is gone. Local marketplaces and a loopback https git host
  stand in for published ones.

  Scenario: Adding a marketplace succeeds once its invalid manifest is repaired
    Given the marketplace "tools" is published as a dir source
    Given the manifest of the marketplace "tools" to add is not valid json
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project", which failed
    Given the marketplace "tools" source is repaired with a changed valid manifest
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |

  Scenario: Adding a marketplace succeeds once the git host serves it again
    Given the marketplace "tools" is published as a url source
    Given the git host answers 404 for the marketplace "tools"
    Given the user has run "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project", which failed
    Given the git host serves the marketplace "tools" again
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                            |
      | tools | https://{git host}/acme/tools.git |

  Scenario: Adding a marketplace whose manifest is a directory fails as unreadable and leaves nothing behind
    Given the marketplace "tools" is published as a dir source
    Given the manifest of the marketplace "tools" to add is a directory
    When the user runs "/claude:plugin marketplace add {home}/marketplaces/tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | A marketplace operation has failed. |
    Then the result lists these marketplaces:
      | name                      | scope   | status | reasons    |
      | {home}/marketplaces/tools | project | failed | unreadable |
    Then the project scope holds no marketplace checkout
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: A url marketplace add that the git host answered with 404 leaves no marketplace behind
    Given the marketplace "tools" is published as a url source
    Given the git host answers 404 for the marketplace "tools"
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                  | marketplace scope | marketplace status | id                                | name                              | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                            | cause truncated |
      | https://{git host}/acme/tools.git | project           | failed             | https://{git host}/acme/tools.git | https://{git host}/acme/tools.git | failed | source missing | project |       |                  | git clone --depth failed: repository-not-found, exit code 128, git printed: Cloning into '{uuid}'...; fatal: repository 'https://{git host}/acme/tools.git/' not found | false           |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 404    |
    Then the project scope holds no marketplace checkout
    Then the project scope holds no git clones
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: A url marketplace add whose connection dropped leaves no marketplace behind
    Given the marketplace "tools" is published as a url source
    Given the git host drops the connection for the marketplace "tools"
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                  | marketplace scope | marketplace status | id                                | name                              | status | reasons             | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                      | cause truncated |
      | https://{git host}/acme/tools.git | project           | failed             | https://{git host}/acme/tools.git | https://{git host}/acme/tools.git | failed | network unreachable | project |       |                  | git clone --depth failed: network, exit code 128, git printed: Cloning into '{uuid}'...; fatal: unable to access 'https://{git host}/acme/tools.git/': GnuTLS recv error (-110): The TLS connection was non-properly terminated. | false           |
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | dropped |
    Then the project scope holds no marketplace checkout
    Then the project scope holds no git clones
    Then the "claude-plugins.json" file of the project scope does not exist

  Scenario: A url marketplace add whose manifest is not valid json leaves no record and retries cleanly
    Given the marketplace "tools" is published as a url source
    Given the manifest of the marketplace "tools" to add is not valid json
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | A marketplace operation has failed. |
    Then the result lists these marketplaces:
      | name                              | scope   | status | reasons     |
      | https://{git host}/acme/tools.git | project | failed | unparseable |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
    Then the project scope holds no marketplace checkout
    Then the project scope holds no git clones
    Then the project scope holds no marketplace record
    Then the "claude-plugins.json" file of the project scope does not exist
    When the marketplace "tools" source is repaired with a changed valid manifest
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                            |
      | tools | https://{git host}/acme/tools.git |

  Scenario: Adding a marketplace succeeds once the git host stops dropping the connection
    Given the marketplace "tools" is published as a url source
    Given the git host drops the connection for the marketplace "tools"
    Given the user has run "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project", which failed
    Given the git host serves the marketplace "tools" again
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                            |
      | tools | https://{git host}/acme/tools.git |

  Scenario: Adding a marketplace whose git host holds the clone past CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS fails as network unreachable, says how to raise the limit, and succeeds once the host serves it
    Given pi runs with the environment variable "CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS" set to "1000"
    Given the marketplace "tools" is published as a url source
    Given the git host holds the response body for the marketplace "tools"
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                  | marketplace scope | marketplace status | id                                | name                              | status | reasons             | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                                                                                                                                                    | cause truncated |
      | https://{git host}/acme/tools.git | project           | failed             | https://{git host}/acme/tools.git | https://{git host}/acme/tools.git | failed | network unreachable | project |       |                  | git clone --depth timed out after 1000 ms, This extension stopped git after 1 second, the time limit for one git command. A large repository can need more time. To raise the limit, start Pi with CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS set to a number of milliseconds, for example 300000 for 5 minutes., git printed: Cloning into '{uuid}'... | false           |
    Then the git host receives these requests:
      | method | path                                              | status  |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | dropped |
    Then the project scope holds no marketplace checkout
    Then the project scope holds no git clones
    Then the project scope holds no marketplace record
    Then the "claude-plugins.json" file of the project scope does not exist
    When the git host stops holding the response body for the marketplace "tools"
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                            |
      | tools | https://{git host}/acme/tools.git |
