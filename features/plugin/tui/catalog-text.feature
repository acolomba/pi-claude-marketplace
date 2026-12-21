Feature: Plugin TUI catalog text

  Catalog text must fit the screen and preserve the identity of each action.
  Local plugin manifests supply long names, wide characters and control sequences.

  Scenario: Catalog text cannot forge an action
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "CAT\u001b[38;5;123mALOG\u001b]0;c5-title\u0007\r\n❯ Install\t✓ Installed\u009b\u202e\u2028\u2029END" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal, 120 columns wide
    Then the catalog controls are absent from the terminal output
    Then the plugin browser shows these rows:
      """
      ❯ ○ app (available)  @tools  [project]
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ app
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Install · app
      ○ app@tools
      Status: available · Version: 1.0.0
      Skills · supported
      CAT [38;5;123mALOG ]0;c5-title   ❯ Install ✓ Installed    END
      ⚠ Plugins can run code on your computer.
      Install only plugins that you trust.
      Scope: Project (this repository)
      Configuration: (x) Base  ( ) Local
      ❯ Install
      """
    Then the catalog controls are absent from the terminal output
    When the user presses "Escape Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

  Scenario: Clipped names install the intended plugin
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | formatter-with-an-identical-prefix-and-final-a | 1.0.0 |
      | formatter-with-an-identical-prefix-and-final-b | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "formatter-with-an-identical-prefix-and-final-a", "source": "./plugins/formatter-with-an-identical-prefix-and-final-a", "version": "1.0.0", "description": "東京 é 👩‍💻" },
          { "name": "formatter-with-an-identical-prefix-and-final-b", "source": "./plugins/formatter-with-an-identical-prefix-and-final-b", "version": "1.0.0", "description": "東京 é 👩‍💻" }
        ]
      }
      """
    Given the marketplace "tools" is added to the user scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the project scope
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Down" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ○ formatter-with-an-identical-pref…  @tools  [user]
      東京 é 👩‍💻
      ❯ ○ formatter-with-an-identical-pref…  @tools  [user]
      東京 é 👩‍💻
      1\u20132 of 2
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ formatter-with-an-identical-prefix-and-final-b
      Status:       ○ available
      Marketplace:  tools
      Version:      1.0.0
      東京 é 👩‍💻
      Components: Skills
      ❯ Install
      Info
      """
    When the user presses "Enter Enter" in the plugin browser
    When the user presses "Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id | version | enabled |
      | formatter-with-an-identical-prefix-and-final-b@tools | 1.0.0 | true |
    Then the "claude-plugins.json" file of the user scope declares these plugins:
      | id |
      | formatter-with-an-identical-prefix-and-final-b@tools |
    Then the "claude-plugins.local.json" file of the user scope does not exist
    Then the config and installation record bytes of the project scope are unchanged
    Then the staged skills directory of the user scope holds these files:
      | file | text |
      | formatter-with-an-identical-prefix-and-final-b-skill/ | |
      | formatter-with-an-identical-prefix-and-final-b-skill/SKILL.md | ---\nname: formatter-with-an-identical-prefix-and-final-b-skill\ndescription: A skill of formatter-with-an-identical-prefix-and-final-b 1.0.0.\npi-claude-marketplace: {"names":["formatter-with-an-identical-prefix-and-final-b:formatter-with-an-identical-prefix-and-final-b-skill","formatter-with-an-identical-prefix-and-final-b-skill"],"pluginRoot":"{home}/marketplaces/tools/plugins/formatter-with-an-identical-prefix-and-final-b","pluginData":"{agent dir}/pi-claude-marketplace/data/tools/formatter-with-an-identical-prefix-and-final-b"}\n---\n\nVersion 1.0.0.\n |
    Then the git host receives no request

  Scenario Outline: Catalog text fits the terminal cell boundary
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app | 1.0.0 |
    Given the marketplace "tools" publishes this manifest:
      """
      {
        "name": "tools", "owner": { "name": "features" },
        "plugins": [
          { "name": "app", "source": "./plugins/app", "version": "1.0.0", "description": "<description>" }
        ]
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the marketplace "empty" is published as a dir source
    Given the marketplace "empty" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user opens the plugin picker with "/claude:plugin" in pi's terminal
    When the user resizes pi's terminal to 79 columns and 24 rows
    Then the browser shows its compact header and the "<content>" description
    When the user resizes pi's terminal to 80 columns and 24 rows
    Then the browser shows its wide header and the "<content>" description
    When the user presses "Enter Escape" in the plugin browser
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged
    Then the git host receives no request

    Examples:
      | description | content |
      | | empty |
      | \u0001\u0085\t\u2066\u2029 | empty |
      | 東京 é 👩‍💻 | 東京 é 👩‍💻 |
