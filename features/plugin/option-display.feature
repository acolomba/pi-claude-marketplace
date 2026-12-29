Feature: Plugin option display

  Configure shows which installation and value the user selects.
  The scenarios run Pi in a terminal with plugins from local marketplaces.

  Background:
    Given pi runs with the scripted model and saves its session
    Given the marketplace "fixtures" is published as a dir source

  Scenario: Long names leave the scope visible in the list and the form
    Given the marketplace "fixtures" offers these plugins:
      | name                                                      | version |
      | analytics-export-for-the-nightly-financial-report-service | 1.0.0   |
    Given the published plugin "analytics-export-for-the-nightly-financial-report-service" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "analytics-export-for-the-nightly-financial-report-service",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." }
        }
      }
      """
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name                                                      | version |
      | analytics-export-for-the-nightly-financial-report-service | 1.0.0   |
    Given the marketplace "other" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "Other" },
        "plugins": [{
          "name": "analytics-export-for-the-nightly-financial-report-service",
          "source": "./plugins/analytics-export-for-the-nightly-financial-report-service",
          "version": "1.0.0"
        }]
      }
      """
    Given the published plugin "analytics-export-for-the-nightly-financial-report-service" of the marketplace "other" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "analytics-export-for-the-nightly-financial-report-service",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install analytics-export-for-the-nightly-financial-report-service@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has run "/claude:plugin install analytics-export-for-the-nightly-financial-report-service@fixtures --scope project"
    When the user runs "/claude:plugin configure" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin options show these rows:
      """
      Configure plugin options
      fixtures
      ❯ analytics-export-for-the-nightly-financial-re… [project]
      mode · Mode · optional, unset
      analytics-export-for-the-nightly-financial-repor… [user]
      mode · Mode · optional, unset
      ↑↓ Move · Enter Configure · Esc Close
      """
    When the user presses "Down Enter" in the plugin options
    Then the plugin options show these rows:
      """
      Configure analytics-export-for-the-nightl…@fixtures [user]
      ❯ Mode (mode) · optional, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape Escape" in the plugin options
    Then the plugin options close

  Scenario: The selected value shows what distinguishes two long choices
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": {
            "type": "string", "title": "Mode", "description": "The mode.", "required": true,
            "options": ["analytics-export-for-the-nightly-financial-report-service-east", "analytics-export-for-the-nightly-financial-report-service-west"]
          }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Mode (mode) · required, unset
      ◀ 1 of 2 ▶
      analytics-export-for-the-nightly-financial-report-servic
      e-east
      Save
      The mode.
      ↑↓ Move · ←→ Choose · Enter Save · Esc Cancel
      """
    When the user presses "Right" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Mode (mode) · required, unset
      ◀ 2 of 2 ▶
      analytics-export-for-the-nightly-financial-report-servic
      e-west
      Save
      The mode.
      ↑↓ Move · ←→ Choose · Enter Save · Esc Cancel
      """
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      {
        "demo@{home}/marketplaces/fixtures": {
          "marketplace": "fixtures",
          "options": { "mode": "analytics-export-for-the-nightly-financial-report-service-west" }
        }
      }
      """

  Scenario: One arrow toggles a saved boolean alias
    Given the marketplace "fixtures" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "loud": { "type": "boolean", "title": "Loud", "description": "A switch." }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "loud": "off" } } } }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user presses "Right" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Loud (loud) · optional, set  ◀ true ▶
      Save
      A switch.
      ↑↓ Move · ←→ Choose · Enter Save · Esc Cancel
      """
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "loud": true } } }
      """
