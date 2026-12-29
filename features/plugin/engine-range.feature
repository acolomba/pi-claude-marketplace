Feature: Plugin engine range

  Plugins declare which releases of Claude Code they support.
  A local git host and a folder stand in for the marketplaces.

  Scenario: Installing a plugin whose engines ask for a newer Claude Code release is refused and names the range and the way out
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status | reasons          | scope   | cause chain                                                                                                                      | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the project scope has no installed plugins
    Then the "claude-plugins.json" file of the project scope declares no plugins

  Scenario: Installing a plugin whose engines end below the followed release says that a newer version of the plugin may fit
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": "<2.1.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status | reasons          | scope   | cause chain                                                                                                                             | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code <2.1.0. This extension follows Claude Code {claude code release}. A newer version of the plugin may fit. | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: Installing a plugin whose required dependency has no release that fits is refused, and names the dependency
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | lib  | 1.0.0   |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "1.0.0", "engines": { "claude-code": ">=90.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "lib--v1.0.0"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | Some plugin operations have failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status | reasons           | scope   | cause chain                                                                                                                     | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | failed | dependency failed | project |                                                                                                                                 |                 |       |                  |
      | tools            | project           | lib@tools | lib@tools | failed | engines mismatch  | project | "lib" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: Installing a plugin takes the range of its plugin.json over the range of its entry
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
      | kit  | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.0.0", "engines": { "claude-code": ">=2.0.0" } }
      """
    Given the published plugin "kit" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "kit", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "Publisher" },
        "plugins": [
          { "name": "tool", "source": "./plugins/tool", "engines": { "claude-code": ">=99.0.0" } },
          { "name": "kit", "source": "./plugins/kit", "engines": { "claude-code": ">=2.0.0" } }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | tool@tools | tool | installed |         | project | 1.0.0   |
    When the user runs "/claude:plugin install kit@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons          | scope   | cause chain                                                                                                                     | cause truncated | leaks | rollback partial |
      | tools            | project           | kit@tools | kit  | failed | engines mismatch | project | "kit" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |

  Scenario: Enabling a plugin whose marketplace holds another release that does not fit is refused
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the user has run "/claude:plugin disable tool@tools --scope project"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user runs "/claude:plugin enable tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status | reasons          | scope   | cause chain                                                                                                                      | cause truncated | leaks | rollback partial | version |
      | tools            | project           | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | tool@tools | 1.0.0   | false   |

  Scenario: Enabling a plugin writes the release that its record holds, whatever its engines ask for
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the user has run "/claude:plugin disable tool@tools --scope project"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user runs "/claude:plugin enable tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | tool@tools | tool | installed |         | project | 1.0.0   |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | tool@tools | 1.0.0   | true    |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 1.0.0. |

  Scenario: Applying a config whose plugin does not fit names the range
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    Given a config in scope project and layer base, with these plugins:
      | marketplace | plugin | enabled |
      | tools       | tool   |         |
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade      |
      | severity       | error                          |
      | needs reload   | false                          |
      | summary        | A plugin operation has failed. |
      | tally label    | Reconcile                      |
      | tally failures | 1                              |
      | tally warnings | 0                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status | reasons          | scope   | cause chain                                                                                                                      | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: Importing a plugin whose engines do not fit names the range
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    Given the claude code settings file of the project scope holds this text:
      """
      {
        "enabledPlugins": { "tool@tools": true },
        "extraKnownMarketplaces": {
          "tools": { "source": { "source": "git", "url": "https://{git host}/acme/tools.git" } }
        }
      }
      """
    When the user runs "/claude:plugin import --scope project"
    Then the result has these fields:
      | kind                | cascade                        |
      | severity            | error                          |
      | needs reload        | false                          |
      | summary             | A plugin operation has failed. |
      | tally label         | Import                         |
      | tally failures      | 1                              |
      | tally warnings      | 0                              |
      | tally success count | 1                              |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id         | name | status | reasons          | scope   | cause chain                                                                                                                      | cause truncated | leaks | rollback partial |
      | tools            | project           | skipped            | already added       | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the project scope has no installed plugins

  Scenario: A plugin from a local folder installs with a note about its engines
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 2.0.0   |              |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "app", "version": "1.0.0", "dependencies": ["lib"], "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons | scope   | version | cause chain                                                                                                                                                          | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | installed |         | project | 1.0.0   | "app" 1.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. It is installed anyway, because its marketplace is a local folder. | false           |       |                  |
      | tools            | project           | lib@tools | lib@tools | installed |         | project | 2.0.0   | "lib" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. It is installed anyway, because its marketplace is a local folder. | false           |       |                  |

  Scenario: Info on a plugin whose engines do not fit names the range
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin info tool@tools"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                       |
      | marketplace details autoupdate | false                                                                                                                             |
      | marketplace name               | tools                                                                                                                             |
      | marketplace scope              | project                                                                                                                           |
      | needs reload                   | false                                                                                                                             |
      | plugin components resolved     | true                                                                                                                              |
      | plugin components skills       | tool-skill                                                                                                                        |
      | plugin id                      | tool@tools                                                                                                                        |
      | plugin name                    | tool                                                                                                                              |
      | plugin notes                   | version 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. |
      | plugin reasons                 |                                                                                                                                   |
      | plugin status                  | available                                                                                                                         |
      | plugin version                 | 2.0.0                                                                                                                             |
      | severity                       | info                                                                                                                              |

  Scenario: Info on an installed plugin whose engines no longer fit says so, and the plugin keeps working after a reload
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user runs "/claude:plugin info tool@tools"
    Then the result has these fields:
      | kind                           | plugin-info                                                                                                                                                           |
      | marketplace details autoupdate | false                                                                                                                                                                 |
      | marketplace name               | tools                                                                                                                                                                 |
      | marketplace scope              | project                                                                                                                                                               |
      | needs reload                   | false                                                                                                                                                                 |
      | plugin components resolved     | true                                                                                                                                                                  |
      | plugin components skills       | tool-skill                                                                                                                                                            |
      | plugin id                      | tool@tools                                                                                                                                                            |
      | plugin name                    | tool                                                                                                                                                                  |
      | plugin notes                   | version 1.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. The installed plugin keeps running. |
      | plugin reasons                 |                                                                                                                                                                       |
      | plugin scope                   | project                                                                                                                                                               |
      | plugin status                  | installed                                                                                                                                                             |
      | plugin version                 | 1.0.0                                                                                                                                                                 |
      | severity                       | info                                                                                                                                                                  |
    When the user reloads pi
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 1.0.0. |

  Scenario: Updating a plugin whose newest release does not fit leaves it in place and says why
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user runs "/claude:plugin update tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons          | scope   | version | cause chain                                                                                                                      | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | skipped | engines mismatch | project | 1.0.0   | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | tool@tools | 1.0.0   | true    |
    When the user reloads pi
    Then the session reports no results
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 1.0.0. |
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |

  Scenario: Updating a plugin from a local folder takes a release that does not fit, with a note
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user runs "/claude:plugin update tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons | scope   | from  | to    | cause chain                                                                                                                                                           | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | updated |         | project | 1.0.0 | 2.0.0 | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. It is installed anyway, because its marketplace is a local folder. | false           |       |                  |

  Scenario: Reinstalling a plugin whose marketplace now offers a release that does not fit leaves it in place and says why
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user runs "/claude:plugin reinstall tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | warning                             |
      | needs reload | false                               |
      | summary      | A plugin operation needs attention. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons          | scope   | cause chain                                                                                                                      | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | skipped | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | tool@tools | 1.0.0   | true    |

  Scenario: Reinstalling a plugin writes the recorded release again, whatever its engines ask for
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user runs "/claude:plugin reinstall tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status      | reasons | scope   | version |
      | tools            | project           | tool@tools | tool | reinstalled |         | project | 1.0.0   |

  Scenario: Installing a plugin that needs a newer release of an installed dependency names the engines of that release
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib@^2.0.0   |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                             |
      | severity     | error                               |
      | needs reload | false                               |
      | summary      | Some plugin operations have failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status | reasons                             | scope   | version | cause chain                                                                                                                                                                                                                           | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | failed | dependency failed                   | project |         |                                                                                                                                                                                                                                       |                 |       |                  |
      | tools            | project           | lib@tools | lib@tools | failed | already installed, version conflict | project | 1.0.0   | Dependency "lib@tools" is installed at version 1.0.0, which does not satisfy ^2.0.0, and cannot move: "lib" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | lib@tools | 1.0.0   | true    |

  Scenario: Loading and pending list no move to a version whose engines do not fit
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | kit  | 1.0.0   |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install kit@tools --scope project"
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | kit  | 1.1.0   |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the user has run "/claude:plugin marketplace update tools --scope project"
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind                | cascade           |
      | severity            | info              |
      | needs reload        | false             |
      | needs apply         | true              |
      | tally label         | Reconcile pending |
      | tally failures      | 0                 |
      | tally warnings      | 0                 |
      | tally success count | 1                 |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status      | reasons | scope   | from  | to    |
      | tools            | project           | kit@tools | kit  | will update |         | project | 1.0.0 | 1.1.0 |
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
      | marketplace name | marketplace scope | id        | name | status  | reasons | scope   | from  | to    |
      | tools            | project           | kit@tools | kit  | updated |         | project | 1.0.0 | 1.1.0 |
    When the user reloads pi
    Then the session reports no results

  Scenario: Apply that judged a pinned commit whose engines do not fit lists it no more
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 1.0.0   |      |
    Given the marketplace "gits" is published as a dir source
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
    Given the marketplace "gits" is added to the project scope
    Given the user has run "/claude:plugin install ghp@gits --scope project"
    Given the git repository "ghp" holds these plugins:
      | name | version | path |
      | ghp  | 2.0.0   |      |
    Given the git-source plugin "ghp" of the git repository "ghp" declares the claude code range ">=99.0.0"
    Given the marketplace "gits" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | ghp  | github      | ghp        | true   |
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind                | cascade           |
      | severity            | info              |
      | needs reload        | false             |
      | needs apply         | true              |
      | tally label         | Reconcile pending |
      | tally failures      | 0                 |
      | tally warnings      | 0                 |
      | tally success count | 1                 |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status      | reasons | scope   | from  | to               |
      | gits             | project           | ghp@gits | ghp  | will update |         | project | 1.0.0 | {ghp revision 3} |
    Then the git host receives no request
    When the user runs "/claude:plugin apply --scope project"
    Then the result has these fields:
      | kind           | reconcile-applied-cascade           |
      | severity       | warning                             |
      | needs reload   | false                               |
      | summary        | A plugin operation needs attention. |
      | tally label    | Reconcile                           |
      | tally failures | 0                                   |
      | tally warnings | 1                                   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id       | name | status  | reasons          | scope   | version | cause chain                                                                                                                     | cause truncated | leaks | rollback partial |
      | gits             | project           | ghp@gits | ghp  | skipped | engines mismatch | project | 1.0.0   | "ghp" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the project scope holds these git clones:
      | clone  | origin                          | revision         |
      | plugin | https://github.com/acme/ghp.git | {ghp revision 1} |
    When the user runs "/claude:plugin pending --scope project"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    Then the git host receives no request
    Then the git-source plugin "ghp" installed in the project scope runs revision 1 of its repository

  Scenario: Installing a plugin from a git marketplace takes the newest release whose engines fit
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" tags its current commit "tool--v1.0.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.1.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.1.0", "engines": { "claude-code": "<99.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "tool--v1.1.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version                             | cause chain                                                                                                              | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | installed |         | project | 1.1.0-{tools revision tool--v1.1.0} | 1.1.0 is the newest release that works with Claude Code {claude code release}. Release 2.0.0 needs Claude Code >=99.0.0. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id         | version                             | enabled |
      | tool@tools | 1.1.0-{tools revision tool--v1.1.0} | true    |
    When the user reloads pi
    Then the session reports no results
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 1.1.0. |

  Scenario: Installing a plugin whose five highest releases do not fit is refused
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" tags its current commit "tool--v1.0.0"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.1.0", "engines": { "claude-code": ">=91.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "tool--v1.1.0"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.2.0", "engines": { "claude-code": ">=92.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "tool--v1.2.0"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.3.0", "engines": { "claude-code": ">=93.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "tool--v1.3.0"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.4.0", "engines": { "claude-code": ">=94.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "tool--v1.4.0"
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "1.5.0", "engines": { "claude-code": ">=95.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "tool--v1.5.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status | reasons          | scope   | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the installation record of the project scope holds no plugins

  Scenario: Installing a plugin whose source names a ref is refused without a tag read
    Given the git repository "tool" holds these plugins:
      | name | version | path |
      | tool | 2.0.0   |      |
    Given the git repository "tool" has a revision only the tag "tool--v1.0.0" reaches, holding these plugins:
      | name | version | path |
      | tool | 1.0.0   |      |
    Given the git-source plugin "tool" of the git repository "tool" declares the claude code range ">=99.0.0"
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins from git repositories:
      | name | source kind | repository | pinned |
      | tool | url         | tool       | false  |
    Given the marketplace "tools" names the ref "main" for the plugin "tool"
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status | reasons          | scope   | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the git host receives these requests:
      | method | path                                              | status |
      | GET    | /acme/tool.git/info/refs?service=git-upload-pack | 200    |
      | POST   | /acme/tool.git/git-upload-pack                   | 200    |
      | POST   | /acme/tool.git/git-upload-pack                   | 200    |
    Then the installation record of the project scope holds no plugins

  Scenario: Installing a plugin while the git host fails the tag listing names the engines and no git error
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" tags its current commit "tool--v1.0.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    Given the git host drops the connection for the marketplace "tools"
    When the user runs "/claude:plugin install tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status | reasons          | scope   | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | failed | engines mismatch | project | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the installation record of the project scope holds no plugins

  Scenario: Installing a plugin takes an earlier release of its dependency that fits
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" tags its current commit "lib--v1.0.0"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons | scope   | version                            | cause chain                                                                                                              | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | installed |         | project | 1.0.0                              |                                                                                                                          |                 |       |                  |
      | tools            | project           | lib@tools | lib@tools | installed |         | project | 1.0.0-{tools revision lib--v1.0.0} | 1.0.0 is the newest release that works with Claude Code {claude code release}. Release 2.0.0 needs Claude Code >=99.0.0. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version                            | enabled |
      | app@tools | 1.0.0                              | true    |
      | lib@tools | 1.0.0-{tools revision lib--v1.0.0} | true    |

  Scenario: Installing a plugin whose dependency falls back installs what the earlier release needs
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   | old          |
      | new  | 1.0.0   |              |
      | old  | 1.0.0   |              |
    Given the marketplace "tools" tags its current commit "lib--v1.0.0"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 2.0.0   | new          |
      | new  | 1.0.0   |              |
      | old  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" }, "dependencies": ["new"] }
      """
    Given the marketplace "tools" is added to the project scope
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons | scope   | version                            | cause chain                                                                                                              | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | installed |         | project | 1.0.0                              |                                                                                                                          |                 |       |                  |
      | tools            | project           | lib@tools | lib@tools | installed |         | project | 1.0.0-{tools revision lib--v1.0.0} | 1.0.0 is the newest release that works with Claude Code {claude code release}. Release 2.0.0 needs Claude Code >=99.0.0. | false           |       |                  |
      | tools            | project           | old@tools | old@tools | installed |         | project | 1.0.0                              |                                                                                                                          |                 |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id        | version                            | enabled |
      | app@tools | 1.0.0                              | true    |
      | lib@tools | 1.0.0-{tools revision lib--v1.0.0} | true    |
      | old@tools | 1.0.0                              | true    |

  Scenario: Installing a plugin turns its disabled dependency on again at the release that is installed
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" tags its current commit "lib--v1.0.0"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install lib@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user runs "/claude:plugin install app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons | scope   | version                            |
      | tools            | project           | app@tools | app       | installed |                                       | project | 1.0.0                              |
      | tools            | project           | lib@tools | lib@tools | installed | already installed, dependency enabled | project | 1.0.0-{tools revision lib--v1.0.0} |
    Then the installation record of the project scope holds these plugins:
      | id        | version                            | enabled |
      | app@tools | 1.0.0                              | true    |
      | lib@tools | 1.0.0-{tools revision lib--v1.0.0} | true    |

  Scenario: Installing a disabled dependency by its name turns it on at the release that is installed
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" tags its current commit "lib--v1.0.0"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has run "/claude:plugin disable lib@tools --scope project"
    When the user runs "/claude:plugin install lib@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status    | reasons | scope   | version                            |
      | tools            | project           | lib@tools | lib  | installed | already installed, dependency promoted | project | 1.0.0-{tools revision lib--v1.0.0} |
    Then the installation record of the project scope holds these plugins:
      | id        | version                            | enabled |
      | app@tools | 1.0.0                              | false   |
      | lib@tools | 1.0.0-{tools revision lib--v1.0.0} | true    |
    When the user reloads pi
    Then the session reports no results
    Then the session offers these skills:
      | command          | description           |
      | /skill:lib-skill | A skill of lib 1.0.0. |

  Scenario: Updating a plugin takes an earlier release that fits and is newer
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.1.0   |
    Given the marketplace "tools" tags its current commit "tool--v1.1.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user runs "/claude:plugin update tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons | scope   | from  | to                                  | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | updated |         | project | 1.0.0 | 1.1.0-{tools revision tool--v1.1.0} | 1.1.0 is the newest release that works with Claude Code {claude code release}. Release 2.0.0 needs Claude Code >=99.0.0. | false | | |
    Then the installation record of the project scope holds these plugins:
      | id         | version                             | enabled |
      | tool@tools | 1.1.0-{tools revision tool--v1.1.0} | true    |
    When the user reloads pi
    Then the session reports no results
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 1.1.0. |
    When the user runs "/claude:plugin pending"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
    When the user runs "/claude:plugin update tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                              |
      | severity     | warning                              |
      | needs reload | false                                |
      | summary      | A plugin operation needs attention.  |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons          | scope   | version                             | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | skipped | engines mismatch | project | 1.1.0-{tools revision tool--v1.1.0} | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |

  Scenario: Updating a plugin never moves it down to an earlier release that fits
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.0.0   |
    Given the marketplace "tools" tags its current commit "tool--v1.0.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.5.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user runs "/claude:plugin update tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade                              |
      | severity     | warning                              |
      | needs reload | false                                |
      | summary      | A plugin operation needs attention.  |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons          | scope   | version | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | skipped | engines mismatch | project | 1.5.0   | "tool" 2.0.0 needs Claude Code >=99.0.0. This extension follows Claude Code {claude code release}. Update pi-claude-marketplace. | false           |       |                  |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | tool@tools | 1.5.0   | true    |

  Scenario: Reinstalling a plugin that was installed at an earlier release writes that release again
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 1.1.0   |
    Given the marketplace "tools" tags its current commit "tool--v1.1.0"
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | tool | 2.0.0   |
    Given the published plugin "tool" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install tool@tools --scope project"
    When the user runs "/claude:plugin reinstall tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status      | reasons | scope   | version                             | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | tool@tools | tool | reinstalled |         | project | 1.1.0-{tools revision tool--v1.1.0} | 1.1.0 is the newest release that works with Claude Code {claude code release}. Release 2.0.0 needs Claude Code >=99.0.0. | false | | |
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | tool@tools | 1.1.0-{tools revision tool--v1.1.0} | true |

  Scenario: Updating a plugin moves its dependency to the newest release that fits
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.1.0   |              |
    Given the marketplace "tools" tags its current commit "lib--v1.1.0"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.2.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "1.2.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    Given the marketplace "tools" tags its current commit "lib--v1.2.0"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 2.0.0   | lib@^1.1.0   |
      | lib  | 2.0.0   |              |
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status  | reasons | scope   | from  | to                                 | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | updated |         | project | 1.0.0 | 2.0.0                              | | | | |
      | tools            | project           | lib@tools | lib@tools | updated |         | project | 1.0.0 | 1.1.0-{tools revision lib--v1.1.0} | constrained to the combined range (^1.1.0) -- required by "app@tools", 1.1.0 is the newest release that works with Claude Code {claude code release}. Release 1.2.0 needs Claude Code >=99.0.0. | false | | |
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 2.0.0 | true |
      | lib@tools | 1.1.0-{tools revision lib--v1.1.0} | true |

  Scenario: Updating a plugin installs the newest release of a new dependency that fits
    Given the marketplace "tools" is published as a url source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" tags its current commit "lib--v1.0.0"
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 2.0.0   | lib          |
      | lib  | 2.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "lib", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
      """
    When the user runs "/claude:plugin update app@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name      | status    | reasons | scope   | from  | to    | version                            | cause chain | cause truncated | leaks | rollback partial |
      | tools            | project           | app@tools | app       | updated   |         | project | 1.0.0 | 2.0.0 |                                    | | | | |
      | tools            | project           | lib@tools | lib@tools | installed |         | project |       |       | 1.0.0-{tools revision lib--v1.0.0} | 1.0.0 is the newest release that works with Claude Code {claude code release}. Release 2.0.0 needs Claude Code >=99.0.0. | false | | |
    Then the installation record of the project scope holds these plugins:
      | id | version | enabled |
      | app@tools | 2.0.0 | true |
      | lib@tools | 1.0.0-{tools revision lib--v1.0.0} | true |
