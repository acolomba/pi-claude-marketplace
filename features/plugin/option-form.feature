Feature: Plugin option form

  The terminal asks for missing options after an install or enable. The user can change
  values later from the plugin picker or with configure. Escape discards every edit.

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
          "token": { "type": "string", "title": "Token", "description": "Access token.", "required": true, "sensitive": true },
          "region": { "type": "string", "title": "Region", "description": "Server region." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope

  Scenario: Install masks the required token and saves it apart from the region
    When the user runs "/claude:plugin install demo@fixtures --scope user" in pi's terminal
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      ❯ (sensitive) Token*
      Region
      Save
      Access token.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "dummy-123" in the plugin options form
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      ❯ (sensitive) Token *********
      Region
      Save
      Access token.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "" in pi's terminal and presses "Enter"
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      (sensitive) Token *********
      ❯ Region
      Save
      Server region.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "west" in pi's terminal and presses "Enter"
    Then the plugin options form closes
    Then pi's terminal has never printed "dummy-123"
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "region": "west" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-123"
            }
          }
        }
      }

      """

  Scenario: Canceling the optional region keeps the plugin enabled and its token intact
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-123"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    When the user runs "/claude:plugin enable demo@fixtures --scope user" in pi's terminal
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      ❯ Region
      Save
      Server region.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "unsaved-region-56" in pi's terminal and presses "Escape"
    Then the plugin options form closes
    Then of all files below the home, the agent folder, and the project, these hold "unsaved-region-56":
      | file |
    Then the installation record of the user scope holds these plugins:
      | id            | version | enabled |
      | demo@fixtures | 1.0.0   | true    |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-123"
            }
          }
        }
      }

      """

  Scenario: The picker opens the saved options and Escape discards both edits
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-123 --config region=east"
    Given the config and installation record bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user chooses "fixtures [user]" in the plugin picker
    When the user chooses "[installed] demo" in the plugin picker
    When the user chooses "Configure options" in the plugin picker
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      ❯ (sensitive) Token (unchanged)
      Region east
      Save
      Access token.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "dummy-456" in pi's terminal and presses "Enter"
    When the user types "ern" in pi's terminal and presses "Escape"
    Then the plugin options form closes
    Then pi's terminal has never printed "dummy-123"
    Then pi's terminal has never printed "dummy-456"
    Then the config and installation record bytes of the user scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-123"
            }
          }
        }
      }

      """

  Scenario: Configure saves paths, a number, a switch and a choice
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "How many.", "required": true, "min": 1 },
          "file": { "type": "file", "title": "File", "description": "Input file." },
          "dir": { "type": "directory", "title": "Folder", "description": "Output folder." },
          "loud": { "type": "boolean", "title": "Loud", "description": "Print details." },
          "size": { "type": "string", "title": "Size", "description": "Image size.", "options": ["small", "large"], "default": "small" }
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      ❯ Count*
      File
      Folder
      Loud false
      Size small
      Save
      How many.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "3" in pi's terminal and presses "Enter"
    When the user types "input.txt" in pi's terminal and presses "Enter"
    When the user types "output" in pi's terminal and presses "Enter"
    When the user types "" in pi's terminal and presses "Right"
    When the user types "" in pi's terminal and presses "Enter"
    When the user types "" in pi's terminal and presses "Right"
    When the user types "" in pi's terminal and presses "Enter"
    Then the plugin options form closes
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "count": 3, "file": "input.txt", "dir": "output", "loud": true, "size": "large" } } }
      """

  Scenario: Clearing an optional text in configure keeps the saved token
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-123 --config region=east"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      ❯ (sensitive) Token (unchanged)
      Region east
      Save
      Access token.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "" in pi's terminal and presses "Enter"
    When the user replaces the line with "" by pasting in pi's terminal
    When the user types "" in pi's terminal and presses "Enter"
    Then the plugin options form closes
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "region": "" } } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-123"
            }
          }
        }
      }

      """

  Scenario: Narrowing the terminal wraps the full option description
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "region": {
            "type": "string",
            "title": "Region",
            "description": "Choose a region close to your users to reduce the time for each request."
          }
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 24 rows
    Then the plugin options form shows:
      """
      Configure demo
      Plugin options
      ❯ Region
      Save
      Choose a region close to your users to reduce the time for
      each request.
      ↑/↓ to move · enter to continue · esc to cancel
      """
    When the user types "" in pi's terminal and presses "Escape"
    Then the plugin options form closes

  Scenario: Enter reveals the next option below a wrapped field
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "location": {
            "type": "string",
            "title": "The full mailing address of the office that should receive a printed copy of the yearly report and the complete set of documents for each department in the company",
            "description": "Mailing address."
          },
          "token": { "type": "string", "title": "Token", "description": "Access token.", "sensitive": true }
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user resizes pi's terminal to 40 columns and 12 rows
    When the user types "" in pi's terminal and presses "Enter"
    Then the plugin options form shows the selection "(sensitive) Token"
    When the user types "dummy-789" in pi's terminal and presses "Escape"
    Then the plugin options form closes
    Then pi's terminal has never printed "dummy-789"
