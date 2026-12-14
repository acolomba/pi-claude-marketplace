Feature: Plugin search

  The search shows the plugins whose name or description holds every search term,
  across the marketplaces of both scopes, with the best match first. The scenarios
  run the real extension in a headless Pi, with local marketplaces.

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

  Scenario Outline: A search with no usable term reports a usage error
    When the user runs "/claude:plugin <arguments>"
    Then the result has these fields:
      | kind         | usage-error                                                     |
      | severity     | error                                                           |
      | needs reload | false                                                           |
      | message      | <message>                                                       |
      | usage        | Usage: /claude:plugin search <term>... [--scope user\|project] |

    Examples:
      | arguments           | message                                |
      | search              | search requires at least one <term>.   |
      | search review ''    | Search term must not be empty.         |
      | search review --bad | Unknown flag: "--bad".                 |
