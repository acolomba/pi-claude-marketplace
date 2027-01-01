Feature: Plugin configure

  The command saves option values of a plugin in the user's claude-plugins.json, and the value of a
  sensitive option in the user's claude-plugins.secrets.json. It checks each value first, and one
  refused value saves nothing. A hook that records each run shows the values that a plugin reads.

  Background:
    Given pi runs with the scripted model and saves its session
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
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 5, "default": 2 },
          "region": { "type": "string", "title": "Region", "description": "The region.", "default": "us" },
          "loud": { "type": "boolean", "title": "Loud", "description": "A switch." },
          "size": { "type": "string", "title": "Size", "description": "The size.", "options": ["small", "large"], "default": "small" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """

  Scenario: Direct Configure edits one value and keeps the others
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin configure demo@fixtures mode=slow count=4"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Mode (mode) · optional, set  slow
      Count (count) · optional, set  4
      Region (region) · optional, unset
      Loud (loud) · optional, unset  ◀ false ▶
      Size (size) · optional, unset  ◀ small ▶
      Token (token) · optional, sensitive, unset
      Save
      The mode.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user types "er" in the plugin options
    When the user presses "Enter Enter Enter Enter Enter Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "mode": "slower",
              "count": 4
            }
          }
        }
      }

      """
    When the user types "/claude:plugin configure demo@fixtures" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Mode (mode) · optional, set  slower
      Count (count) · optional, set  4
      Region (region) · optional, unset
      Loud (loud) · optional, unset  ◀ false ▶
      Size (size) · optional, unset  ◀ small ▶
      Token (token) · optional, sensitive, unset
      Save
      The mode.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close

  Scenario: Configure saves paths without changing a saved list
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "file": { "type": "file", "title": "File", "description": "Input file." },
          "tags": { "type": "string", "title": "Tags", "description": "Tags.", "multiple": true },
          "folder": { "type": "directory", "title": "Folder", "description": "Output folder." }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "tags": ["a,b", "c"] } } } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ File (file) · optional, unset
      Tags (tags) · optional, set  a,b,c
      Folder (folder) · optional, unset
      Save
      Input file.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user types "~/report.txt" in the plugin options
    When the user presses "Enter Enter" in the plugin options
    When the user types "~/output" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      {
        "demo@{home}/marketplaces/fixtures": {
          "marketplace": "fixtures",
          "options": { "tags": ["a,b", "c"], "file": "~/report.txt", "folder": "~/output" }
        }
      }
      """

  Scenario: Save names the first invalid option until corrected
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user types "steady" in the plugin options
    When the user presses "Enter" in the plugin options
    When the user types "9" in the plugin options
    When the user presses "Enter Enter Enter Enter Down" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      Mode (mode) · optional, unset  steady
      Count (count) · optional, unset  9
      Region (region) · optional, unset
      Loud (loud) · optional, unset  ◀ false ▶
      Size (size) · optional, unset  ◀ small ▶
      Token (token) · optional, sensitive, unset
      ❯ Save
      count: It takes a number between 1 and 5.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Enter Up Up Up Up Up Ctrl+U" in the plugin options
    When the user types "3" in the plugin options
    When the user presses "Enter Enter Enter Enter Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "mode": "steady", "count": 3 } } }
      """

  Scenario: Only explicit selector changes are saved
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user presses "Down Down Down Left Right Enter" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      Mode (mode) · optional, unset
      Count (count) · optional, unset
      Region (region) · optional, unset
      Loud (loud) · optional, unset  ◀ false ▶
      ❯ Size (size) · optional, unset  ◀ small ▶
      Token (token) · optional, sensitive, unset
      Save
      The size.
      ↑↓ Move · ←→ Choose · Enter Next · Esc Cancel
      """
    When the user presses "Enter Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "loud": false } } }
      """

  Scenario: Replacing a secret exposes no characters
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --config token=old-J7qx96"
    When the user starts recording the plugin options
    When the user types "/claude:plugin configure demo@fixtures" in pi's terminal and presses "Enter"
    When the user presses "Down Down Down Down Down" in the plugin options
    When the user types "k9X" in the plugin options
    When the user pastes "vT7q" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      Mode (mode) · optional, unset
      Count (count) · optional, unset
      Region (region) · optional, unset
      Loud (loud) · optional, unset  ◀ false ▶
      Size (size) · optional, unset  ◀ small ▶
      ❯ Token (token) · optional, sensitive, set  *******
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Ctrl+U Up Up Up Ctrl+Y Down Down Down Ctrl+Y Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    When the user types "/claude:plugin configure demo@fixtures" in pi's terminal and presses "Enter"
    When the user presses "Down Down Down Down Down" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      Mode (mode) · optional, unset
      Count (count) · optional, unset
      Region (region) · optional, unset
      Loud (loud) · optional, unset  ◀ false ▶
      Size (size) · optional, unset  ◀ small ▶
      ❯ Token (token) · optional, sensitive, set  (unchanged)
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close
    Then no terminal frame or output contains "old-J7qx96 J7qx96 k9XvT7q k9X vT7q"
    Then of all files below the home, the agent folder, and the project, these hold "k9XvT7q":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "k9XvT7q"
            }
          }
        }
      }

      """

  Scenario: Configure keeps a shared token secret after the marketplace changes its name
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "old-J7qx96", "mode": "slow" } } } }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the marketplace "fixtures" publishes this manifest:
      """
      {
        "name": "renamed",
        "owner": { "name": "features" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": { "token": { "type": "string", "title": "Token", "description": "The token." } }
      }
      """
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/fixtures --scope project"
    Given the user has run "/claude:plugin install demo@renamed --scope project"
    When the user starts recording the plugin options
    When the user types "/claude:plugin configure demo@renamed" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure demo@renamed [project]
      ❯ Token (token) · optional, sensitive, set  (unchanged)
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "new-Q62ry" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● renamed [project]
        ● demo v1.0.0 (configured)

      /reload to pick up changes
      """
    Then no terminal frame or output contains "old-J7qx96 new-Q62ry"
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" }, "marketplace": "renamed" } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "renamed",
            "options": {
              "token": "new-Q62ry"
            }
          }
        }
      }

      """

  Scenario: The focused field remains visible at sixty columns
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user resizes pi's terminal to 60 columns and 20 rows
    When the user presses "Down Down Down Down Down" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project] · 2\u20136 of 6
      Count (count) · optional, unset
      Region (region) · optional, unset
      Loud (loud) · optional, unset
      ◀ false ▶
      Size (size) · optional, unset
      ◀ small ▶
      ❯ Token (token) · optional, sensitive, unset
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close

  Scenario: Configure refuses a replacement source before opening the form
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right Enter End Up" in the plugin browser
    When the marketplace "fixtures" has the stored url source "https://example.test/other.git" in the project scope
    When the user presses "Enter" in the plugin browser
    Then the browser reports "The installation or its options changed. Open Configure again." and "❯ Configure options" without reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the config bytes of the user scope are unchanged

  Scenario: Changing the selected source refuses the save
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [project]
      ❯ Mode (mode) · optional, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "slow" in the plugin options
    When the marketplace "fixtures" has the stored url source "https://example.test/other.git" in the project scope
    When the user presses "Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      Error: A plugin operation has failed.

      ● fixtures [project]
        ⊘ demo (failed) {source mismatch}
          cause: The installation or its options changed. Open Configure again.
      """
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: Configure keeps its noninteractive contracts
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "key": { "type": "string", "title": "Key", "description": "A key.", "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project --config key=dummy-test"
    When the user runs "/claude:plugin configure" in pi's print mode
    Then pi's print mode exits with code 0 and prints nothing
    When the user runs "/claude:plugin configure" in pi's json mode
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info           |
      | needs reload | false          |
    Then the result lists these plugins:
      | plugin        | lists                                                                                                                |
      | demo@fixtures | [{"scopes":["project"],"options":[{"key":"key","title":"Key","required":false,"sensitive":true,"state":"set"}]}] |
    Then no result of the command contains "dummy-test"
    When the user runs "/claude:plugin configure"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info           |
      | needs reload | false          |
    Then the result lists these plugins:
      | plugin        | lists                                                                                                                |
      | demo@fixtures | [{"scopes":["project"],"options":[{"key":"key","title":"Key","required":false,"sensitive":true,"state":"set"}]}] |
    Then no result of the command contains "dummy-test"

  Scenario: Config saves a plugin option without showing its secret
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin config demo@fixtures token=dummy-value-7" in pi's json mode
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then no result of the command contains "dummy-value"
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy-value-7"
            }
          }
        }
      }

      """

  Scenario: Configure saves option values that a hook reads after a reload and after a restart (D-PO1-07)
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
      | start-hook  | SessionStart     | resume  | exec | []        |
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user runs "/claude:plugin configure demo@fixtures mode=slow count=3"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    When the user reloads pi
    When the user prompts "say done"
    Then the hooks record these runs:
      | event            | session | prompt   | cwd           | transcript path | arguments   | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_COUNT | CLAUDE_PLUGIN_OPTION_REGION | CLAUDE_PLUGIN_OPTION_SIZE | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | UserPromptSubmit | first   | say done | {project dir} | {session file}  | option-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | slow                      | 3                          | eu                          | small                     | first                  | first             | 1          | 1                         | {pi pid}   |
    Then the model receives these calls:
      | call | role | text     |
      | 1    | user | say done |
    When the user starts pi again and continues the last session with the hooks recording
    Then the hooks record these runs:
      | event        | session | source | model  | cwd           | transcript path | arguments  | CLAUDE_PROJECT_DIR | CLAUDE_PLUGIN_ROOT                        | CLAUDE_PLUGIN_DATA                                   | CLAUDE_PLUGIN_OPTION_MODE | CLAUDE_PLUGIN_OPTION_COUNT | CLAUDE_PLUGIN_OPTION_REGION | CLAUDE_PLUGIN_OPTION_SIZE | CLAUDE_ENV_FILE                                                     | CLAUDE_CODE_SESSION_ID | CLAUDE_SESSION_ID | CLAUDECODE | CLAUDE_CODE_CHILD_SESSION | CLAUDE_PID |
      | SessionStart | first   | resume | faux-1 | {project dir} | {session file}  | start-hook | {project dir}      | {home}/marketplaces/fixtures/plugins/demo | {agent dir}/pi-claude-marketplace/data/fixtures/demo | slow                      | 3                          | eu                          | small                     | {agent dir}/pi-claude-marketplace/data/_shared/claude-env-first.env | first                  | first             | 1          | 1                         | {pi pid}   |

  Scenario: Configure keeps everything else in the user's config file (D-PO1-01)
    Given a config in scope user and layer base, with this text:
      """
      {
        "future": { "kept": true },
        "pluginConfigs": {
          "other@{home}/marketplaces/fixtures": { "options": { "mode": "other" } },
          "demo@{home}/marketplaces/fixtures": {
            "future": [1],
            "options": { "dropped": "kept", "mode": "fast" }
          }
        },
        "autoapply": false
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures count=3 mode=slow"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "future": {
          "kept": true
        },
        "pluginConfigs": {
          "other@{home}/marketplaces/fixtures": {
            "options": {
              "mode": "other"
            }
          },
          "demo@{home}/marketplaces/fixtures": {
            "future": [
              1
            ],
            "options": {
              "dropped": "kept",
              "mode": "slow",
              "count": 3
            },
            "marketplace": "fixtures"
          }
        },
        "autoapply": false,
        "schemaVersion": 1
      }

      """

  Scenario: Configure saves each kind of value as its JSON type (D-PO1-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "text": { "type": "string", "title": "Text", "description": "A text." },
          "decimal": { "type": "number", "title": "Decimal", "description": "A number." },
          "hex": { "type": "number", "title": "Hex", "description": "A number." },
          "exponent": { "type": "number", "title": "Exponent", "description": "A number." },
          "loud": { "type": "boolean", "title": "Loud", "description": "A switch." },
          "light": { "type": "boolean", "title": "Light", "description": "A switch." },
          "dark": { "type": "boolean", "title": "Dark", "description": "A switch." },
          "folder": { "type": "directory", "title": "Folder", "description": "A folder." },
          "tags": { "type": "string", "title": "Tags", "description": "Some tags.", "multiple": true },
          "url": { "type": "string", "title": "Address", "description": "An address." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures text=' x ' decimal=3.0 hex=0x10 exponent=1e3 loud=YES light=on dark=Off folder=~/data tags=a,b url=https://a.example/?q=1"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "text": "x",
              "decimal": 3,
              "hex": 16,
              "exponent": 1000,
              "loud": true,
              "light": true,
              "dark": false,
              "folder": "~/data",
              "tags": "a,b",
              "url": "https://a.example/?q=1"
            }
          }
        }
      }

      """

  Scenario: Configure saves a value that holds a quote (D-PO1-07)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs '/claude:plugin configure demo@fixtures mode="it\'s slow" region=eu'
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "mode": "it's slow",
              "region": "eu"
            }
          }
        }
      }

      """

  Scenario: Configure of a plugin of the project saves in the user's file and leaves the project's files alone (D-PO1-01)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "mode": "slow"
            }
          }
        }
      }

      """
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Configure shows one row for each scope that has the plugin (D-PO1-07)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu", "mode": "slow" }, "marketplace": "fixtures" } }
      """
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Configure refuses a value that one of two installed versions does not accept (D-PO1-07)
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "count": { "type": "number", "title": "Count", "description": "The count.", "min": 1, "max": 3, "default": 2 }
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow count=5"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope   | cause chain                               | cause truncated | leaks | rollback partial |
      | fixtures         | project           | demo@fixtures | demo | failed | invalid options | project | count: It takes a number between 1 and 3. | false           |       |                  |
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Configure keeps the text as typed when two installed versions give the option different types (D-PO1-07)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "release": { "type": "number", "title": "Release", "description": "The release." },
          "loud": { "type": "boolean", "title": "Loud", "description": "The volume." },
          "count": { "type": "number", "title": "Count", "description": "The count." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "release": { "type": "string", "title": "Release", "description": "The release." },
          "loud": { "type": "string", "title": "Loud", "description": "The volume." },
          "count": { "type": "string", "title": "Count", "description": "The count." }
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures release=3.10 loud=yes count=5"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "marketplace": "fixtures", "options": { "release": "3.10", "loud": "yes", "count": 5 } } }
      """

  Scenario: Configure saves nothing for a plugin that the two scopes have from two sources (D-PO-06)
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "other" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "Someone else" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | source mismatch | user  | The user scope and the project scope have demo@fixtures from two different sources, so each has its own values. To save a value for one of them, run /claude:plugin install demo@fixtures --scope user --config KEY=VALUE, or the same command with --scope project. | false           |       |                  |
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Configure of a disabled plugin saves the value and asks for no reload (D-PO1-07)
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has run "/claude:plugin disable demo@fixtures --scope project"
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | false   |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope   |
      | fixtures         | project           | demo@fixtures | demo | configured |         | 1.0.0   | project |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      {
        "schemaVersion": 1,
        "pluginConfigs": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "mode": "slow"
            }
          }
        }
      }

      """

  Scenario: Configure of a plugin that is not installed fails and changes nothing (D-PO1-07)
    Given the marketplace "fixtures" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons       | scope | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | not installed | user  |       |                  |
    Then the config and installation record bytes of the user scope are unchanged

  Scenario Outline: Configure of a plugin of the <scope> scope fails as lock held and changes no file while another process holds the user scope's state lock (D-PO1-07)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "fast" } } }
      }
      """
    Given the marketplace "fixtures" is added to the <scope> scope
    Given the user has run "/claude:plugin install demo@fixtures --scope <scope>"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-6" } } } }
      """
    Given the config bytes of the user scope are remembered
    Given the config bytes of the project scope are remembered
    Given another process holds the state lock of the user scope
    When the user runs "/claude:plugin configure demo@fixtures mode=slow token=dummy-value-7"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons   | scope | cause chain                                                                                                    | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | lock held | user  | Another pi-claude-marketplace operation is in progress for user scope (.state-lock). Retry after it completes. | false           |       |                  |
    Then the config bytes of the user scope are unchanged
    Then the config bytes of the project scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-6" } } } }
      """

    Examples:
      | scope   |
      | user    |
      | project |

  Scenario: Configure writes nothing while another config is invalid (D-PO1-07)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given a config in scope project and layer local, with this text:
      """
      { "autoapply": "yes" }
      """
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind           | cascade                      |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reconcile pending            |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name          | marketplace scope | marketplace status | marketplace reasons | id                                                  | name                      | status | reasons          | scope   | cause chain                                           | cause truncated | leaks | rollback partial |
      | claude-plugins.local.json | project           | failed             | invalid manifest    | claude-plugins.local.json@claude-plugins.local.json | claude-plugins.local.json | failed | invalid manifest | project | schema validation failed: /autoapply: must be boolean | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario: Configure writes no base config while its absence protects installed plugins (D-NBC-06)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has deleted the config files of the user scope
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind           | cascade                      |
      | severity       | error                        |
      | needs reload   | false                        |
      | summary        | Some operations have failed. |
      | tally label    | Reconcile pending            |
      | tally failures | 2                            |
      | tally warnings | 0                            |
    Then the result lists these plugins:
      | marketplace name    | marketplace scope | marketplace status | marketplace reasons | id                                      | name                | status | reasons   | scope | cause chain                                                                                                                                                                                                                                                                 | cause truncated | leaks | rollback partial |
      | claude-plugins.json | user              | failed             | not found           | claude-plugins.json@claude-plugins.json | claude-plugins.json | failed | not found | user  | The base config (claude-plugins.json) is missing, so applying the configs would remove plugins or marketplaces that state.json records. Nothing was changed. Restore claude-plugins.json, or run /claude:plugin reset --scope user --keep-data to write it from state.json. | false           |       |                  |
    Then the "claude-plugins.json" file of the user scope does not exist

  Scenario: Configure changes nothing while the options of the plugin's record cannot be read (D-PG10-25)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the installation record of the plugin "demo@fixtures" in the user scope holds plugin options that do not parse
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain                                                                                                                                                                                                                            | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | The plugin options in the install record of demo@fixtures do not parse (userConfig is not an object). Run /claude:plugin disable demo@fixtures --scope user and then /claude:plugin enable demo@fixtures --scope user to restore them. | false           |       |                  |
    Then the config and installation record bytes of the user scope are unchanged

  Scenario Outline: Configure changes no file while the saved values cannot be read: <member> (D-PO1-07)
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": <saved> }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow count=9"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons    | scope | cause chain               | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | unreadable | user  | <member> is not an object | false           |       |                  |
    Then the config and installation record bytes of the user scope are unchanged

    Examples:
      | saved                                                      | member                                                               |
      | ["kept"]                                                   | "pluginConfigs" in claude-plugins.json                               |
      | { "demo@{home}/marketplaces/fixtures": "kept" }            | the entry of demo@fixtures in "pluginConfigs" in claude-plugins.json |
      | { "demo@{home}/marketplaces/fixtures": {"options": null} } | "options" of demo@fixtures in claude-plugins.json                    |

  Scenario: Configure saves an option although another saved value does not fit (D-PO1-07)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "count": 99 } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "count": 99, "mode": "slow" }, "marketplace": "fixtures" } }
      """

  Scenario: Configure counts the undeclared keys and names every refused value, and saves nothing (D-PO1-07)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures nokey=1 mode=slow count=9 other=2 loud=maybe"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                                                                                                                                                                            | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | This plugin has no options with 2 of the names that you typed. Known options: mode, count, region, loud, size, token., count: It takes a number between 1 and 5., loud must be true or false (or 1/0, yes/no, on/off). | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario: Configure refuses a value that is too long for an environment variable (D-PO1-02, D-PO1-05)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the config bytes of the user scope are remembered
    When the user configures the option "mode" of the plugin "demo@fixtures" with "漢", 50000 times in a row
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain                                                 | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | mode is too long for an environment variable (over 128 KB). | false           |       |                  |
    Then the config bytes of the user scope are unchanged

  Scenario Outline: Configure refuses a value outside the rule of its option: <pairs> (D-PO1-02)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures <pairs>"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | cause chain | cause truncated | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  | <sentence>  | false           |       |                  |
    Then the config bytes of the user scope are unchanged

    Examples:
      | pairs              | sentence                                                                                                                                |
      | count=6            | count: It takes a number between 1 and 5.                                                                                               |
      | count=many count=3 | count: It takes a number between 1 and 5.                                                                                               |
      | loud=maybe         | loud must be true or false (or 1/0, yes/no, on/off).                                                                                    |
      | size=medium        | size must be one of: small, large                                                                                                       |
      | mode=              | mode must not be empty. To remove a saved value, delete its key from the entry of the plugin in "pluginConfigs" in claude-plugins.json. |

  Scenario: Configure saves a secret and another value in one command, each in its own file (D-PO4-03)
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures mode=slow token=dummy"
    Then the result has these fields:
      | kind         | cascade |
      | severity     | info    |
      | needs reload | true    |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | version | scope |
      | fixtures         | user              | demo@fixtures | demo | configured |         | 1.0.0   | user  |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "demo@{home}/marketplaces/fixtures": { "options": { "region": "eu", "mode": "slow" }, "marketplace": "fixtures" } }
      """
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "demo@{home}/marketplaces/fixtures": {
            "marketplace": "fixtures",
            "options": {
              "token": "dummy"
            }
          }
        }
      }

      """

  Scenario: Configure with only a plugin lists its options (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true },
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "default": 7340921 },
          "token": { "type": "string", "title": "API token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "url": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures" in pi's json mode
    Then the result has these fields:
      | kind         | plugin-options                                                                                                                                                                                                                                                                                   |
      | severity     | info                                                                                                                                                                                                                                                                                             |
      | needs reload | false                                                                                                                                                                                                                                                                                            |
      | plugin       | demo@fixtures                                                                                                                                                                                                                                                                                    |
      | lists        | [{"scopes":["user"],"options":[{"key":"url","title":"Server URL","required":true,"sensitive":false,"state":"set"},{"key":"depth","title":"Depth","required":false,"sensitive":false,"state":"not-set"},{"key":"token","title":"API token","required":true,"sensitive":true,"state":"not-set"}]}] |
    Then no result of the command contains "dummy-value-7"
    Then no result of the command contains "7340921"
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: Choose the disabled plugin under the intended marketplace
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --config url=dummy-value-7"
    Given the user has run "/claude:plugin disable demo@fixtures" and received a successful result
    Given the marketplace "apps" is published as a dir source
    Given the marketplace "apps" offers these plugins:
      | name  | version |
      | notes | 1.0.0   |
      | demo  | 1.0.0   |
      | plain | 1.0.0   |
    Given the published plugin "notes" of the marketplace "apps" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "notes",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "API token", "description": "Access.", "sensitive": true }
        }
      }
      """
    Given the published plugin "demo" of the marketplace "apps" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "apps" is added to the project scope
    Given the user has run "/claude:plugin install notes@apps --scope project --config token=dummy-value-8"
    Given the user has run "/claude:plugin install plain@apps --scope project" and received a successful result
    Given the user has run "/claude:plugin install demo@apps --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure plugin options
      apps
      ❯ demo [project]
      mode · Mode · optional, unset
      notes [project]
      token · API token · optional, sensitive, set
      fixtures
      demo [user]
      url · Server URL · required, set
      ↑↓ Move · Enter Configure · Esc Close
      """
    When the user presses "Down Down Enter" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ Server URL (url) · required, set  dummy-value-7
      Save
      The server.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options show these rows:
      """
      Configure plugin options
      apps
      demo [project]
      mode · Mode · optional, unset
      notes [project]
      token · API token · optional, sensitive, set
      fixtures
      ❯ demo [user]
      url · Server URL · required, set
      ↑↓ Move · Enter Configure · Esc Close
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options close
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: Configure lists a plugin from both scopes once without disclosing its secret
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "API token", "description": "Access.", "required": true, "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user --config token=dummy-value-7"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    When the user runs "/claude:plugin configure"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info           |
      | needs reload | false          |
    Then the result lists these plugins:
      | plugin        | lists                                                                                                                          |
      | demo@fixtures | [{"scopes":["project","user"],"options":[{"key":"token","title":"API token","required":true,"sensitive":true,"state":"set"}]}] |
    Then no result of the command contains "dummy-value-7"

  Scenario: Configure reports an empty list when no installed plugin has options
    Given the marketplace "fixtures" is added to the user scope
    When the user runs "/claude:plugin configure" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      No installed plugins have options.
      """

  Scenario: The form shows the state of each option and explains a saved invalid number
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true },
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "min": 1, "max": 5, "default": 3 },
          "token": { "type": "string", "title": "API token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "url": "dummy-value-7", "depth": 99 } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    When the user presses "Down" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      Server URL (url) · required, set  dummy-value-7
      ❯ Depth (depth) · optional, set {invalid}
      API token (token) · required, sensitive, unset
      Save
      depth: It takes a number between 1 and 5.
      ↑↓ Move · Enter Next · Esc Cancel
      """

  Scenario: A title that turns the direction of its text cannot turn the row of its option (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server \u202eURL", "description": "The server." }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ Server URL (url) · optional, unset
      Save
      The server.
      ↑↓ Move · Enter Save · Esc Cancel
      """

  Scenario: The option list shows a saved empty text as not set (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "region": { "type": "string", "title": "Region", "description": "The region.", "default": "us" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "region": "" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-options                                                                                                           |
      | severity     | info                                                                                                                     |
      | needs reload | false                                                                                                                    |
      | plugin       | demo@fixtures                                                                                                            |
      | lists        | [{"scopes":["user"],"options":[{"key":"region","title":"Region","required":false,"sensitive":false,"state":"not-set"}]}] |

  Scenario: The option list of a plugin that is not installed gives the row of a refused save (D-PO3-05)
    Given the marketplace "fixtures" is added to the user scope
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons       | scope | leaks | rollback partial |
      | fixtures         | user              | demo@fixtures | demo | failed | not installed | user  |       |                  |
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: The option list says that the saved values cannot be read (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true },
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "default": 3 }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "url": "dummy-value-7"
      """
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo
          ● url (required, claude-plugins.json cannot be read)
            Server URL
          ● depth (optional, claude-plugins.json cannot be read)
            Depth

      Correct the user's claude-plugins.json, and then run /reload.
      """
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: The option list of a plugin without options says so (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      { "name": "demo", "version": "1.0.0" }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      demo@fixtures has no options to set.
      """
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: The option list has one list for both scopes when the two records declare the same options (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-options                                                                                                                     |
      | severity     | info                                                                                                                               |
      | needs reload | false                                                                                                                              |
      | plugin       | demo@fixtures                                                                                                                      |
      | lists        | [{"scopes":["project","user"],"options":[{"key":"url","title":"Server URL","required":true,"sensitive":false,"state":"not-set"}]}] |
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: The option list has one list for each scope when the two records declare different options (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "depth": { "type": "number", "title": "Depth", "description": "The depth.", "default": 3 }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "url": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the marketplace "fixtures" is added to the project scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true }
        }
      }
      """
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure plugin options
      fixtures
      ❯ demo [project]
      url · Server URL · required, set
      demo [user]
      depth · Depth · optional, unset
      ↑↓ Move · Enter Configure · Esc Close
      """
    When the user presses "Down Enter" in the plugin options
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ Depth (depth) · optional, unset
      Save
      The depth.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape Escape" in the plugin options
    Then the plugin options close
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  Scenario: The option list has one list for each source (D-PO-06)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given the marketplace "other" is published as a dir source
    Given the marketplace "other" offers these plugins:
      | name | version |
      | demo | 1.0.0   |
    Given the marketplace "other" publishes this manifest:
      """
      {
        "name": "fixtures",
        "owner": { "name": "Someone else" },
        "plugins": [{ "name": "demo", "source": "./plugins/demo", "version": "1.0.0" }]
      }
      """
    Given the published plugin "demo" of the marketplace "other" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin marketplace add {home}/marketplaces/other --scope project"
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the config and installation record bytes of the user scope are remembered
    Given the config and installation record bytes of the project scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-options |
      | severity     | info |
      | needs reload | false |
      | plugin       | demo@fixtures |
      | lists        | [{"scopes":["project"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"not-set"}]},{"scopes":["user"],"options":[{"key":"mode","title":"Mode","required":false,"sensitive":false,"state":"set"}]}] |
    Then the config and installation record bytes of the user scope are unchanged
    Then the config and installation record bytes of the project scope are unchanged

  # The list takes no lock and asks no record whether it is enabled.
  Scenario: The option list works for a disabled plugin and while another process holds the state lock (D-PO3-05)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server.", "required": true }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "url": "dummy-value-7" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has run "/claude:plugin disable demo@fixtures --scope user"
    Given another process holds the state lock of the user scope
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-options                                                                                                       |
      | severity     | info                                                                                                                 |
      | needs reload | false                                                                                                                |
      | plugin       | demo@fixtures                                                                                                        |
      | lists        | [{"scopes":["user"],"options":[{"key":"url","title":"Server URL","required":true,"sensitive":false,"state":"set"}]}] |
    Then the config and installation record bytes of the user scope are unchanged

  Scenario: The option list shows an option with a secret as set and never shows the secret (D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "url": { "type": "string", "title": "Server URL", "description": "The server." },
          "token": { "type": "string", "title": "API token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } } }

      """
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures"
    Then the result has these fields:
      | kind         | plugin-options                                                                                                                                                                                               |
      | severity     | info                                                                                                                                                                                                         |
      | needs reload | false                                                                                                                                                                                                        |
      | plugin       | demo@fixtures                                                                                                                                                                                                |
      | lists        | [{"scopes":["user"],"options":[{"key":"url","title":"Server URL","required":false,"sensitive":false,"state":"not-set"},{"key":"token","title":"API token","required":true,"sensitive":true,"state":"set"}]}] |
    Then no result of the command contains "dummy-value-7"
    Then the config and installation record bytes of the user scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": "dummy-value-7" } } } }

      """

  Scenario: The option list says that the secrets cannot be read (D-PO4-02)
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true },
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" }
        }
      }
      """
    Given a config in scope user and layer base, with this text:
      """
      {
        "pluginConfigs": { "demo@{home}/marketplaces/fixtures": { "options": { "mode": "slow" } } }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": dummy-value-7 } } } }
      """
    Given the config and installation record bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      ● fixtures [user]
        ● demo
          ● token (required, sensitive, claude-plugins.secrets.json cannot be read)
            Token
          ● mode (optional, set)
            Mode

      Correct the user's claude-plugins.secrets.json, and then run /reload.
      """
    Then the config and installation record bytes of the user scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "demo@{home}/marketplaces/fixtures": { "options": { "token": dummy-value-7 } } } }
      """

  Scenario: A configure line with a secret and a refused value shows no typed value in pi's json mode (D-PO4-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7 count=dummy-value-8" in pi's json mode
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | leaks | rollback partial | cause chain                               | cause truncated |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  |       |                  | count: It takes a number between 1 and 5. | false           |
    Then no result of the command contains "dummy-value"
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value":
      | file |

  Scenario Outline: A configure line shows no name that the user typed when one of them is no option name: <case> (D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures <arguments>" in pi's json mode
    Then the result has these fields:
      | kind         | cascade                        |
      | severity     | error                          |
      | needs reload | false                          |
      | summary      | A plugin operation has failed. |
    Then the result lists these plugins:
      | marketplace name | marketplace scope | id            | name | status | reasons         | scope | leaks | rollback partial | cause chain | cause truncated |
      | fixtures         | user              | demo@fixtures | demo | failed | invalid options | user  |       |                  | <sentence>  | false           |
    Then no result of the command contains "dummy-value"
    Then of all files below the home, the agent folder, and the project, these hold "dummy-value":
      | file |

    Examples:
      | case                                     | arguments                         | sentence                                                                                                                    |
      | a secret with padding and no option name | dummy-value-7==                   | This plugin has no option with a name that you typed. Known options: mode, count, region, loud, size, token.                |
      | the second word of a secret with a blank | token=correct dummy-value-7=horse | This plugin has no option with a name that you typed. Known options: mode, count, region, loud, size, token.                |
      | a secret beside a name in another case   | Mode=slow dummy-value-7==         | This plugin has no options with 2 of the names that you typed. Known options: mode, count, region, loud, size, token.       |

  Scenario Outline: A configure line with a secret shows no typed value in pi's terminal: <case> (D-PO4-03, D-PO1-09)
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures token=dummy-value-7 <pair>" in pi's terminal
    Then pi's terminal shows this result of the command:
      """
      <result>
      """

    Examples:
      | case                                   | pair                | result                                                                                                                                                                                                                    |
      | a save of both kinds                   | mode=dummy-value-8  | ● fixtures [user]\n  ● demo v1.0.0 (configured)\n\n/reload to pick up changes                                                                                                                                             |
      | a value that does not fit              | count=dummy-value-8 | Error: A plugin operation has failed.\n\n● fixtures [user]\n  ⊘ demo (failed) {invalid options}\n    cause: count: It takes a number between 1 and 5.                                                                     |
      | a key that the plugin does not declare | nokey=dummy-value-8 | Error: A plugin operation has failed.\n\n● fixtures [user]\n  ⊘ demo (failed) {invalid options}\n    cause: This plugin has no option with a name that you typed. Known options: mode, count, region, loud, size,\ntoken. |

  Scenario: Configure opens a form for a plugin with only sensitive options
    Given the published plugin "demo" of the marketplace "fixtures" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "demo",
        "version": "1.0.0",
        "userConfig": {
          "token": { "type": "string", "title": "Token", "description": "The token.", "required": true, "sensitive": true }
        }
      }
      """
    Given the marketplace "fixtures" is added to the user scope
    Given the user has run "/claude:plugin install demo@fixtures --scope user"
    When the user runs "/claude:plugin configure demo@fixtures" in pi's terminal
    Then the plugin options show these rows:
      """
      Configure demo@fixtures [user]
      ❯ Token (token) · required, sensitive, unset
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
