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
