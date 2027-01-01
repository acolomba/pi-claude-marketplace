Feature: Plugin install source

  An install can find its marketplace or add one from its address.
  Local folders and a loopback git server stand in for published catalogs.

  Scenario: A bare name selects the only matching marketplace
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    When the user runs "/claude:plugin install demo"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope | version |
      | tools            | user              | demo@tools | demo | installed |         | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id         | version | enabled |
      | demo@tools | 1.0.0   | true    |

  Scenario: A bare name shared by two catalogs lists both choices
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | demo | 2.0.0   |
    Given the marketplace "more" is added to the project scope
    When the user runs "/claude:plugin install demo --scope project"
    Then the result has these fields:
      | kind     | usage-error                             |
      | severity | error                                   |
      | needs reload | false |
      | usage | Usage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] \| <git-address> [--scope user\|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...] |
      | message  | Choose one plugin: demo@more, demo@tools. |
    Then the project scope has no installed plugins

  Scenario: An install adds the named marketplace before installing its plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    When the user runs "/claude:plugin install demo --marketplace {home}/marketplaces/tools --scope project"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | false        |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id         | name | status    | reasons | scope   | version |
      | tools            | user              | added              |            |      |           |         |         |         |
      | tools            | project           |                    | demo@tools | demo | installed |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source                    |
      | tools | {home}/marketplaces/tools |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | demo@tools | 1.0.0   | true    |

  Scenario: A git address installs the only plugin from its catalog
    Given the marketplace "tools" is published as a github source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    When the user runs "/claude:plugin install acme/tools"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | false        |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace clone note | marketplace clone url | id         | name | status    | reasons | scope   | version |
      | tools            | user              | added              | via-https | https://github.com/acme/tools.git |            |      |           |         |         |         |
      | tools            | user           |                    |   |   | demo@tools | demo | installed |         | user | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope declares these marketplaces:
      | name  | source     |
      | tools | acme/tools |
    Then the installation record of the user scope holds these plugins:
      | id         | version | enabled |
      | demo@tools | 1.0.0   | true    |
