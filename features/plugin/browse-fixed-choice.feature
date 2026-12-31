Feature: Plugin browse fixed choice

  A plugin with a single default choice offers configuration only for command hooks.
  A local marketplace supplies both kinds of plugin to a real terminal.

  Background:
    Given the marketplace "fixtures" is published as a dir source
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "region": { "type": "string", "title": "Region", "description": "Server region.", "options": ["east"], "default": "east" }
        }
      }
      """

  Scenario: The picker omits configuration for a fixed choice with an HTTP hook
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "hooks": [{ "type": "http", "url": "http://localhost/" }] }] } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "fixtures [user]" in the plugin picker
    When the user chooses "[installed] demo" in the plugin picker
    Then the plugin picker shows the screen "Action: demo @ fixtures" with these rows:
      | label             | description                          |
      | Uninstall         | uninstall demo@fixtures --scope user |
      | Disable           | disable demo@fixtures --scope user   |
      | Info              | info demo@fixtures --scope user      |

  Scenario: The picker offers configuration for a fixed choice with a command hook
    Given the published plugin "demo" of the marketplace "fixtures" has the file "hooks/hooks.json" with this text:
      """
      { "hooks": { "PreToolUse": [{ "hooks": [{ "type": "command", "command": "true" }] }] } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "fixtures [user]" in the plugin picker
    When the user chooses "[installed] demo" in the plugin picker
    Then the plugin picker shows the screen "Action: demo @ fixtures" with these rows:
      | label             | description                          |
      | Uninstall         | uninstall demo@fixtures --scope user |
      | Disable           | disable demo@fixtures --scope user   |
      | Configure options | configure demo@fixtures              |
      | Info              | info demo@fixtures --scope user      |
