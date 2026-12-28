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
