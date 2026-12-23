Feature: Plugin status freshness

  A command or a completion shows what changed just before it, in a new Pi
  process too. Each scenario asks once before the change, so an answer kept from
  before it would show. A loopback https git host serves the git sources.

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

  Scenario: Uninstall completion offers a dependency right after an install added it from another marketplace
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the marketplace "other" is added to the project scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@other    |
    Given the marketplace "tools" allows dependencies on the marketplace "other"
    Given the marketplace "tools" is added to the project scope
    Given the user has requested plugin completions for "uninstall --scope project ", which had no suggestions
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user requests plugin completions for "uninstall --scope project "
    Then the plugin completion set for "uninstall --scope project " contains these suggestions:
      | label     | value                                  | description |
      | lib@other | "uninstall --scope project lib@other " |             |
      | app@tools | "uninstall --scope project app@tools " |             |

  Scenario: Partial update completion offers a plugin right after it is enabled again
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 2.0.0   |
    Given the user has requested plugin completions for "update --partial --scope project ", which had no suggestions
    Given the user has run "/claude:plugin enable app@tools --scope project"
    When the user requests plugin completions for "update --partial --scope project "
    Then the plugin completion set for "update --partial --scope project " contains these suggestions:
      | label     | value                                         | description |
      | app@tools | "update --partial --scope project app@tools " |             |

  Scenario: Install completion offers a new plugin right after the update of another plugin refreshed their marketplace
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has requested plugin completions for "install --scope project ", which had no suggestions
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | app   | 1.0.0   |
      | fresh | 1.0.0   |
    Given the user has run "/claude:plugin update app@tools --scope project"
    When the user requests plugin completions for "install --scope project "
    Then the plugin completion set for "install --scope project " contains these suggestions:
      | label       | value                                  | description |
      | fresh@tools | "install --scope project fresh@tools " |             |

  Scenario: Install completion offers the plugins of a catalog right after the catalog is repaired
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the manifest of the marketplace "tools" is no longer valid json
    Given the user has requested plugin completions for "install --scope project ", which had no suggestions
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    When the user requests plugin completions for "install --scope project "
    Then the plugin completion set for "install --scope project " contains these suggestions:
      | label     | value                                | description |
      | app@tools | "install --scope project app@tools " |             |
