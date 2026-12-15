Feature: Plugin search

  The search shows the plugins whose name, display name, description, or marketplace name
  holds every search term, across the marketplaces of both scopes, with the best match
  first. The scenarios run the real extension in a headless Pi, with local marketplaces.

  Scenario: A term inside a word matches the plugins that hold it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | reviewer    | 1.0.0   |
      | deploy      | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search view"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   |
      | tools       | reviewer@tools    | reviewer    | available |         | user  | 1.0.0   |

  Scenario: An installed plugin that its catalog dropped shows with not in manifest
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | deploy      | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install code-review@tools --scope user"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | deploy | 1.0.0   |
    When the user runs "/claude:plugin list --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id                | name        | status    | reasons         | scope | version |
      | tools            | user              | code-review@tools | code-review | installed | not in manifest | user  | 1.0.0   |
      | tools            | user              | deploy@tools      | deploy      | available |                 |       | 1.0.0   |
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons         | scope | version |
      | tools       | code-review@tools | code-review | installed | not in manifest | user  | 1.0.0   |

  Scenario Outline: A search with no usable term, limit, or scope reports a usage error
    When the user runs "/claude:plugin <arguments>"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                     |
      | severity     | error                                                                                                                                           |
      | needs reload | false                                                                                                                                           |
      | message      | <message>                                                                                                                                       |
      | usage        | Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user\|project] |

    Examples:
      | arguments                        | message                                                          |
      | search                           | search requires at least one <term>.                             |
      | search review ''                 | Search term must not be empty.                                   |
      | search review --bad              | Unknown flag: "--bad".                                           |
      | search review --limit            | --limit requires a value: a whole number, 1 or more.             |
      | search review --limit 0          | Invalid --limit value: "0". Must be a whole number, 1 or more.   |
      | search review --limit ten        | Invalid --limit value: "ten". Must be a whole number, 1 or more. |
      | search review --scope            | --scope requires a value: "user" or "project".                   |
      | search review --scope team       | Invalid --scope value: "team". Must be "user" or "project".      |
      | search review --bad --scope team | Invalid --scope value: "team". Must be "user" or "project".      |

  Scenario: A search term longer than 256 characters is a usage error (SCAN-03)
    When the user runs "/claude:plugin search xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
    Then the result has these fields:
      | kind         | usage-error                                                                                                                                     |
      | severity     | error                                                                                                                                           |
      | needs reload | false                                                                                                                                           |
      | message      | Search term too long: at most 256 characters.                                                                                                   |
      | usage        | Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user\|project] |

  Scenario: A term matches the name or the description, with case ignored
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name        | version | description     |
      | linter      | 1.0.0   | A Review helper |
      | deploy      | 1.0.0   | Ships builds    |
      | code-review | 1.0.0   | Checks diffs    |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search REVIEW"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version | description     |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   | Checks diffs    |
      | tools       | linter@tools      | linter      | available |         | user  | 1.0.0   | A Review helper |

  Scenario: Every term must match
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name        | version | description           |
      | reviewer    | 1.0.0   | Reviews commits       |
      | lint        | 1.0.0   | Checks pull requests  |
      | code-review | 1.0.0   | Reviews pull requests |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review pull"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version | description           |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   | Reviews pull requests |

  Scenario: A quoted phrase is one term
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name        | version | description           |
      | merger      | 1.0.0   | Requests a pull       |
      | lint        | 1.0.0   | Checks pull requests  |
      | code-review | 1.0.0   | Reviews pull requests |
    Given the marketplace "tools" is added to the user scope
    When the user runs '/claude:plugin search "pull requests"'
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version | description           |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   | Reviews pull requests |
      | tools       | lint@tools        | lint        | available |         | user  | 1.0.0   | Checks pull requests  |

  Scenario: Matches rank by field and by whole word, and equal matches follow the plugin name (RANK-02, RANK-03, RANK-04)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name        | version | description     |
      | docs        | 1.0.0   | Previews pages  |
      | linter      | 1.0.0   | A review helper |
      | reviewer    | 1.0.0   | Checks style    |
      | deploy      | 1.0.0   | Ships builds    |
      | code-review | 1.0.0   | Checks diffs    |
      | api-review  | 1.0.0   | Checks APIs     |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 5             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version | description     |
      | tools       | api-review@tools  | api-review  | available |         | user  | 1.0.0   | Checks APIs     |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   | Checks diffs    |
      | tools       | reviewer@tools    | reviewer    | available |         | user  | 1.0.0   | Checks style    |
      | tools       | linter@tools      | linter      | available |         | user  | 1.0.0   | A review helper |
      | tools       | docs@tools        | docs        | available |         | user  | 1.0.0   | Previews pages  |

  Scenario: A combining mark after a term joins its word, so the term ranks below a whole word (RANK-03)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name       | version | description   |
      | accent-kit | 1.0.0   | réview helper |
      | plain-kit  | 1.0.0   | re tool       |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search re"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id               | name       | status    | reasons | scope | version | description   |
      | tools       | plain-kit@tools  | plain-kit  | available |         | user  | 1.0.0   | re tool       |
      | tools       | accent-kit@tools | accent-kit | available |         | user  | 1.0.0   | réview helper |

  Scenario: A variation selector on an emoji before a term joins no word, so the term ranks as a whole word (RANK-03)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name     | version | description   |
      | base-kit | 1.0.0   | reviewer tool |
      | zap-kit  | 1.0.0   | ⚡️review tool |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id             | name     | status    | reasons | scope | version | description   |
      | tools       | zap-kit@tools  | zap-kit  | available |         | user  | 1.0.0   | ⚡️review tool |
      | tools       | base-kit@tools | base-kit | available |         | user  | 1.0.0   | reviewer tool |

  Scenario: Of three catalog entries with one name, only the entry whose own description matches shows (SRCH-02)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0", "description": "Ships builds" },
          { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0", "description": "Reviews code" },
          { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0", "description": "Ships tests" }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search reviews"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id          | name  | status    | reasons | scope | version | description  |
      | tools       | alpha@tools | alpha | available |         | user  | 1.0.0   | Reviews code |

  Scenario: A term matches the display name of a plugin, which ranks with the name matches (SMF-01)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | zeta-deploy | 1.0.0   |
      | lint        | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "code-review", "source": "./plugins/code-review", "version": "1.0.0" },
          { "name": "zeta-deploy", "source": "./plugins/zeta-deploy", "version": "1.0.0", "displayName": "Review Deployer" },
          { "name": "lint", "source": "./plugins/lint", "version": "1.0.0", "description": "Review helper" }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ code-review@tools [user] v1.0.0 (available)
      ○ zeta-deploy@tools [user] v1.0.0 (available)
      ○ lint@tools [user] v1.0.0 (available)
          Review helper

      Plugin search: 3 matched
      """

  Scenario: Of two entries with one name and one description, a match through the display name of the second shows and counts both (SMF-01)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | alpha  | 1.0.0   |
      | deploy | 1.0.0   |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "deploy", "source": "./plugins/deploy", "version": "1.0.0", "description": "Ships builds", "displayName": "Deployer" },
          { "name": "deploy", "source": "./plugins/deploy", "version": "1.0.0", "description": "Ships builds", "displayName": "Review Deployer" },
          { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0", "description": "Code review" }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 3             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id           | name   | status    | reasons | scope | version | description  |
      | tools       | deploy@tools | deploy | available |         | user  | 1.0.0   | Ships builds |
      | tools       | deploy@tools | deploy | available |         | user  | 1.0.0   | Ships builds |
      | tools       | alpha@tools  | alpha  | available |         | user  | 1.0.0   | Code review  |

  Scenario: A term matches the marketplace name, which ranks below a description match (SMF-02)
    Given the marketplace "reviewers" is published as a dir source
    Given the marketplace "reviewers" offers these plugins:
      | name   | version |
      | deploy | 1.0.0   |
    Given the marketplace "reviewers" is added to the user scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name | version | description   |
      | lint | 1.0.0   | Reviewer tool |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ lint@tools [user] v1.0.0 (available)
          Reviewer tool
      ○ deploy@reviewers [user] v1.0.0 (available)

      Plugin search: 2 matched
      """

  Scenario: An entry whose display name is not text matches as an unsupported entry, and the other entries of its catalog still match (SMF-01)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | review-bot  | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "code-review", "source": "./plugins/code-review", "version": "1.0.0" },
          { "name": "review-bot", "source": "./plugins/review-bot", "version": "1.0.0", "displayName": 1 }
        ]
      }
      """
    When the user runs "/claude:plugin search review" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ code-review@tools [user] v1.0.0 (available)
      ⊘ review-bot@tools [user] (unavailable) {unsupported source}

      Plugin search: 2 matched
      """

  Scenario: A search with no match says so
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | deploy | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search zzz" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Plugin search: nothing matched.
      """

  Scenario: Pi's terminal shows each match with its scope and description, then the failed catalog and the tally
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name        | version | description                                                                      |
      | reviewer    | 1.0.0   | Checks style                                                                     |
      | code-review | 1.0.0   | Reviews every pull request for style, tests, and documentation before it merges |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "broken" is published as a dir source
    Given the marketplace "broken" offers these plugins:
      | name   | version |
      | deploy | 1.0.0   |
    Given the marketplace "broken" is added to the user scope
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user runs "/claude:plugin search review" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Error: A marketplace operation has failed.

      ○ code-review@tools [user] v1.0.0 (available)
          Reviews every pull request for style, tests, and documentation ...
      ○ reviewer@tools [user] v1.0.0 (available)
          Checks style

      ⊘ broken [user] (failed)

      Plugin search: 1 failure, 2 matched
      """

  Scenario: A search shows the first 20 matches and says how many it did not show
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | review-01 | 1.0.0   |
      | review-02 | 1.0.0   |
      | review-03 | 1.0.0   |
      | review-04 | 1.0.0   |
      | review-05 | 1.0.0   |
      | review-06 | 1.0.0   |
      | review-07 | 1.0.0   |
      | review-08 | 1.0.0   |
      | review-09 | 1.0.0   |
      | review-10 | 1.0.0   |
      | review-11 | 1.0.0   |
      | review-12 | 1.0.0   |
      | review-13 | 1.0.0   |
      | review-14 | 1.0.0   |
      | review-15 | 1.0.0   |
      | review-16 | 1.0.0   |
      | review-17 | 1.0.0   |
      | review-18 | 1.0.0   |
      | review-19 | 1.0.0   |
      | review-20 | 1.0.0   |
      | review-21 | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ review-01@tools [user] v1.0.0 (available)
      ○ review-02@tools [user] v1.0.0 (available)
      ○ review-03@tools [user] v1.0.0 (available)
      ○ review-04@tools [user] v1.0.0 (available)
      ○ review-05@tools [user] v1.0.0 (available)
      ○ review-06@tools [user] v1.0.0 (available)
      ○ review-07@tools [user] v1.0.0 (available)
      ○ review-08@tools [user] v1.0.0 (available)
      ○ review-09@tools [user] v1.0.0 (available)
      ○ review-10@tools [user] v1.0.0 (available)
      ○ review-11@tools [user] v1.0.0 (available)
      ○ review-12@tools [user] v1.0.0 (available)
      ○ review-13@tools [user] v1.0.0 (available)
      ○ review-14@tools [user] v1.0.0 (available)
      ○ review-15@tools [user] v1.0.0 (available)
      ○ review-16@tools [user] v1.0.0 (available)
      ○ review-17@tools [user] v1.0.0 (available)
      ○ review-18@tools [user] v1.0.0 (available)
      ○ review-19@tools [user] v1.0.0 (available)
      ○ review-20@tools [user] v1.0.0 (available)

      Plugin search: 21 matched, 1 not shown
      """

  Scenario: Pi's JSON mode gives the plugin-search payload
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name        | version | description                                                                      |
      | reviewer    | 1.0.0   | Checks style                                                                     |
      | code-review | 1.0.0   | Reviews every pull request for style, tests, and documentation before it merges |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review" in pi's json mode
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version | description                                                                      |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   | Reviews every pull request for style, tests, and documentation before it merges |
      | tools       | reviewer@tools    | reviewer    | available |         | user  | 1.0.0   | Checks style                                                                     |

  Scenario: Matches from two marketplaces in both scopes form one ranked list
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | lint        | 1.0.0   |
      | code-review | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name        | version |
      | review-bot  | 1.0.0   |
      | code-review | 2.0.0   |
    Given the marketplace "extras" is added to the project scope
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 3             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                 | name        | status    | reasons | scope   | version |
      | extras      | code-review@extras | code-review | available |         | project | 2.0.0   |
      | tools       | code-review@tools  | code-review | available |         | user    | 1.0.0   |
      | extras      | review-bot@extras  | review-bot  | available |         | project | 1.0.0   |

  Scenario: An installed plugin shows the status that list gives it
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name     | version |
      | alphabet | 1.0.0   |
      | alpha    | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name     | version |
      | alphabet | 1.0.0   |
      | alpha    | 2.0.0   |
    When the user runs "/claude:plugin search alpha"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id             | name     | status     | reasons | scope   | version |
      | tools       | alpha@tools    | alpha    | upgradable |         | project | 1.0.0   |
      | tools       | alphabet@tools | alphabet | available  |         | project | 1.0.0   |

  Scenario: A plugin the project installed from a user marketplace shows once, with the project scope (SROW-02, D-13-17)
    Given the marketplace "official" is published as a dir source
    Given the marketplace "official" offers these plugins with descriptions:
      | name  | version | description   |
      | alpha | 1.0.0   | Reviews code  |
      | beta  | 1.0.0   | Reviews tests |
    Given the marketplace "official" is added to the user scope
    Given the user has run "/claude:plugin install alpha@official --scope project"
    When the user runs "/claude:plugin search reviews"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id             | name  | status    | reasons | scope   | version | description   |
      | official    | alpha@official | alpha | installed |         | project | 1.0.0   | Reviews code  |
      | official    | beta@official  | beta  | available |         | user    | 1.0.0   | Reviews tests |

  Scenario: A plugin the project installed is not offered as available when only the project's catalog of a shared marketplace folder is unreadable (SRCH-04, D-13-17)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with descriptions:
      | name  | version | description   |
      | alpha | 1.0.0   | Reviews code  |
      | beta  | 1.0.0   | Reviews tests |
    Given the marketplace "tools" has the file "project/marketplace.json" at its root with this text:
      """
      {"name":"tools","owner":{"name":"features"},"plugins":[{"name":"alpha","source":"./plugins/alpha","version":"1.0.0","description":"Reviews code"}]}
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools/project/marketplace.json --scope project"
    Given the user has run "/claude:plugin install alpha@tools --scope project"
    Given the marketplace "tools" has the file "project/marketplace.json" at its root with this text:
      """
      not json
      """
    When the user runs "/claude:plugin search reviews"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id         | name | status    | reasons | scope | version | description   |
      | tools       | beta@tools | beta | available |         | user  | 1.0.0   | Reviews tests |

  Scenario: A git-source plugin with no clone shows as remote, and the git host receives no request (SRCH-07, NFR-5)
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search ghp"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id        | name | status | reasons | scope |
      | tools       | ghp@tools | ghp  | remote |         | user  |
    Then the git host receives no request

  Scenario: The scope flag keeps the rows of that scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name       | version |
      | review-bot | 1.0.0   |
    Given the marketplace "extras" is added to the project scope
    When the user runs "/claude:plugin search review --scope project"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name       | status    | reasons | scope   | version |
      | extras      | review-bot@extras | review-bot | available |         | project | 1.0.0   |

  Scenario: An unreadable catalog shows as failed after the matches of a good one
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "broken" is published as a dir source
    Given the marketplace "broken" offers these plugins:
      | name   | version |
      | review | 1.0.0   |
    Given the marketplace "broken" is added to the user scope
    Given the manifest of the marketplace "broken" is no longer valid json
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search                       |
      | severity            | error                               |
      | needs reload        | false                               |
      | summary             | A marketplace operation has failed. |
      | tally label         | Plugin search                       |
      | tally failures      | 1                                   |
      | tally warnings      | 0                                   |
      | tally success count | 1                                   |
      | tally success verb  | matched                             |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   |
    Then the result lists these marketplaces:
      | name   | scope | status |
      | broken | user  | failed |

  Scenario Outline: A status filter keeps only the matches that list shows with that status (SRCH-10)
    Given the marketplace "kits" is published as a dir source
    Given the marketplace "kits" offers these plugins:
      | name          | version |
      | kit-available | 1.0.0   |
      | kit-installed | 1.0.0   |
      | kit-partial   | 1.0.0   |
    Given the published plugin "kit-partial" of the marketplace "kits" has an output style
    Given the marketplace "kits" is added to the user scope
    Given the user has run "/claude:plugin install kit-installed@kits --scope user"
    Given the marketplace "kits" publishes this manifest:
      """
      {
        "name": "kits",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "kit-available", "source": "./plugins/kit-available", "version": "1.0.0" },
          { "name": "kit-installed", "source": "./plugins/kit-installed", "version": "1.0.0" },
          { "name": "kit-partial", "source": "./plugins/kit-partial", "version": "1.0.0" },
          { "name": "kit-unavailable", "source": { "source": "npm", "package": "kit-unavailable" }, "version": "1.0.0" }
        ]
      }
      """
    When the user runs "/claude:plugin search kit <filter>"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id          | name   | status   | reasons   | scope | version |
      | kits        | <name>@kits | <name> | <status> | <reasons> | user  | 1.0.0   |

    Examples:
      | filter        | name            | status              | reasons               |
      | --installed   | kit-installed   | installed           |                       |
      | --available   | kit-available   | available           |                       |
      | --unavailable | kit-unavailable | unavailable         | unsupported source    |
      | --partial     | kit-partial     | partially-available | unsupported component |

  Scenario: Two status filters keep the matches of either one (SRCH-10)
    Given the marketplace "kits" is published as a dir source
    Given the marketplace "kits" offers these plugins:
      | name          | version |
      | kit-available | 1.0.0   |
      | kit-installed | 1.0.0   |
      | kit-partial   | 1.0.0   |
    Given the published plugin "kit-partial" of the marketplace "kits" has an output style
    Given the marketplace "kits" is added to the user scope
    Given the user has run "/claude:plugin install kit-installed@kits --scope user"
    Given the marketplace "kits" publishes this manifest:
      """
      {
        "name": "kits",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "kit-available", "source": "./plugins/kit-available", "version": "1.0.0" },
          { "name": "kit-installed", "source": "./plugins/kit-installed", "version": "1.0.0" },
          { "name": "kit-partial", "source": "./plugins/kit-partial", "version": "1.0.0" },
          { "name": "kit-unavailable", "source": { "source": "npm", "package": "kit-unavailable" }, "version": "1.0.0" }
        ]
      }
      """
    When the user runs "/claude:plugin search kit --available --unavailable"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                   | name            | status      | reasons            | scope | version |
      | kits        | kit-available@kits   | kit-available   | available   |                    | user  | 1.0.0   |
      | kits        | kit-unavailable@kits | kit-unavailable | unavailable | unsupported source | user  | 1.0.0   |

  Scenario: The remote filter keeps the git-source plugin not yet cloned, and the git host receives no request (SRCH-10, NFR-5)
    Given the git repository "kit-remote" holds these plugins:
      | name       | version | path |
      | kit-remote | 1.0.0   |      |
    Given the marketplace "kits" is published as a dir source
    Given the marketplace "kits" offers these plugins:
      | name          | version |
      | kit-available | 1.0.0   |
    Given the marketplace "kits" offers these plugins from git repositories:
      | name       | source kind | repository | pinned |
      | kit-remote | github      | kit-remote | false  |
    Given the marketplace "kits" is added to the user scope
    When the user runs "/claude:plugin search kit --remote"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id              | name       | status | reasons | scope |
      | kits        | kit-remote@kits | kit-remote | remote |         | user  |
    Then the git host receives no request

  Scenario: A status filter that no match passes says nothing matched (SRCH-10)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | deploy | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search deploy --installed" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      Plugin search: nothing matched.
      """

  Scenario: The limit flag sets how many matches show, and the tally counts the rest (SRCH-09)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name     | version |
      | review-a | 1.0.0   |
      | review-b | 1.0.0   |
      | review-c | 1.0.0   |
      | review-d | 1.0.0   |
      | review-e | 1.0.0   |
      | deploy   | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review --limit 2" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ review-a@tools [user] v1.0.0 (available)
      ○ review-b@tools [user] v1.0.0 (available)

      Plugin search: 5 matched, 3 not shown
      """

  Scenario: Pi's JSON mode gives the number of matches the limit leaves out (SRCH-09)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name     | version |
      | review-a | 1.0.0   |
      | review-b | 1.0.0   |
      | review-c | 1.0.0   |
      | review-d | 1.0.0   |
      | review-e | 1.0.0   |
      | deploy   | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review --limit 2" in pi's json mode
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 5             |
      | tally success verb  | matched       |
      | omitted             | 3             |
    Then the result lists these plugins:
      | marketplace | id             | name     | status    | reasons | scope | version |
      | tools       | review-a@tools | review-a | available |         | user  | 1.0.0   |
      | tools       | review-b@tools | review-b | available |         | user  | 1.0.0   |

  Scenario: A limit above the number of matches leaves nothing out (SRCH-09)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name     | version |
      | review-a | 1.0.0   |
      | review-b | 1.0.0   |
      | review-c | 1.0.0   |
      | deploy   | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review --limit 50" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ review-a@tools [user] v1.0.0 (available)
      ○ review-b@tools [user] v1.0.0 (available)
      ○ review-c@tools [user] v1.0.0 (available)

      Plugin search: 3 matched
      """

  Scenario: The limit flag may stand before the terms (SRCH-09)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name     | version |
      | review-a | 1.0.0   |
      | review-b | 1.0.0   |
      | review-c | 1.0.0   |
      | review-d | 1.0.0   |
      | review-e | 1.0.0   |
      | deploy   | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search --limit 2 review" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ review-a@tools [user] v1.0.0 (available)
      ○ review-b@tools [user] v1.0.0 (available)

      Plugin search: 5 matched, 3 not shown
      """

  Scenario: When the limit flag stands more than once, the last one counts (SRCH-09)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name     | version |
      | review-a | 1.0.0   |
      | review-b | 1.0.0   |
      | review-c | 1.0.0   |
      | review-d | 1.0.0   |
      | review-e | 1.0.0   |
      | deploy   | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin search review --limit 1 --limit 9 --limit 2" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ review-a@tools [user] v1.0.0 (available)
      ○ review-b@tools [user] v1.0.0 (available)

      Plugin search: 5 matched, 3 not shown
      """

  Scenario: The limit applies to the matches that the status filter keeps (SRCH-09, SRCH-10)
    Given the marketplace "kits" is published as a dir source
    Given the marketplace "kits" offers these plugins:
      | name  | version |
      | kit-a | 1.0.0   |
      | kit-b | 1.0.0   |
      | kit-c | 1.0.0   |
    Given the marketplace "kits" is added to the user scope
    Given the user has run "/claude:plugin install kit-c@kits --scope user"
    When the user runs "/claude:plugin search kit --available --limit 1" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ○ kit-a@kits [user] v1.0.0 (available)

      Plugin search: 2 matched, 1 not shown
      """

  Scenario: A search after a marketplace update shows the plugins the new catalog lists (SCAN-01)
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | reviewer    | 1.0.0   |
      | deploy      | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | review-bot  | 1.0.0   |
      | deploy      | 1.0.0   |
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   |
      | tools       | reviewer@tools    | reviewer    | available |         | user  | 1.0.0   |
    When the user runs "/claude:plugin marketplace update tools --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope | status  |
      | tools | user  | updated |
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   |
      | tools       | review-bot@tools  | review-bot  | available |         | user  | 1.0.0   |

  Scenario: A search after a marketplace remove no longer shows the plugins of that marketplace (SCAN-01)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "extras" is published as a dir source
    Given the marketplace "extras" offers these plugins:
      | name       | version |
      | review-bot | 1.0.0   |
    Given the marketplace "extras" is added to the user scope
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   |
      | extras      | review-bot@extras | review-bot  | available |         | user  | 1.0.0   |
    When the user runs "/claude:plugin marketplace remove extras --scope user"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name   | scope | status  |
      | extras | user  | removed |
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   |

  Scenario: A search after a reset finds the plugins of the marketplace the reset added again (SCAN-01)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | reviewer    | 1.0.0   |
      | deploy      | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin search review"
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | false                     |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope   | version |
      | tools       | code-review@tools | code-review | available |         | project | 1.0.0   |
      | tools       | reviewer@tools    | reviewer    | available |         | project | 1.0.0   |

  Scenario: A search after an edit of a local catalog shows the plugins the edited catalog lists (SCAN-01)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | reviewer    | 1.0.0   |
      | deploy      | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin search review"
    Given the marketplace "tools" offers these plugins:
      | name        | version |
      | code-review | 1.0.0   |
      | review-bot  | 1.0.0   |
      | deploy      | 1.0.0   |
    When the user runs "/claude:plugin search review"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 2             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id                | name        | status    | reasons | scope | version |
      | tools       | code-review@tools | code-review | available |         | user  | 1.0.0   |
      | tools       | review-bot@tools  | review-bot  | available |         | user  | 1.0.0   |

  Scenario: The completions offer the search command (SCMD-02)
    When the user requests plugin completions for "sea"
    Then the plugin completion set for "sea" contains these suggestions:
      | label  | value     | description |
      | search | "search " |             |

  Scenario: Search completes its flags (SCMD-02)
    When the user requests plugin completions for "search review -"
    Then the plugin completion set for "search review -" contains these suggestions:
      | label         | value                          | description                            |
      | --scope       | "search review --scope "       | Scope: user or project                 |
      | --installed   | "search review --installed "   | Show installed plugins                 |
      | --available   | "search review --available "   | Show available plugins                 |
      | --unavailable | "search review --unavailable " | Show unavailable plugins               |
      | --partial     | "search review --partial "     | Show partially available plugins       |
      | --remote      | "search review --remote "      | Show remote plugins                    |
      | --limit       | "search review --limit "       | Show at most <n> matches (default: 20) |

  Scenario: After --limit the completions offer nothing (SCMD-02)
    When the user requests plugin completions for "search review --limit -"
    Then the plugin completion set for "search review --limit -" has no suggestions
