Feature: Marketplace submodules

  A marketplace whose plugins live in git submodules fetches only the submodules that hold its plugin files, as
  Claude Code's marketplace clone does (D-SG-39), on every add and every update. A loopback https git host serves
  the marketplace and each submodule repository.

  Scenario Outline: Adding a marketplace fetches only the submodule that holds its plugin
    Given the git repository "alpha" holds these plugins:
      | name  | version | path |
      | alpha | 1.0.0   |      |
    Given the git repository "big" holds these skills:
      | name      | description     | path |
      | big-skill | A skill of big. |      |
    Given the marketplace "tools" is published as a <source kind> source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "alpha", "source": "./plugins/alpha"}]}
      """
    Given the marketplace "tools" holds the git repository "alpha" as a submodule at "plugins/alpha"
    Given the marketplace "tools" holds the git repository "big" as a submodule at "vendor/big"
    When the user runs "/claude:plugin marketplace add <source> --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status |
      | tools | project | added  |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/alpha.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin install alpha@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command            | description             |
      | /skill:alpha-skill | A skill of alpha 1.0.0. |

    @url
    Examples:
      | source kind | source                            |
      | url         | https://{git host}/acme/tools.git |

  Scenario Outline: Adding a github marketplace fetches only the submodule that holds its plugin and names its clone transport
    Given the git repository "alpha" holds these plugins:
      | name  | version | path |
      | alpha | 1.0.0   |      |
    Given the git repository "big" holds these skills:
      | name      | description     | path |
      | big-skill | A skill of big. |      |
    Given the marketplace "tools" is published as a <source kind> source
    Given the marketplace "tools" publishes this manifest:
      """
      {"name": "tools", "owner": {"name": "features"}, "plugins": [{"name": "alpha", "source": "./plugins/alpha"}]}
      """
    Given the marketplace "tools" holds the git repository "alpha" as a submodule at "plugins/alpha"
    Given the marketplace "tools" holds the git repository "big" as a submodule at "vendor/big"
    When the user runs "/claude:plugin marketplace add <source> --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name  | scope   | status | clone note | clone url                         |
      | tools | project | added  | via-https  | https://github.com/acme/tools.git |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tools.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | POST   | /acme/tools.git/git-upload-pack                   | 200    |
      | GET    | /acme/alpha.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
      | POST   | /acme/alpha.git/git-upload-pack                   | 200    |
    When the user runs "/claude:plugin install alpha@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id          | name  | status    | reasons | scope   | version |
      | tools            | project           | alpha@tools | alpha | installed |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command            | description             |
      | /skill:alpha-skill | A skill of alpha 1.0.0. |

    @github
    Examples:
      | source kind | source     |
      | github      | acme/tools |
