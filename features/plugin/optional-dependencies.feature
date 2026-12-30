Feature: Plugin optional dependencies

  A plugin's own manifest can list plugins that are installed with it and that
  the user can turn off or remove alone. The scenarios run the real extension in
  a headless Pi and use local marketplaces and a local git host in place of
  published ones.

  Background:
    Given the marketplace "tools" is published as a dir source

  Scenario: Installing a plugin installs its optional dependencies after it
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | app@tools    | app          | installed |         | project | 1.0.0   |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    When the user reloads pi
    Then the session offers these skills:
      | command             | description              |
      | /skill:app-skill    | A skill of app 1.0.0.    |
      | /skill:helper-skill | A skill of helper 1.0.0. |

  Scenario Outline: Installing a plugin whose optional dependency cannot be installed keeps the plugin and names the dependency
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the git repository "old" holds these plugins:
      | name | version | path |
      | old  | 1.0.0   |      |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | old  | url         | old        | false  |
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": [<dependency>] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "other" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons  | scope   | version | cause chain                              | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | installed |          | project | 1.0.0   |                                          |                 |       |                  |
      | tools            | project           | <key>     | <key>     | skipped   | <reason> | project |         | app@tools lists it as optional, <cause>  | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

    Examples:
      | dependency                             | key        | reason              | cause                                                                                                                                                                                                                                                                              |
      | "base"                                 | base@tools | not in manifest     | Plugin "base" not found in marketplace "tools".                                                                                                                                                                                                                                    |
      | { "name": "old", "version": "^9.0.0" } | old@tools  | no matching version | Dependency "old@tools" has no release tag satisfying ^9.0.0.                                                                                                                                                                                                                       |
      | "lib@other"                            | lib@other  | cross-marketplace   | Dependency "lib@other", declared by "app@tools", is from marketplace "other", which root marketplace "tools" does not allow. Install "lib@other" manually first, or add "other" to allowCrossMarketplaceDependenciesOn in the marketplace.json for root marketplace "tools". |

  Scenario: Installing a plugin brings the library of an uncached optional git plugin
    Given the git repository "helper" holds these plugins:
      | name   | version | path | dependencies |
      | helper | 1.0.0   |      | lib          |
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name   | source kind | repository | pinned |
      | helper | url         | helper     | true   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | app@tools    | app          | installed |         | project | 1.0.0   |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |
      | tools            | project           | lib@tools    | lib@tools    | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
      | lib@tools    | 1.0.0   | true    |

  Scenario: Installing a plugin brings the library of a fetched optional git plugin
    Given the git repository "helper" holds these plugins:
      | name   | version | path | dependencies |
      | helper | 1.0.0   |      | lib          |
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name   | source kind | repository | pinned |
      | helper | url         | helper     | true   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin fetch helper@tools --scope project"
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | app@tools    | app          | installed |         | project | 1.0.0   |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |
      | tools            | project           | lib@tools    | lib@tools    | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
      | lib@tools    | 1.0.0   | true    |

  Scenario: Installing a plugin leaves out an uncached optional git plugin with a missing library
    Given the git repository "helper" holds these plugins:
      | name   | version | path | dependencies |
      | helper | 1.0.0   |      | lib          |
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name   | source kind | repository | pinned |
      | helper | url         | helper     | true   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons           | scope   | version | cause chain                                                                                | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools    | app          | installed |                   | project | 1.0.0   |                                                                                            |                 |       |                  |
      | tools            | project           | helper@tools | helper@tools | skipped   | dependency failed | project |         | app@tools lists it as optional, Dependency "lib@tools" is not declared by its marketplace. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Installing a plugin leaves out a fetched optional git plugin with a missing library
    Given the git repository "helper" holds these plugins:
      | name   | version | path | dependencies |
      | helper | 1.0.0   |      | lib          |
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" offers these plugins from git repositories:
      | name   | source kind | repository | pinned |
      | helper | url         | helper     | true   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin fetch helper@tools --scope project"
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons           | scope   | version | cause chain                                                                                | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools    | app          | installed |                   | project | 1.0.0   |                                                                                            |                 |       |                  |
      | tools            | project           | helper@tools | helper@tools | skipped   | dependency failed | project |         | app@tools lists it as optional, Dependency "lib@tools" is not declared by its marketplace. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Installing a plugin leaves out an optional dependency that the config turns off
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | helper | false   |
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | installed |         | project | 1.0.0   | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | helper@tools | false   |
      | app@tools    |         |

  Scenario: Installing a plugin installs the optional dependencies of its dependencies
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   | lib          |
      | lib    | 1.2.0   |              |
      | helper | 1.0.0   |              |
      | extra  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "1.2.0", "optionalDependencies": ["helper"] }
      """
    Given the published plugin "helper" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "helper", "version": "1.0.0", "optionalDependencies": ["extra", "lib"] }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | app@tools    | app          | installed |         | project | 1.0.0   |
      | tools            | project           | extra@tools  | extra@tools  | installed |         | project | 1.0.0   |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |
      | tools            | project           | lib@tools    | lib@tools    | installed |         | project | 1.2.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | extra@tools  | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
      | lib@tools    | 1.2.0   | true    |

  Scenario: Installing a plugin installs an optional dependency that is off by default turned off
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the published plugin "helper" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "helper", "version": "1.0.0", "defaultEnabled": false }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons           | scope   | version | hint   |
      | tools            | project           | app@tools    | app          | installed |                   | project | 1.0.0   |        |
      | tools            | project           | helper@tools | helper@tools | disabled  | installs disabled | project | 1.0.0   | enable |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | false   |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |

  Scenario: Installing a plugin leaves out an optional dependency that requires a removed optional library
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   |              |
      | owner  | 1.0.0   |              |
      | helper | 1.0.0   | lib          |
      | lib    | 1.2.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the published plugin "owner" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "owner", "version": "1.0.0", "optionalDependencies": ["lib"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install owner@tools --scope project"
    Given the user has run "/claude:plugin uninstall lib@tools --scope project"
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons                | scope   | version | cause chain                                                                                                                                                                | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools    | app          | installed |                        | project | 1.0.0   |                                                                                                                                                                            |                 |       |                  |
      | tools            | project           | helper@tools | helper@tools | skipped   | dependency unsatisfied | project |         | app@tools lists it as optional, Dependency "lib@tools", which "helper@tools" needs, was removed. Install "lib@tools", then install "helper@tools" by name. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | owner@tools | 1.0.0 | true |

  Scenario: Installing a plugin leaves out an optional dependency whose own dependency is turned off
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   |              |
      | helper | 1.0.0   | lib          |
      | lib    | 1.2.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | true                                |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons                | scope   | version | cause chain                                                                                                                                                                | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools    | app          | installed |                        | project | 1.0.0   |                                                                                                                                                                            |                 |       |                  |
      | tools            | project           | helper@tools | helper@tools | skipped   | dependency unsatisfied | project |         | app@tools lists it as optional, Dependency "lib@tools", which "helper@tools" needs, is turned off. Enable "lib@tools", then install "helper@tools" by name. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.2.0   | false   |

  Scenario: Installing an optional dependency ignores its Claude Code version requirement
    Given the marketplace "hub" is published as a url source
    Given the marketplace "hub" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the published plugin "app" of the marketplace "hub" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["lib"] }
      """
    Given the published plugin "lib" of the marketplace "hub" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "1.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "hub" is added to the project scope
    When the user runs "/claude:plugin install app@hub --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id      | name    | status    | reasons | scope   | version |
      | hub              | project           | app@hub | app     | installed |         | project | 1.0.0   |
      | hub              | project           | lib@hub | lib@hub | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id      | version | enabled |
      | app@hub | 1.0.0   | true    |
      | lib@hub | 1.0.0   | true    |

  Scenario: Installing an optional dependency keeps the latest release even when an older tag fits Claude Code
    Given the marketplace "hub" is published as a url source
    Given the marketplace "hub" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "hub" tags its current commit "lib--v1.0.0"
    Given the marketplace "hub" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 2.0.0   |
    Given the published plugin "lib" of the marketplace "hub" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the published plugin "app" of the marketplace "hub" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["lib"] }
      """
    Given the marketplace "hub" is added to the project scope
    When the user runs "/claude:plugin install app@hub --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id      | name    | status    | reasons | scope   | version |
      | hub              | project           | app@hub | app     | installed |         | project | 1.0.0   |
      | hub              | project           | lib@hub | lib@hub | installed |         | project | 2.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id      | version | enabled |
      | app@hub | 1.0.0   | true    |
      | lib@hub | 2.0.0   | true    |

  Scenario: Applying a config installs the optional dependencies of its plugin
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper", "gone"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade           |
      | severity            | warning                             |
      | needs reload        | true                                |
      | summary             | A plugin operation needs attention. |
      | tally label         | Reconcile                           |
      | tally failures      | 0                                   |
      | tally warnings      | 1                                   |
      | tally success count | 2                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status    | reasons              | scope   | version | cause chain                                                                               | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools    | app    | installed |                      | project | 1.0.0   |                                                                                           |                 |       |                  |
      | tools            | project           | helper@tools | helper | installed | dependency installed | project | 1.0.0   |                                                                                           |                 |       |                  |
      | tools            | project           | gone@tools   | gone   | skipped   | not in manifest      | project |         | app@tools lists it as optional, Plugin "gone" not found in marketplace "tools". | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |

  Scenario: Importing a plugin installs its optional dependencies
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true },
        "extraKnownMarketplaces": {
          "tools": { "source": { "source": "directory", "path": "{home}/marketplaces/tools" } }
        }
      }
      """
    When the user runs "/claude:plugin import --scope project"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 3       |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | added              | app@tools    | app          | installed |         | project | 1.0.0   |
      | tools            | project           | added              | helper@tools | helper@tools | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |

  Scenario: Importing leaves out an optional dependency that the Claude Code settings turn off
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true, "helper@tools": false },
        "extraKnownMarketplaces": {
          "tools": { "source": { "source": "directory", "path": "{home}/marketplaces/tools" } }
        }
      }
      """
    When the user runs "/claude:plugin import --scope project"
    Then the result has these fields:
      | kind                | cascade |
      | severity            | info    |
      | needs reload        | true    |
      | tally label         | Import  |
      | tally failures      | 0       |
      | tally warnings      | 0       |
      | tally success count | 2       |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id        | name | status    | reasons | scope   | version | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | added              | app@tools | app  | installed |         | project | 1.0.0   | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Resetting a scope installs the optional dependencies again
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reset                     |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 3                         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id           | name   | status    | reasons              | scope   | version |
      | tools            | project           | added              | app@tools    | app    | installed |                      | project | 1.0.0   |
      | tools            | project           | added              | helper@tools | helper | installed | dependency installed | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
    Then the config bytes of the project scope are unchanged

  Scenario: Reset leaves a removed optional dependency uninstalled and restores a disabled one
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | extra  | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["extra", "helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable extra@tools --scope project"
    Given the user has run "/claude:plugin uninstall helper@tools --scope project"
    Given the config bytes of the project scope are remembered
    When the user runs "/claude:plugin reset --scope project"
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | marketplace status | id          | name  | status    | reasons | scope   | version | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | added              | app@tools   | app   | installed |         | project | 1.0.0   | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
      | tools            | project           | added              | extra@tools | extra | disabled  |         | project | 1.0.0   |                                                                                              |                 |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id          | version | enabled |
      | app@tools   | 1.0.0   | true    |
      | extra@tools | 1.0.0   | false   |
    Then the config bytes of the project scope are unchanged

  Scenario: A missing optional dependency is no pending change
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Pruning keeps an optional dependency while a plugin lists it, and removes it afterwards
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user runs "/claude:plugin prune --scope project"
    Then the result has these fields:
      | kind         | prune-empty |
      | severity     | info        |
      | needs reload | false       |
      | scope        | project     |
    When the user runs "/claude:plugin uninstall app@tools --prune --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status      | reasons           | scope   | version |
      | tools            | project           | app@tools    | app    | uninstalled |                   | project | 1.0.0   |
      | tools            | project           | helper@tools | helper | uninstalled | dependency pruned | project | 1.0.0   |
    Then the project scope has no installed plugins

  Scenario: A disabled optional dependency does not turn its plugin off
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user runs "/claude:plugin disable helper@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status   | reasons | scope   | version |
      | tools            | project           | helper@tools | helper | disabled |         | project | 1.0.0   |
    When the user reloads pi
    Then the session offers these skills:
      | command          | description           |
      | /skill:app-skill | A skill of app 1.0.0. |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | false   |

  Scenario: Updating a plugin installs an optional dependency that its new version lists
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 2.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "2.0.0", "optionalDependencies": ["helper"] }
      """
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version | from  | to    |
      | tools            | project           | app@tools    | app          | updated   |         | project |         | 1.0.0 | 2.0.0 |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |       |       |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 2.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |

  Scenario: Applying the move to a newer version installs an optional dependency that it lists
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 2.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "2.0.0", "optionalDependencies": ["helper"] }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 2                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version | from  | to    |
      | tools            | project           | app@tools    | app          | updated   |         | project |         | 1.0.0 | 2.0.0 |
      | tools            | project           | helper@tools | helper       | installed | dependency installed | project | 1.0.0   |       |       |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 2.0.0   | true    |
      | helper@tools | 1.0.0   | true    |

  Scenario: Applying a missing dependency reports same-named optional plugins in marketplace order
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name   | version |
      | helper | 1.0.0   |
      | kit    | 1.0.0   |
    Given the published plugin "helper" of the marketplace "other" has a skill with malformed frontmatter
    Given the published plugin "kit" of the marketplace "other" has a skill with malformed frontmatter
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "other" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   | lib          |
      | lib    | 1.0.0   |              |
      | helper | 1.0.0   |              |
    Given the marketplace "tools" allows dependencies on the marketplace "other"
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "1.0.0", "optionalDependencies": ["helper", "helper@other", "kit@other"] }
      """
    Given the published plugin "helper" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "clean", "version": "1.0.0" }
      """
    When the user runs "/claude:plugin apply --scope project"
    Then the command reports these results:
      | kind                      | severity | needs reload | summary                                | tally label | tally failures | tally warnings | tally success count | header                                                  | lines                                                                                                          |
      | reconcile-applied-cascade | warning  | true         | Some plugin operations need attention. | Reconcile   | 0              | 2              | 2                   |                                                         |                                                                                                                |
      | diagnostic                | warning  | false        |                                        |             |                |                |                     | Plugin "helper" [project] installed; 1 staging warning. | helper/helper-skill: Unexpected scalar at node end at line 1, column 13:\n\nname: 'one' two\n            ^^^\n |
      | diagnostic                | warning  | false        |                                        |             |                |                |                     | Plugin "kit" [project] installed; 1 staging warning.    | kit/kit-skill: Unexpected scalar at node end at line 1, column 13:\n\nname: 'one' two\n            ^^^\n       |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id           | name   | status    | reasons                               | scope   | version |
      | other            | project           | helper@other | helper | installed | dependency installed, malformed skill | project | 1.0.0   |
      | other            | project           | kit@other    | kit    | installed | dependency installed, malformed skill | project | 1.0.0   |
      | tools            | project           | lib@tools    | lib    | installed | dependency installed                  | project | 1.0.0   |
      | tools            | project           | helper@tools | helper | installed | dependency installed                  | project | 1.0.0   |

  Scenario: Enabling a plugin installs an optional dependency that is missing
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project", which warned
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | app@tools    | app          | installed |         | project | 1.0.0   |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |

  Scenario: An enable that apply makes installs no optional dependency
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project", which warned
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | true    |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | tools            | project           | app@tools | app  | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Updating leaves out a dependency removed while its holder's manifest was unreadable
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the installation record of the plugin "app@tools" in the project scope names a plugin root outside its marketplace
    Given the user has run "/claude:plugin uninstall helper@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 2.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "2.0.0", "optionalDependencies": ["helper"] }
      """
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | updated |         | project | 1.0.0 | 2.0.0 | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |

  Scenario: Updating a plugin leaves out an optional dependency the user removed
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 2.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "2.0.0", "optionalDependencies": ["helper"] }
      """
    When the user runs "/claude:plugin uninstall helper@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status      | reasons | scope   | version |
      | tools            | project           | helper@tools | helper | uninstalled |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | updated |         | project | 1.0.0 | 2.0.0 | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 2.0.0   | true    |

  Scenario: Enabling a plugin leaves out an optional dependency the user removed while it was off
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin uninstall helper@tools --scope project"
    When the user runs "/claude:plugin enable app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | installed |         | project | 1.0.0   | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | true    |

  Scenario: Uninstalling an optional dependency with the local option leaves the local file absent
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user runs "/claude:plugin uninstall helper@tools --scope project --local"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status      | reasons | scope   | version |
      | tools            | project           | helper@tools | helper | uninstalled |         | project | 1.0.0   |
    Then the "claude-plugins.local.json" file of the project scope does not exist
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |

  Scenario: Uninstalling an optional dependency keeps a local marketplace out of the base file
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/tools --scope project --local"
    Given the user has run "/claude:plugin install app@tools --scope project --local"
    When the user runs "/claude:plugin uninstall helper@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status      | reasons | scope   | version |
      | tools            | project           | helper@tools | helper | uninstalled |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope does not exist
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |

  Scenario: Uninstalling an optional dependency that another plugin requires writes nothing, and apply brings it back
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   |              |
      | web    | 1.0.0   | helper       |
      | helper | 1.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin install web@tools --scope project"
    Given the user has run "/claude:plugin install helper@tools --scope project"
    When the user runs "/claude:plugin uninstall helper@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status      | reasons                | scope   | version | cause chain           | cause truncated | leaks | rollback partial |
      | tools            | project           | helper@tools | helper | uninstalled | dependents unsatisfied | project | 1.0.0   | required by web@tools | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
      | web@tools |
    When the user runs "/claude:plugin apply --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status    | reasons              | scope   | version |
      | tools            | project           | helper@tools | helper | installed | dependency installed | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |
      | web@tools    | 1.0.0   | true    |

  Scenario: Import and a later update respect a disabled optional plugin under a marketplace alias
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these marketplaces:
      | name  | source                    | autoupdate |
      | alias | {home}/marketplaces/tools |            |
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true, "helper@tools": false, "other@tools": false },
        "extraKnownMarketplaces": {
          "tools": { "source": { "source": "directory", "path": "{home}/marketplaces/tools" } }
        }
      }
      """
    Given the user has run "/claude:plugin import --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 2.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "2.0.0", "optionalDependencies": ["helper"] }
      """
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | updated |         | project | 1.0.0 | 2.0.0 | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | app@alias    |         |
      | helper@alias | false   |

  Scenario: Import remembers the declined optional plugin of a newly installed helper
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
      | extra  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the published plugin "helper" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "helper", "version": "1.0.0", "optionalDependencies": ["extra"] }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true, "extra@tools": false, "other@tools": false },
        "extraKnownMarketplaces": {
          "tools": { "source": { "source": "directory", "path": "{home}/marketplaces/tools" } }
        }
      }
      """
    Given the user has run "/claude:plugin import --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 2.0.0   |
      | extra  | 1.0.0   |
    Given the published plugin "helper" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "helper", "version": "2.0.0", "optionalDependencies": ["extra"] }
      """
    When the user runs "/claude:plugin update helper@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status  | reasons | scope   | from  | to    | cause chain                                                                                 | cause truncated | leaks | rollback partial |
      | tools            | project           | helper@tools | helper | updated |         | project | 1.0.0 | 2.0.0 | left out: extra@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id          | enabled |
      | app@tools   |         |
      | extra@tools | false   |

  Scenario: Importing writes an optional dependency that the Claude Code settings turn off as off, and the next update leaves it out
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "app@tools": true, "helper@tools": false, "other@tools": false },
        "extraKnownMarketplaces": {
          "tools": { "source": { "source": "directory", "path": "{home}/marketplaces/tools" } }
        }
      }
      """
    Given the user has run "/claude:plugin import --scope project"
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 2.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "2.0.0", "optionalDependencies": ["helper"] }
      """
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    | cause chain                                                                                  | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | updated |         | project | 1.0.0 | 2.0.0 | left out: helper@tools, uninstalled or turned off earlier; install it by name to get it back | false           |       |                  |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           | enabled |
      | app@tools    |         |
      | helper@tools | false   |

  Scenario: Installing a plugin that requires a removed optional dependency turns the dependency on again
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | app    | 1.0.0   |              |
      | web    | 1.0.0   | helper       |
      | helper | 1.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin uninstall helper@tools --scope project"
    When the user runs "/claude:plugin install web@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name         | status    | reasons | scope   | version |
      | tools            | project           | helper@tools | helper@tools | installed |         | project | 1.0.0   |
      | tools            | project           | web@tools    | web          | installed |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        |
      | app@tools |
      | web@tools |

  Scenario: Installing a removed optional dependency by name brings it back enabled
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
      | helper | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin uninstall helper@tools --scope project"
    When the user runs "/claude:plugin install helper@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id           | name   | status    | reasons | scope   | version |
      | tools            | project           | helper@tools | helper | installed |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id           |
      | app@tools    |
      | helper@tools |
    When the user runs "/claude:plugin apply --scope project"
    Then the installation record of the project scope holds these plugins:
      | id           | version | enabled |
      | app@tools    | 1.0.0   | true    |
      | helper@tools | 1.0.0   | true    |

  Scenario: Installing a plugin by name that the config turns off writes true in each file that says false
    Given the marketplace "tools" offers these plugins:
      | name   | version |
      | app    | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    Given a config in scope project and layer local, with these marketplaces:
      | name  | source                    | autoupdate |
      | tools | {home}/marketplaces/tools |            |
    Given a config in scope project and layer local, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | app    | false   |
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version |
      | tools            | project           | app@tools | app  | installed |         | project | 1.0.0   |
    Then the "claude-plugins.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | true    |
    Then the "claude-plugins.local.json" file of the project scope declares these plugins:
      | id        | enabled |
      | app@tools | true    |

  Scenario: Promoting an installed dependency reports when its optional dependencies cannot be checked
    Given the marketplace "tools" offers these plugins with dependencies:
      | name   | version | dependencies |
      | client | 1.0.0   | app          |
      | app    | 1.0.0   |              |
      | helper | 1.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "optionalDependencies": ["helper"] }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install client@tools --scope project"
    Given the installation record of the plugin "app@tools" in the project scope names a plugin root outside its marketplace
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons                                | scope   | version | cause chain                                                                                     | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app  | installed | already installed, dependency promoted | project | 1.0.0   | Optional dependencies could not be checked. Install any missing plugins you need by name. | false           |       |                  |
