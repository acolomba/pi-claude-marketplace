Feature: Marketplace commit pins

  A marketplace whose ref is a full commit id is checked out at that commit and stays there
  through every update, and no marketplace can pin a reserved official name to a commit.
  The scenarios run the real extension in a headless Pi against a loopback https git host.

  Scenario Outline: Adding a marketplace whose ref is a commit id checks out that commit
    Given the marketplace "tools" is published as a <source kind> source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" tags its current commit "first"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | later | 1.0.0   |
    When the user runs "/claude:plugin marketplace add <source>#{tools commit first} --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                        |
      | tools | <source>#{tools commit first} |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | version |
      | tools            | project           | demo@tools | demo | available |         | 1.0.0   |

    @url
    Examples:
      | source kind | source                            |
      | url         | https://{git host}/acme/tools.git |

  Scenario Outline: Adding a github marketplace whose ref is a commit id checks out that commit and names its clone transport
    Given the marketplace "tools" is published as a <source kind> source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" tags its current commit "first"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | later | 1.0.0   |
    When the user runs "/claude:plugin marketplace add <source>#{tools commit first} --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status | clone note | clone url                         |
      | tools | project | added  | via-https  | https://github.com/acme/tools.git |
    Then the "claude-plugins.json" file of the project scope declares these marketplaces:
      | name  | source                        |
      | tools | <source>#{tools commit first} |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | version |
      | tools            | project           | demo@tools | demo | available |         | 1.0.0   |

    @github
    Examples:
      | source kind | source     |
      | github      | acme/tools |

  Scenario: Adding a marketplace whose ref is a commit id that no branch or tag holds is refused
    Given the marketplace "tools" is published as a url source
    When the user runs "/claude:plugin marketplace add https://{git host}/acme/tools.git#0123456789abcdef0123456789abcdef01234567 --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                                                           | marketplace scope | marketplace status | id                                                                         | name                                                                       | status | reasons        | scope   | leaks | rollback partial | cause chain                                                                                                                                                                                                         | cause truncated |
      | https://{git host}/acme/tools.git#0123456789abcdef0123456789abcdef01234567 | project           | failed             | https://{git host}/acme/tools.git#0123456789abcdef0123456789abcdef01234567 | https://{git host}/acme/tools.git#0123456789abcdef0123456789abcdef01234567 | failed | source missing | project |       |                  | This marketplace's ref names commit 0123456789abcdef0123456789abcdef01234567, but no branch or tag of the repository holds that commit. Check the commit id, and check that a branch or tag still holds the commit. | false           |
    Then the project scope holds no marketplace record
    Then the project scope holds no marketplace checkout
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |

  Scenario: Updating a marketplace pinned to a commit asks the git host nothing
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" tags its current commit "first"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | later | 1.0.0   |
    Given the user has run "/claude:plugin marketplace add https://{git host}/acme/tools.git#{tools commit first} --scope project"
    When the user runs "/claude:plugin marketplace update tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons |
      | tools            | project           | skipped            | up-to-date          |
    Then the git host receives no request

  Scenario: Updating a marketplace pinned to a commit re-clones it at that commit when git cannot read its checkout
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" tags its current commit "first"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | later | 1.0.0   |
    Given the user has run "/claude:plugin marketplace add https://{git host}/acme/tools.git#{tools commit first} --scope project"
    Given the checkout of the marketplace "tools" in the project scope has a head file that git cannot read
    When the user runs "/claude:plugin marketplace update tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status  | reasons    |
      | tools | project | skipped | up-to-date |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | version |
      | tools            | project           | demo@tools | demo | available |         | 1.0.0   |

  Scenario: Updating a plugin re-clones its marketplace at the pinned commit when git cannot read the marketplace checkout
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" tags its current commit "first"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the user has run "/claude:plugin marketplace add https://{git host}/acme/tools.git#{tools commit first} --scope project"
    Given the user has run "/claude:plugin install demo@tools --scope project"
    Given the checkout of the marketplace "tools" in the project scope has a head file that git cannot read
    When the user runs "/claude:plugin update demo@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons    | scope   |
      | tools            | project           | demo@tools | demo | skipped | up-to-date | project |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | demo@tools | demo | installed |         | project | 1.0.0   |

  Scenario: Applying a config whose marketplace ref names another commit moves the checkout to that commit
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" tags its current commit "first"
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | later | 1.0.0   |
    Given the marketplace "tools" tags its current commit "second"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | demo   | 1.0.0   |
      | later  | 1.0.0   |
      | newest | 1.0.0   |
    Given the user has run "/claude:plugin marketplace add https://{git host}/acme/tools.git#{tools commit first} --scope project"
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                                                   | autoupdate |
      | tools | https://{git host}/acme/tools.git#{tools commit second} |            |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | false                     |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | version |
      | tools            | project           | demo@tools  | demo  | available |         | 1.0.0   |
      | tools            | project           | later@tools | later | available |         | 1.0.0   |

  Scenario: Adding a reserved marketplace name at a commit id is refused even from the anthropics organization
    Given the marketplace "claude-plugins-official" is published as the official marketplace
    Given the marketplace "claude-plugins-official" tags its current commit "first"
    When the user runs "/claude:plugin marketplace add anthropics/claude-plugins-official#{claude-plugins-official commit first} --scope project"
    Then the result has these fields:
      | kind         | cascade                      |
      | severity     | error                        |
      | needs reload | false                        |
      | summary      | Some operations have failed. |
    Then the result lists these plugins:
      | marketplace name                                                          | marketplace scope | marketplace status | id                                                                        | name                                                                      | status | reasons          | scope   | leaks | rollback partial | cause chain                                                                                                                                             | cause truncated | marketplace clone note | marketplace clone url                                     |
      | anthropics/claude-plugins-official#{claude-plugins-official commit first} | project           | failed             | anthropics/claude-plugins-official#{claude-plugins-official commit first} | anthropics/claude-plugins-official#{claude-plugins-official commit first} | failed | invalid manifest | project |       |                  | The name 'claude-plugins-official' is reserved for official Anthropic marketplaces, which follow a branch or tag. Remove `ref`, or use a branch or tag. | false           | via-https              | https://github.com/anthropics/claude-plugins-official.git |
    Then the project scope holds no marketplace record
    Then the project scope holds no marketplace checkout
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the git host receives these requests:
      | method | path                                                                      | status |
      | GET    | /anthropics/claude-plugins-official.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /anthropics/claude-plugins-official.git/git-upload-pack                   | 200    |
      | POST   | /anthropics/claude-plugins-official.git/git-upload-pack                   | 200    |
      | GET    | /anthropics/claude-plugins-official.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /anthropics/claude-plugins-official.git/git-upload-pack                   | 200    |
      | GET    | /anthropics/claude-plugins-official.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /anthropics/claude-plugins-official.git/git-upload-pack                   | 200    |
