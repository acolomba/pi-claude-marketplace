Feature: Plugin status freshness

  A command shows what the command before it changed, in a new Pi process too.
  Each scenario asks once before the change, so an answer kept from before it
  would show. A loopback https git host serves the marketplace and the plugin.

  Scenario: The list shows a git-source plugin as available right after it is fetched
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin list --scope project"
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    When the user runs "/claude:plugin list --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status    | reasons | version |
      | gits             | project           | ghp@gits | ghp  | available |         | 1.0.0   |

  Scenario: A search for available plugins shows a git-source plugin right after it is fetched
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a url source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | false  |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin search ghp --available"
    Given the user has run "/claude:plugin fetch ghp@gits --scope project"
    When the user runs "/claude:plugin search ghp --available"
    Then the result lists these plugins:
      | marketplace | id       | name | status    | reasons | scope   | version |
      | gits        | ghp@gits | ghp  | available |         | project | 1.0.0   |

  Scenario: A search shows the new version of a plugin right after the update of another plugin refreshed their marketplace
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | formatter | 1.0.0   |
      | linter    | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install formatter@tools --scope project"
    Given the user has run "/claude:plugin search linter"
    Given the marketplace "tools" offers these plugins:
      | name      | version |
      | formatter | 1.0.0   |
      | linter    | 2.0.0   |
    Given the user has run "/claude:plugin update formatter@tools --scope project"
    When the user runs "/claude:plugin search linter"
    Then the result lists these plugins:
      | marketplace | id           | name   | status    | reasons | scope   | version |
      | tools       | linter@tools | linter | available |         | project | 2.0.0   |
