Feature: Plugin browse

  The browser shows display names and plugin metadata while keeping install identities
  distinct. A local marketplace supplies the plugins.

  Scenario: The browser shows the display name and plugin metadata
    Given the marketplace "acme" is published as a dir source
    Given the marketplace "acme" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 2.0.0   |
    Given the published plugin "alpha" of the marketplace "acme" has the file ".claude-plugin/plugin.json" with this text:
      """
      {"name":"alpha","version":"1.0.0","displayName":"Alpha Tools","description":"Formats code on every save.","author":{"name":"Ann Author","email":"ann@example.com","url":"https://ann.example"},"homepage":"https://example.com/alpha","repository":"https://github.com/acme/alpha"}
      """
    Given the marketplace "acme" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ○ Alpha Tools (available)  @acme  [user]
      Formats code on every save.
      ○ beta (available)  @acme  [user]
      1\u20132 of 2
      """
    When the user presses "Enter End Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Info
      ○ alpha@acme [user]
      Version: 1.0.0
      Status: available
      Formats code on every save.
      Author: Ann Author
      Homepage: https://example.com/alpha
      Repository: https://github.com/acme/alpha
      Skills · supported
      """
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice

  Scenario: Plugins with one display name keep separate installation identities
    Given the marketplace "acme" is published as a dir source
    Given the marketplace "acme" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 2.0.0   |
    Given the marketplace "acme" publishes this manifest:
      """
      {
        "name":"acme","owner":{"name":"features"},
        "plugins":[
          {"name":"alpha","source":"./plugins/alpha","displayName":"Tools","version":"1.0.0"},
          {"name":"beta","source":"./plugins/beta","displayName":"Tools","version":"2.0.0"}
        ]
      }
      """
    Given the marketplace "acme" is added to the user scope
    Given the user has run "/claude:plugin install alpha@acme --scope user"
    Given the user has run "/claude:plugin install beta@acme --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● Tools (installed)  @acme  [user]
      ● Tools (installed)  @acme  [user]
      1\u20132 of 2
      """
    When the user presses "Enter End Up Up Enter End Enter Right Enter" in the plugin browser
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | beta@acme | 2.0.0   | true    |

  Scenario: Manage opens the installed plugins without showing available plugins
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin manage" in pi's terminal
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
