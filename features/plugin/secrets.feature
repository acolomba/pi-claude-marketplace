Feature: Plugin secrets

  The user's secrets stand in claude-plugins.secrets.json, which only the user can read. Commands
  other than a save and an uninstall leave them as they are. The scenarios write the file by hand
  and use a local marketplace in place of a published one.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name  | version |
      | demo  | 1.0.0   |
      | alpha | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "slow" } } }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" }, "other@fixtures": { "token": "dummy-value-8" } } }
      """

  Scenario Outline: A plugin keeps its saved options and its secrets after the user has run <command> twice (D-PO4-07)
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.1.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.1.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the user has run "/claude:plugin <command> --scope user", which did not fail
    Given the user has run "/claude:plugin <command> --scope user", which did not fail
    When the user reloads pi
    Then the installation record of the user scope holds these plugins:
      | id            | version   | enabled   |
      | demo@fixtures | <version> | <enabled> |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" }, "other@fixtures": { "token": "dummy-value-8" } } }
      """

    Examples:
      | command                 | version | enabled |
      | update demo@fixtures    | 1.1.0   | true    |
      | reinstall demo@fixtures | 1.1.0   | true    |
      | disable demo@fixtures   | 1.0.0   | false   |
      | apply                   | 1.1.0   | true    |
      | reset                   | 1.1.0   | true    |

  Scenario: Enabling a disabled plugin keeps its saved options and its secrets (D-PO4-07)
    Given the user has run "/claude:plugin disable demo@fixtures --scope user", which did not fail
    When the user runs "/claude:plugin enable demo@fixtures --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status    | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | installed |         | user  | 1.0.0   |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" }, "other@fixtures": { "token": "dummy-value-8" } } }
      """

  Scenario: Importing Claude Code settings that name an installed plugin keeps its saved options and its secrets (D-PO4-07)
    Given the claude code settings file of the user scope holds this text:
      """
      {
        "enabledPlugins": { "demo@fixtures": true, "alpha@fixtures": true },
        "extraKnownMarketplaces": {
          "fixtures": {
            "source": { "source": "directory", "path": "{home}/marketplaces/fixtures" }
          }
        }
      }
      """
    When the user runs "/claude:plugin import --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | marketplace status | marketplace reasons | id             | name  | version | status    | reasons           | scope |
      | fixtures         | user              | skipped            | already added       | alpha@fixtures | alpha | 1.0.0   | installed |                   | user  |
      | fixtures         | user              | skipped            | already added       | demo@fixtures  | demo  |         | skipped   | already installed | user  |
    Then the installation record of the user scope holds these plugins:
      | id             | version | enabled |
      | alpha@fixtures | 1.0.0   | true    |
      | demo@fixtures  | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" }, "other@fixtures": { "token": "dummy-value-8" } } }
      """

  Scenario: Apply keeps the saved options and the secrets of a plugin that it uninstalls (D-PO4-07)
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "plugins" member:
      """
      {}
      """
    When the user runs "/claude:plugin apply --scope user"
    Then the result has these fields:
      | kind                | reconcile-applied-cascade |
      | severity            | info                      |
      | needs reload        | true                      |
      | tally label         | Reconcile                 |
      | tally failures      | 0                         |
      | tally warnings      | 0                         |
      | tally success count | 1                         |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled |         | user  | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" }, "other@fixtures": { "token": "dummy-value-8" } } }
      """

  Scenario: A load with autoapply on keeps the saved options and the secrets of a plugin that it uninstalls (D-PO4-07)
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "autoapply" member:
      """
      true
      """
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "plugins" member:
      """
      {}
      """
    When the user reloads pi
    Then the session reports these results:
      | kind                      | severity | needs reload | tally label | tally failures | tally warnings | tally success count |
      | reconcile-applied-cascade | info     | true         | Reconcile   | 0              | 0              | 1                   |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status      | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | uninstalled |         | user  | 1.0.0   |
    Then the user scope has no installed plugins
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@fixtures": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@fixtures": { "token": "dummy-value-7" }, "other@fixtures": { "token": "dummy-value-8" } } }
      """

  Scenario: An uninstall that another plugin stops keeps the saved options and the secrets (D-PO4-07)
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user", which did not fail
    Given the user has edited the "claude-plugins.json" file of the user scope by hand to hold this "pluginConfigs" member:
      """
      { "lib@tools": { "options": { "mode": "slow" } } }
      """
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "lib@tools": { "token": "dummy-value-7" } } }
      """
    When the user runs "/claude:plugin uninstall lib@tools --scope user"
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id        | name | status | reasons           | scope | version | cause chain                                | cause truncated | leaks | rollback partial |
      | tools            | user              | lib@tools | lib  | failed | dependents remain | user  | 1.0.0   | Uninstall app@tools first, then lib@tools. | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "lib@tools": { "options": { "mode": "slow" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "lib@tools": { "token": "dummy-value-7" } } }
      """
