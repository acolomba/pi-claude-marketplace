Feature: Plugin source metadata

  Reads use the catalog and the installed files, even when the plugin needs a command or a download.
  A local registry, an HTTPS host and a tool record each request and command.

  Background:
    Given pi runs with github's requests routed to the git host
    Given the npm registry serves the plugin package "scan-plugin" at "1.0.0" with failing scripts
    Given a local tool produces a plugin with a skill
    Given the marketplace "fixtures" is published as a dir source

  Scenario: Reading source metadata leaves every provider idle
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "features" },
        "plugins": [
          { "name": "cmd", "version": "1.0.0", "source": { "source": "command", "command": "node $PRODUCER demo" } },
          { "name": "npm", "version": "1.0.0", "source": { "source": "npm", "package": "scan-plugin" } },
          { "name": "zip", "version": "1.0.0", "source": { "source": "archive", "url": "https://github.com/acme/plugins/demo.zip?token=secret" }, "headers": { "Authorization": "secret" } }
        ]
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 3           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | version |
      | fixtures         | project           | cmd@fixtures  | cmd  | remote    |         | 1.0.0   |
      | fixtures         | project           | npm@fixtures  | npm  | remote    |         | 1.0.0   |
      | fixtures         | project           | zip@fixtures  | zip  | remote    |         | 1.0.0   |
    Then the git host receives no request
    Then the npm registry receives no request
    Then the plugin producer has not run
    When the user runs "/claude:plugin search fixtures"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 3             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id            | name | status    | reasons | scope   | version |
      | fixtures    | cmd@fixtures  | cmd  | remote    |         | project | 1.0.0   |
      | fixtures    | npm@fixtures  | npm  | remote    |         | project | 1.0.0   |
      | fixtures    | zip@fixtures  | zip  | remote    |         | project | 1.0.0   |
    Then the git host receives no request
    Then the npm registry receives no request
    Then the plugin producer has not run
    When the user runs "/claude:plugin info cmd@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | false         |
      | plugin id                      | cmd@fixtures  |
      | plugin name                    | cmd           |
      | plugin reasons                 |               |
      | plugin status                  | remote        |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |
    Then the git host receives no request
    Then the npm registry receives no request
    Then the plugin producer has not run
    When the user runs "/claude:plugin info npm@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | false         |
      | plugin id                      | npm@fixtures  |
      | plugin name                    | npm           |
      | plugin reasons                 |               |
      | plugin status                  | remote        |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |
    Then the git host receives no request
    Then the npm registry receives no request
    Then the plugin producer has not run
    When the user runs "/claude:plugin info zip@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | false         |
      | plugin id                      | zip@fixtures  |
      | plugin name                    | zip           |
      | plugin reasons                 |               |
      | plugin status                  | remote        |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |
    Then the git host receives no request
    Then the npm registry receives no request
    Then the plugin producer has not run

  Scenario Outline: Offline commands and reload leave installed sources idle
    Given the marketplace offers "demo" from a <provider> source
    Given the marketplace "fixtures" is added to the project scope
    Given the user installed "demo@fixtures" from the <provider> source and accepted any source command
    When the user reloads pi
    Then the session offers these skills:
      | command          | description |
      | /skill:demo-scan | Scan files  |
    When the user runs "/claude:plugin list --scope project"
    Then the result has these fields:
      | kind                | cascade     |
      | severity            | info        |
      | needs reload        | false       |
      | tally label         | Plugin list |
      | tally failures      | 0           |
      | tally warnings      | 0           |
      | tally success count | 1           |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user runs "/claude:plugin search fixtures"
    Then the result has these fields:
      | kind                | plugin-search |
      | severity            | info          |
      | needs reload        | false         |
      | tally label         | Plugin search |
      | tally failures      | 0             |
      | tally warnings      | 0             |
      | tally success count | 1             |
      | tally success verb  | matched       |
    Then the result lists these plugins:
      | marketplace | id            | name | status    | reasons | scope   | version |
      | fixtures    | demo@fixtures | demo | installed |         | project | 1.0.0   |
    When the user runs "/claude:plugin info demo@fixtures"
    Then the result has these fields:
      | kind                           | plugin-info   |
      | marketplace details autoupdate | false         |
      | marketplace name               | fixtures      |
      | marketplace scope              | project       |
      | needs reload                   | false         |
      | plugin components resolved     | true          |
      | plugin components skills       | demo-scan     |
      | plugin id                      | demo@fixtures |
      | plugin name                    | demo          |
      | plugin reasons                 |               |
      | plugin scope                   | project       |
      | plugin status                  | installed     |
      | plugin version                 | 1.0.0         |
      | severity                       | info          |
    When the user runs "/claude:plugin uninstall demo@fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope   | version |
      | fixtures         | project           | demo@fixtures | demo | uninstalled |         | project | 1.0.0   |
    When the user runs "/claude:plugin marketplace remove fixtures --scope project"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these marketplaces:
      | name     | scope   | status  |
      | fixtures | project | removed |
    Then no plugin source ran or received a request after the install

    Examples:
      | provider |
      | npm      |
      | command  |
      | archive  |
