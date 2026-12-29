Feature: Plugin engine range

  A Claude Code version requirement does not restrict which releases Pi can install.
  A local git host serves both the latest plugin and an earlier tagged release.

  Scenario: Installing a plugin ignores the Claude Code version and reads no tags
    Given the marketplace "tools" is published as a url source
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
      | marketplace name | marketplace scope | id         | name | status    | reasons | scope   | version |
      | tools            | project           | tool@tools | tool | installed |         | project | 2.0.0   |
    Then the git host receives no request
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | tool@tools | 2.0.0   | true    |
    When the user reloads pi
    Then the session reports no results
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 2.0.0. |

  Scenario: A dependency installs at the offered version regardless of its Claude Code requirement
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
      | marketplace name | marketplace scope | id        | name      | status    | reasons | scope   | version |
      | tools            | project           | app@tools | app       | installed |         | project | 1.0.0   |
      | tools            | project           | lib@tools | lib@tools | installed |         | project | 2.0.0   |
    Then the git host receives no request
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 2.0.0   | true    |

  Scenario: Updating a plugin takes the latest version regardless of its Claude Code requirement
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
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools",
        "owner": { "name": "Publisher" },
        "plugins": [
          { "name": "tool", "source": "./plugins/tool", "version": "2.0.0", "engines": { "claude-code": ">=99.0.0" } }
        ]
      }
      """
    When the user runs "/claude:plugin update tool@tools --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id         | name | status  | reasons | scope   | from  | to    |
      | tools            | project           | tool@tools | tool | updated |         | project | 1.0.0 | 2.0.0 |
    Then the installation record of the project scope holds these plugins:
      | id         | version | enabled |
      | tool@tools | 2.0.0   | true    |
    When the user reloads pi
    Then the session reports no results
    Then the session offers these skills:
      | command           | description            |
      | /skill:tool-skill | A skill of tool 2.0.0. |
    When the user runs "/claude:plugin pending"
    Then the result has these fields:
      | kind         | reconcile-pending-empty |
      | severity     | info                    |
      | needs reload | false                   |
