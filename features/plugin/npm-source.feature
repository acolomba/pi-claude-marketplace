Feature: Plugin npm source

  A loopback registry serves a plugin with failing lifecycle scripts and a missing dependency.
  Installing it fetches the plugin alone and leaves its scripts idle.

  Scenario: Installing a registry plugin leaves its scripts idle
    Given the npm registry serves the plugin package "scan-plugin" at "1.0.0" with failing scripts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "demo", "source": { "source": "npm", "package": "scan-plugin", "version": "^1" }, "version": "1.0.0" }
        ]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then the npm registry serves only the plugin package "scan-plugin" at "1.0.0"
    Then no npm lifecycle script ran
    Then the project scope stages these skills and prompts:
      | kind  | name      |
      | skill | demo-scan |

  Scenario: Updating and uninstalling an npm plugin runs no package scripts
    Given the npm registry serves the plugin package "scan-plugin" at "1.0.0" with failing scripts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers "demo" from "scan-plugin" by "latest tag"
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the npm registry serves the plugin package "scan-plugin" at "2.0.0" with failing scripts
    When the user runs "/claude:plugin update demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status  | reasons | scope   | from  | to    |
      | fixtures         | project           | demo@fixtures | demo | updated |         | project | 1.0.0 | 2.0.0 |
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the npm registry serves only the plugin package "scan-plugin" at "2.0.0"
    Then no npm lifecycle script ran
    When the user reloads pi
    Then the session offers these skills:
      | command          | description |
      | /skill:demo-scan | Scan files  |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 2.0.0   |
    Then the npm registry receives no request
    Then no npm lifecycle script ran
    When the user reloads pi
    Then the session offers no skills

  Scenario Outline: A registry selector and an HTTPS tarball install the requested package
    Given the npm registry serves the plugin package "scan-plugin" at "1.0.0" with failing scripts
    Given the npm registry serves the plugin package "scan-plugin" at "2.0.0" with failing scripts
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers "demo" from "scan-plugin" by "<selector>"
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin install demo@fixtures --scope project"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    Then no npm lifecycle script ran
    When the user reloads pi
    Then the session offers these skills:
      | command          | description |
      | /skill:demo-scan | Scan files  |

    Examples:
      | selector          |
      | inline version    |
      | explicit registry |
      | https tarball     |
