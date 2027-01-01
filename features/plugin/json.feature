Feature: Plugin json

  A script can ask for a single JSON result from a plugin command.
  The scenarios use Pi in RPC mode and a local marketplace.

  Background:
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name  | version |
      | alpha | 1.0.0   |
      | beta  | 1.0.0   |
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install alpha@tools --scope project"

  Scenario: The JSON list gives the size of the installed plugin data
    Given the plugin "alpha@tools" has written the file "notes.txt" with the text "kept" to its data directory in the project scope
    When the user requests a json result with "/claude:plugin list --json --data-size alpha@tools"
    Then the command returns this json:
      """
      [{"id":"alpha@tools","version":"1.0.0","scope":"project","enabled":true,"dataDirSize":{"bytes":4,"human":"4 bytes"}}]
      """

  Scenario: The JSON list includes both installed and available plugins on request
    When the user requests a json result with "/claude:plugin ls --available --json"
    Then the command returns this json:
      """
      {"installed":[{"id":"alpha@tools","version":"1.0.0","scope":"project","enabled":true}],"available":[{"pluginId":"beta@tools","name":"beta","marketplaceName":"tools"}]}
      """

  Scenario: An install returns one JSON result for the installed plugin
    When the user requests a json result with "/claude:plugin install beta@tools --scope project --json"
    Then the command returns this json:
      """
      {"command":"install","outcome":"ok","message":"● tools [project]\n  ● beta v1.0.0 (installed)\n\n/claude:plugin reload to pick up changes","plugin":"beta@tools","pluginId":"beta@tools","scope":"project"}
      """

  Scenario: An uninstall reports that it kept the plugin data
    When the user requests a json result with "/claude:plugin uninstall alpha@tools --keep-data --json --scope project"
    Then the command returns this json:
      """
      {"command":"uninstall","outcome":"ok","message":"● tools [project]\n  ○ alpha v1.0.0 (uninstalled) {data kept}\n\n/claude:plugin reload to pick up changes","plugin":"alpha@tools","pluginId":"alpha@tools","scope":"project","keptData":true}
      """

  Scenario: A plugin update returns one JSON result when the plugin is current
    When the user requests a json result with "/claude:plugin update alpha@tools --json --scope project"
    Then the command returns this json:
      """
      {"command":"update","outcome":"ok","message":"● tools [project]\n  ⊘ alpha (skipped) {up-to-date}","plugin":"alpha@tools","pluginId":"alpha@tools","scope":"project","updateOutcome":"up_to_date"}
      """

  Scenario: A disable reports that the plugin is already disabled
    Given the user has run "/claude:plugin disable alpha@tools --scope project"
    When the user requests a json result with "/claude:plugin disable alpha@tools --json --scope project"
    Then the command returns this json:
      """
      {"command":"disable","outcome":"failed","message":"● tools [project]\n  ⊘ alpha (skipped) {already disabled}","plugin":"alpha@tools","pluginId":"alpha@tools","scope":"project","failureCode":"already_in_goal_state","alreadyInGoalState":true}
      """

  Scenario: An enable reports that the plugin is already enabled
    When the user requests a json result with "/claude:plugin enable alpha@tools --json --scope project"
    Then the command returns this json:
      """
      {"command":"enable","outcome":"failed","message":"● tools [project]\n  ⊘ alpha (skipped) {already enabled}","plugin":"alpha@tools","pluginId":"alpha@tools","scope":"project","failureCode":"already_in_goal_state","alreadyInGoalState":true}
      """

  Scenario: The JSON marketplace list identifies the local directory
    When the user requests a json result with "/claude:plugin marketplace list --json"
    Then the command returns this json:
      """
      [{"name":"tools","source":"directory","path":"{home}/marketplaces/tools","installLocation":"{home}/marketplaces/tools"}]
      """

  Scenario: A marketplace update returns one JSON result
    When the user requests a json result with "/claude:plugin marketplace update tools --scope project --json"
    Then the command returns this json:
      """
      {"command":"marketplace-update","outcome":"ok","message":"● tools [project] (skipped) {up-to-date}","marketplace":"tools"}
      """

  Scenario: A marketplace add returns its name in JSON
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    When the user requests a json result with "/claude:plugin marketplace add {home}/marketplaces/more --scope project --json"
    Then the command returns this json:
      """
      {"command":"marketplace-add","outcome":"ok","message":"● more [project] (added)","marketplace":"more"}
      """

  Scenario: A marketplace removal returns its name in JSON
    Given the user has run "/claude:plugin uninstall alpha@tools --scope project"
    When the user requests a json result with "/claude:plugin marketplace remove tools --scope project --json"
    Then the command returns this json:
      """
      {"command":"marketplace-remove","outcome":"ok","message":"● tools [project] (removed)","marketplace":"tools"}
      """

  Scenario: A configuration request returns one JSON inventory
    When the user requests a json result with "/claude:plugin configure --json"
    Then the command returns this json:
      """
      {"command":"configure","outcome":"ok","message":"No installed plugins have options.","options":{"kind":"plugin-options","plugins":[],"unread":[]}}
      """

  Scenario: A JSON flag cannot turn the next word into a missing configuration pair
    When the user requests a json result with "/claude:plugin install beta@tools --scope project --config --json key=secret"
    Then the command returns this json:
      """
      {"command":"install","outcome":"failed","message":"--config needs a KEY=VALUE pair after it.\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]"}
      """

  Scenario: Installing by name identifies the requested plugin when its dependency sorts last
    Given the marketplace "more" is published as a dir source
    Given the marketplace "more" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | zlib         |
      | zlib | 1.0.0   |              |
    Given the marketplace "more" is added to the project scope
    When the user requests a json result with "/claude:plugin install app --scope project --json"
    Then the command returns this json:
      """
      {"command":"install","outcome":"ok","message":"● more [project]\n  ● app v1.0.0 (installed)\n  ● zlib@more v1.0.0 (installed)\n\n/claude:plugin reload to pick up changes","plugin":"app","pluginId":"app@more","scope":"project"}
      """

  Scenario: A broken marketplace fails the JSON list
    Given the manifest of the marketplace "tools" is no longer valid json
    When the user requests a json result with "/claude:plugin list --json"
    Then the command returns this json:
      """
      {"command":"list","outcome":"failed","message":"Could not read marketplace \"tools\"."}
      """

  Scenario: A JSON list refusal hides a misplaced configuration value
    When the user requests a json result with "/claude:plugin list --config token=private --json"
    Then the command returns this json:
      """
      {"command":"list","outcome":"failed","message":"Unknown flag: \"--config\".\n\nUsage: /claude:plugin list [<marketplace>] [--installed] [--available] [--unavailable] [--partial] [--remote] [--enabled] [--disabled] [--json [--data-size [plugin@marketplace]]] [--scope user|project]"}
      """

  Scenario: A JSON flag cannot turn the next word into a missing marketplace address
    When the user requests a json result with "/claude:plugin install demo --marketplace --json {home}/marketplaces/tools"
    Then the command returns this json:
      """
      {"command":"install","outcome":"failed","message":"--marketplace needs one source.\n\nUsage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]"}
      """
    Then the user scope holds no marketplace record
