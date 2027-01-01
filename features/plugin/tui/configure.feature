Feature: Plugin TUI configure

  An installed plugin can ask for options, and the user can edit them from its details.
  Local marketplaces provide the plugins for these sessions in Pi's terminal.

  Scenario: A detail install asks for a missing required value
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true },
          "host": { "type": "string", "title": "Host", "description": "The host.", "default": "local" }
        }
      }
      """
    Given the marketplace "tools" is added to the user scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [user]
      """
    When the user presses "Enter Enter" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [user]
      ❯ Mode (mode) · required, unset
      Token (token) · optional, sensitive, unset
      Host (host) · optional, unset
      Save
      The mode.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user types "fast?" in the plugin options
    When the user presses "Enter Enter Enter" in the plugin options
    Then the plugin options return to the browser
    Then the browser reports "✓ Configured app." and "❯ Info" with reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the user scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "app@{home}/marketplaces/tools": { "marketplace": "tools", "options": { "mode": "fast?" } } }
      """

  Scenario: Optional-only detail install goes straight to Configure options
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
      """
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "❯ Info" with reload
    When the user presses "Up" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · optional, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "steady" in the plugin options
    When the user presses "Enter" in the plugin options
    Then the plugin options return to the browser
    Then the browser reports "✓ Configured app." and "❯ Configure options" with reload
    When the user presses "Home Enter" in the plugin browser
    Then the browser reports "✓ Disabled app." and "❯ Enable plugin" with reload
    When the user presses "Enter" in the plugin browser
    Then the browser reports "✓ Enabled app." and "❯ Disable plugin" with reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "app@{home}/marketplaces/tools": { "marketplace": "tools", "options": { "mode": "steady" } } }
      """

  Scenario: A detail install accepts a default for a required value
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true, "default": "fast" }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
      """
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "❯ Info" with reload
    When the user presses "Up" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · required, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options return to the browser
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: A detail install accepts a saved requirement while a sibling is unset
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given a config in scope user and layer base, with this text:
      """
      { "pluginConfigs": { "app@{home}/marketplaces/tools": { "marketplace": "tools", "options": { "mode": "fast" } } } }
      """
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
      """
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "❯ Info" with reload
    When the user presses "Up" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · required, set  fast
      Token (token) · optional, sensitive, unset
      Save
      The mode.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options return to the browser
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "app@{home}/marketplaces/tools": { "marketplace": "tools", "options": { "mode": "fast" } } }
      """

  Scenario: A detail install skips a requirement declared only by a dependency
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins with dependencies:
      | name | version | dependencies |
      | app  | 1.0.0   | lib          |
      | lib  | 1.0.0   |              |
    Given the published plugin "lib" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "lib",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
        [ ] ○ lib (available)  @tools  [project]
      """
    When the user presses "Enter Enter Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "❯ Info" with reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |

  Scenario: Marked installation never opens Configure
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
      """
    When the user presses "Space i Enter" in the plugin browser
    Then the browser reports "✓ Installed app." and "No plugins to install." with reload
    When the user presses "Right Enter End Up" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · required, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options return to the browser
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Marked installation of several plugins also skips Configure
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
      | lib  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
        [ ] ○ lib (available)  @tools  [project]
      """
    When the user presses "Space Down Space i Enter" in the plugin browser
    Then the browser reports "✓ Installed 2 plugins." and "No plugins to install." with reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
      | lib@tools | 1.0.0   | true    |

  Scenario: Disabled details open Configure options for the selected scope
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the marketplace "tools" is added to the user scope
    Given the user has run "/claude:plugin install app@tools --scope user"
    Given the user has run "/claude:plugin disable app@tools --scope user"
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin configure app@tools token=old-J7qx96"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ● app (installed)  @tools  [project]
      ◍ app (disabled)  @tools  [user]
      1\u20132 of 2
      """
    When the user presses "Down Enter End Up" in the plugin browser
    When the user starts recording the plugin options
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [user]
      ❯ Mode (mode) · optional, unset
      Token (token) · optional, sensitive, set  (unchanged)
      Save
      The mode.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user types "steady" in the plugin options
    When the user presses "Enter" in the plugin options
    When the user types "K79pxY" in the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [user]
      Mode (mode) · optional, unset  steady
      ❯ Token (token) · optional, sensitive, set  ******
      Save
      The token.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Ctrl+U Ctrl+Y Enter" in the plugin options
    Then the plugin options return to the browser
    Then the browser reports "✓ Configured app." and "❯ Configure options" with reload
    When the user presses "Escape Left Left Left" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ✓ Configured app.  [user]
      1\u20131 of 1   Changes applied. Reload now ^R
      """
    When the user presses "Enter" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ‹ Message
      Configured app.
      Scope: [user]
      ❯ Open plugin
      Dismiss message
      Changes applied. Reload now ^R
      """
    When the user presses "Escape Right Right Right" in the plugin browser
    When the user types "a" in the plugin browser
    When the user presses "Ctrl+Y" in the search field
    Then the search field shows "a|"
    When the user presses "Escape Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then no terminal frame or output contains "old-J7qx96 J7qx96 K79pxY K79 pxY"
    Then of all files below the home, the agent folder, and the project, these hold "K79pxY":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "app@{home}/marketplaces/tools": { "marketplace": "tools", "options": { "mode": "steady" } } }
      """

  Scenario: Explicit Enable asks even for an unset optional default
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "default": "fast" },
          "token": { "type": "string", "title": "Token", "description": "The token.", "sensitive": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    Given the user has written the secrets file of the user scope by hand with the mode 600 and this text:
      """
      { "pluginSecrets": { "app@{home}/marketplaces/tools": { "options": { "token": "dummy-value-7" } } } }
      """
    Given the config bytes of the user scope are remembered
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      1\u20131 of 1
      """
    When the user presses "Enter" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · optional, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "cancelled?" in the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · optional, unset  cancelled?
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options return to the browser
    Then the browser reports "✓ Enabled app." and "❯ Disable plugin" with reload
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |
    Then the config bytes of the user scope are unchanged
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      { "pluginSecrets": { "app@{home}/marketplaces/tools": { "options": { "token": "dummy-value-7" } } } }
      """

  Scenario: Space enables without a form
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project"
    Given the user has run "/claude:plugin disable app@tools --scope project"
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    When the user presses "Right" in the plugin browser
    Then the plugin browser shows these rows:
      """
      ❯ ◍ app (disabled)  @tools  [project]
      {requires config}
      1\u20131 of 1
      """
    When the user presses "Space" in the plugin browser
    Then the browser reports "✓ Enabled app." and "❯ ● app (installed)" with reload
    When the user presses "Enter End Up" in the plugin browser
    When the user presses enter to open the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · required, unset
      Save
      The mode.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Escape" in the plugin options
    Then the plugin options return to the browser
    When the user presses "Escape Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: A late result cannot replace another page
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode.", "required": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    When the user opens the plugin picker with "/claude:plugin browse" in pi's terminal
    Then the plugin browser shows these boxes:
      """
      ❯ [ ] ○ app (available)  @tools  [project]
      """
    When the user presses "Enter Enter" in the plugin browser
    When the user confirms while the companion read is pending
    Then the browser says "Installing app…" above its hints
    When the user presses "Escape" while the browser works and sees "‹ app"
    When the user presses "Escape" while the browser works and sees "❯ ○ app (available)  @tools  [project]"
    When the user presses "Right" while the browser works and sees "No plugins installed. Install one from Browse."
    When the pending browser read finishes
    Then the browser reports "✓ Installed app." and "❯ ● app (installed)" with reload
    When the user presses "Escape" in the plugin browser
    Then the plugin picker is closed without a duplicate notice
    Then the installation record of the project scope holds these plugins:
      | id        | version | enabled |
      | app@tools | 1.0.0   | true    |

  Scenario: Configure keeps a question mark private
    Given pi runs with the scripted model and saves its session
    Given the marketplace "tools" is published as a dir source
    Given the marketplace "tools" offers these plugins:
      | name | version |
      | app  | 1.0.0   |
    Given the published plugin "app" of the marketplace "tools" has the file ".claude-plugin/plugin.json" with this text:
      """
      {
        "name": "app",
        "version": "1.0.0",
        "userConfig": {
          "mode": { "type": "string", "title": "Mode", "description": "The mode." },
          "key": { "type": "string", "title": "Key", "description": "The key.", "sensitive": true },
          "flag": { "type": "boolean", "title": "Flag", "description": "The flag.", "sensitive": true }
        }
      }
      """
    Given the marketplace "tools" is added to the project scope
    Given the user has run "/claude:plugin install app@tools --scope project --config flag=yes"
    When the user starts recording the plugin options
    When the user types "/claude:plugin configure app@tools" in pi's terminal and presses "Enter"
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      ❯ Mode (mode) · optional, unset
      Key (key) · optional, sensitive, unset
      Flag (flag) · optional, sensitive, set  (unchanged)
      Save
      The mode.
      ↑↓ Move · Enter Next · Esc Cancel
      """
    When the user types "fast?" in the plugin options
    When the user presses "Enter" in the plugin options
    When the user types "Q7zk?" in the plugin options
    When the user pastes "B6n" in the plugin options
    When the user presses "Enter" in the plugin options
    When the user pastes "Fn7?z3\u000d" in the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      Mode (mode) · optional, unset  fast?
      Key (key) · optional, sensitive, unset  ********
      ❯ Flag (flag) · optional, sensitive, set  (unchanged)
      Save
      Use one line without control characters.
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user types "R3e?" in the plugin options
    Then the plugin options show these rows:
      """
      Configure app@tools [project]
      Mode (mode) · optional, unset  fast?
      Key (key) · optional, sensitive, unset  ********
      ❯ Flag (flag) · optional, sensitive, set  ****
      Save
      flag must be true or false (or 1/0, yes/no, on/off).
      ↑↓ Move · Enter Save · Esc Cancel
      """
    When the user presses "Ctrl+U Enter" in the plugin options
    Then the plugin options close
    Then pi's terminal shows this result of the command:
      """
      ● tools [project]
        ● app v1.0.0 (configured)

      /reload to pick up changes
      """
    Then no terminal frame or output contains "Q7zk B6n Fn7 R3e"
    Then of all files below the home, the agent folder, and the project, these hold "Q7zk?B6n":
      | file                                    |
      | {agent dir}/claude-plugins.secrets.json |
    Then the secrets file of the user scope has the mode 600 and this text:
      """
      {
        "pluginSecrets": {
          "app@{home}/marketplaces/tools": {
            "marketplace": "tools",
            "options": {
              "flag": "true",
              "key": "Q7zk?B6n"
            }
          }
        }
      }

      """
    Then the "claude-plugins.json" file of the user scope holds this "pluginConfigs" member:
      """
      { "app@{home}/marketplaces/tools": { "marketplace": "tools", "options": { "mode": "fast?" } } }
      """
